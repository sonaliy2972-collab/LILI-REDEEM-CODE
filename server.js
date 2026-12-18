const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || "").trim();

app.disable("x-powered-by");

// FIX #7: if you're behind a reverse proxy (Heroku, Render, Railway, nginx,
// a load balancer, etc.), req.ip defaults to the PROXY's address for every
// request, which silently merges every user into one rate-limit bucket.
// Set TRUST_PROXY_HOPS to the number of proxies in front of this app
// (usually 1) so Express reads the real client IP from X-Forwarded-For.
if (process.env.TRUST_PROXY_HOPS) {
    const hops = Number.parseInt(process.env.TRUST_PROXY_HOPS, 10);
    if (Number.isInteger(hops) && hops > 0) {
        app.set("trust proxy", hops);
    }
}

app.use(express.json({ limit: "64kb" }));

// FIX #2: handle malformed JSON bodies instead of falling through to
// Express's default HTML error page.
app.use((err, req, res, next) => {
    if (err && err.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Invalid JSON body." });
    }
    return next(err);
});

app.use(express.static(path.join(__dirname, "public")));

const connectionString = process.env.DATABASE_URL;
const isLocalDb =
    !connectionString ||
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

// FIX #5: don't silently disable TLS verification for every remote DB.
// If the host gives you a CA cert, point PGSSLROOTCERT at it and we'll
// verify properly. Only fall back to rejectUnauthorized:false if you
// explicitly opt in via ALLOW_INSECURE_DB_SSL=true (not recommended).
const fs = require("fs");
let sslConfig = false;
if (!isLocalDb) {
    if (process.env.PGSSLROOTCERT) {
        sslConfig = {
            ca: fs.readFileSync(process.env.PGSSLROOTCERT).toString(),
            rejectUnauthorized: true,
        };
    } else if (process.env.ALLOW_INSECURE_DB_SSL === "true") {
        sslConfig = { rejectUnauthorized: false };
    } else {
        sslConfig = { rejectUnauthorized: true };
        console.warn(
            "DB SSL: verifying against the system CA bundle. If your DB host uses " +
            "a self-signed or private CA (e.g. some managed Postgres providers), " +
            "connections will fail to initDb() until you set PGSSLROOTCERT to its " +
            "CA file, or set ALLOW_INSECURE_DB_SSL=true as a stopgap."
        );
    }
}

const pool = new Pool({
    connectionString,
    ssl: sslConfig,
});

// FIX #3: basic in-memory rate limiter for public endpoints.
// Swap this for `express-rate-limit` + a shared store (Redis) if you run
// more than one instance, but this stops naive brute-forcing/enumeration
// without adding a dependency.
function createRateLimiter({ windowMs, max }) {
    const hits = new Map();
    return (req, res, next) => {
        const key = req.ip;
        const now = Date.now();
        const entry = hits.get(key) || { count: 0, resetAt: now + windowMs };
        if (now > entry.resetAt) {
            entry.count = 0;
            entry.resetAt = now + windowMs;
        }
        entry.count += 1;
        hits.set(key, entry);
        if (entry.count > max) {
            return res.status(429).json({ error: "Too many requests. Please try again later." });
        }
        return next();
    };
}

const redeemLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20 });
const ticketLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 10 });

async function initDb() {
    if (!connectionString) {
        throw new Error("DATABASE_URL is not configured.");
    }

    await pool.query(`
        CREATE TABLE IF NOT EXISTS redeem_keys (
            id SERIAL PRIMARY KEY,
            private_key TEXT UNIQUE NOT NULL,
            play_code TEXT NOT NULL,
            used_at TIMESTAMPTZ NULL,
            expires_at TIMESTAMPTZ NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS accounts (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            account_number TEXT UNIQUE NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS tickets (
            id SERIAL PRIMARY KEY,
            account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
            secret_key TEXT UNIQUE NOT NULL,
            play_code TEXT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            approved_at TIMESTAMPTZ NULL,
            approval_expires_at TIMESTAMPTZ NULL,
            used_at TIMESTAMPTZ NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    console.log("Postgres connected & tables ready.");
}

function generateKey(prefix = "LILI") {
    return `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

// FIX #6: validate the shape of an admin-supplied custom key so it
// can't contain whitespace/odd characters that break CSV export or
// confuse later UPPER()-based lookups.
function isValidKeyFormat(key) {
    return /^[A-Z0-9-]{4,64}$/.test(key);
}

function timingSafeEqualString(a, b) {
    const bufA = Buffer.from(String(a), "utf8");
    const bufB = Buffer.from(String(b), "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function requireAdmin(req, res, next) {
    if (!ADMIN_PASSWORD) {
        return res.status(500).json({ error: "ADMIN_PASSWORD is not configured on the server." });
    }
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!token || !timingSafeEqualString(token, ADMIN_PASSWORD)) {
        return res.status(401).json({ error: "Invalid admin password." });
    }
    return next();
}

function getKeyStatus(row) {
    if (row.used_at) return "used";
    if (new Date(row.expires_at) <= new Date()) return "expired";
    return "unused";
}

function getTicketStatus(row) {
    if (row.used_at || row.status === "used") return "used";
    if (
        row.status === "approved" &&
        row.approval_expires_at &&
        new Date(row.approval_expires_at) <= new Date()
    ) {
        return "expired";
    }
    return row.status;
}

function csvCell(value) {
    const str = String(value ?? "");
    const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
}

// PUBLIC: Redeem a Private Key (LILI-...) OR approved Ticket Secret Key (TKT-...)
app.post("/api/redeem", redeemLimiter, async (req, res) => {
    const client = await pool.connect();
    let inTx = false;
    try {
        const rawKey = req.body && req.body.privateKey
            ? String(req.body.privateKey).trim().toUpperCase()
            : "";

        if (!rawKey) {
            return res.status(400).json({ error: "Please enter a key." });
        }

        await client.query("BEGIN");
        inTx = true;

        if (rawKey.startsWith("TKT-")) {
            const ticketRes = await client.query(
                "SELECT * FROM tickets WHERE UPPER(secret_key) = $1 FOR UPDATE",
                [rawKey]
            );

            if (ticketRes.rows.length === 0) {
                await client.query("ROLLBACK");
                inTx = false;
                return res.status(404).json({ error: "Invalid ticket secret key." });
            }

            const ticket = ticketRes.rows[0];
            if (ticket.used_at || ticket.status === "used") {
                await client.query("ROLLBACK");
                inTx = false;
                return res.status(400).json({ error: "This ticket has already been redeemed." });
            }
            if (ticket.status === "pending") {
                await client.query("ROLLBACK");
                inTx = false;
                return res.status(403).json({ error: "This ticket is still waiting for admin approval." });
            }
            if (
                !ticket.approval_expires_at ||
                new Date(ticket.approval_expires_at) <= new Date()
            ) {
                await client.query("UPDATE tickets SET status = 'expired' WHERE id = $1", [ticket.id]);
                await client.query("COMMIT");
                inTx = false;
                return res.status(400).json({
                    error: "The 1-hour approval window has expired. Ask admin to re-approve.",
                });
            }

            const keyRes = await client.query(
                `SELECT * FROM redeem_keys
                 WHERE used_at IS NULL AND expires_at > NOW()
                 ORDER BY created_at ASC
                 LIMIT 1
                 FOR UPDATE SKIP LOCKED`
            );

            if (keyRes.rows.length === 0) {
                await client.query("ROLLBACK");
                inTx = false;
                return res.status(400).json({ error: "No unused redeem codes left in inventory." });
            }

            const chosenKey = keyRes.rows[0];
            await client.query("UPDATE redeem_keys SET used_at = NOW() WHERE id = $1", [chosenKey.id]);
            await client.query(
                "UPDATE tickets SET status = 'used', used_at = NOW(), play_code = $1 WHERE id = $2",
                [chosenKey.play_code, ticket.id]
            );

            await client.query("COMMIT");
            inTx = false;
            return res.json({ playCode: chosenKey.play_code });
        }

        const result = await client.query(
            "SELECT * FROM redeem_keys WHERE UPPER(private_key) = $1 FOR UPDATE",
            [rawKey]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");
            inTx = false;
            return res.status(404).json({ error: "Invalid private key." });
        }

        const row = result.rows[0];
        if (row.used_at) {
            await client.query("ROLLBACK");
            inTx = false;
            return res.status(400).json({ error: "This key has already been redeemed." });
        }
        if (new Date(row.expires_at) <= new Date()) {
            await client.query("ROLLBACK");
            inTx = false;
            return res.status(400).json({ error: "This key has expired." });
        }

        await client.query("UPDATE redeem_keys SET used_at = NOW() WHERE id = $1", [row.id]);
        await client.query("COMMIT");
        inTx = false;
        return res.json({ playCode: row.play_code });
    } catch (err) {
        if (inTx) {
            try { await client.query("ROLLBACK"); } catch (_) {}
        }
        console.error("Redeem error:", err);
        return res.status(500).json({ error: "Server error while redeeming key." });
    } finally {
        client.release();
    }
});

// PUBLIC: Raise a Ticket using Name + Account Number
app.post("/api/tickets", ticketLimiter, async (req, res) => {
    try {
        const name = req.body && req.body.name ? String(req.body.name).trim() : "";
        const accountNumber = req.body && req.body.accountNumber
            ? String(req.body.accountNumber).trim()
            : "";

        if (!name || !accountNumber) {
            return res.status(400).json({ error: "Name and Account Number are required." });
        }

        const accRes = await pool.query(
            "SELECT id FROM accounts WHERE LOWER(name) = LOWER($1) AND account_number = $2",
            [name, accountNumber]
        );

        if (accRes.rows.length === 0) {
            return res.status(404).json({ error: "Account not found. Check your Name and Account Number." });
        }

        const secretKey = generateKey("TKT");
        await pool.query(
            "INSERT INTO tickets (account_id, secret_key, status) VALUES ($1, $2, 'pending')",
            [accRes.rows[0].id, secretKey]
        );

        return res.status(201).json({
            secretKey,
            status: "pending",
            message: "Ticket created! Wait for admin approval (1-hour window).",
        });
    } catch (err) {
        console.error("Create ticket error:", err);
        return res.status(500).json({ error: "Server error creating ticket." });
    }
});

// ADMIN: Dashboard summary, accounts, tickets, and keys
app.get("/api/admin/dashboard", requireAdmin, async (req, res) => {
    try {
        const [keysRes, accountsRes, ticketsRes] = await Promise.all([
            pool.query(
                "SELECT private_key, play_code, used_at, expires_at, created_at FROM redeem_keys ORDER BY created_at DESC"
            ),
            pool.query(
                "SELECT id, name, account_number, created_at FROM accounts ORDER BY created_at DESC"
            ),
            pool.query(`
                SELECT t.id, t.secret_key, t.status, t.play_code, t.approved_at,
                       t.approval_expires_at, t.used_at, t.created_at,
                       a.name AS account_name, a.account_number
                FROM tickets t
                JOIN accounts a ON a.id = t.account_id
                ORDER BY t.created_at DESC
            `),
        ]);

        const summary = { total: 0, unused: 0, used: 0, expired: 0 };
        const keys = keysRes.rows.map((row) => {
            const status = getKeyStatus(row);
            summary.total += 1;
            summary[status] += 1;
            return {
                private_key: row.private_key,
                play_code: row.play_code,
                status,
                expires_at: row.expires_at,
                created_at: row.created_at,
            };
        });

        const tickets = ticketsRes.rows.map((row) => ({
            ...row,
            status: getTicketStatus(row),
        }));

        return res.json({ summary, keys, accounts: accountsRes.rows, tickets });
    } catch (err) {
        console.error("Dashboard error:", err);
        return res.status(500).json({ error: "Server error loading dashboard." });
    }
});

// ADMIN: Create a new 15-day redeem key
app.post("/api/admin/keys", requireAdmin, async (req, res) => {
    try {
        const customKey = req.body && req.body.privateKey
            ? String(req.body.privateKey).trim().toUpperCase()
            : "";
        const playCode = req.body && req.body.playCode
            ? String(req.body.playCode).trim()
            : "";

        if (!playCode) {
            return res.status(400).json({ error: "Google Play Redeem Code is required." });
        }

        // FIX #6: reject malformed custom keys instead of silently inserting them.
        if (customKey && !isValidKeyFormat(customKey)) {
            return res.status(400).json({
                error: "Custom private key must be 4-64 chars, letters/numbers/hyphens only.",
            });
        }

        const privateKey = customKey || generateKey("LILI");
        const expiresAt = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

        await pool.query(
            "INSERT INTO redeem_keys (private_key, play_code, expires_at) VALUES ($1, $2, $3)",
            [privateKey, playCode, expiresAt]
        );

        return res.status(201).json({ privateKey, playCode, expiresAt });
    } catch (err) {
        if (err.code === "23505") {
            return res.status(409).json({ error: "That private key already exists." });
        }
        console.error("Create key error:", err);
        return res.status(500).json({ error: "Server error creating key." });
    }
});

// ADMIN: Create a user account for ticket requests
app.post("/api/admin/accounts", requireAdmin, async (req, res) => {
    try {
        const name = req.body && req.body.name ? String(req.body.name).trim() : "";
        const accountNumber = req.body && req.body.accountNumber
            ? String(req.body.accountNumber).trim()
            : "";

        if (!name || !accountNumber) {
            return res.status(400).json({ error: "Name and Account Number are required." });
        }

        const result = await pool.query(
            "INSERT INTO accounts (name, account_number) VALUES ($1, $2) RETURNING id, name, account_number, created_at",
            [name, accountNumber]
        );

        return res.status(201).json(result.rows[0]);
    } catch (err) {
        if (err.code === "23505") {
            return res.status(409).json({ error: "That account number already exists." });
        }
        console.error("Create account error:", err);
        return res.status(500).json({ error: "Server error creating account." });
    }
});

// ADMIN: Approve a ticket for 1 hour
app.post("/api/admin/tickets/:id/approve", requireAdmin, async (req, res) => {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: "Invalid ticket ID." });
        }

        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

        // FIX #1: only (re-)approve tickets that are pending or already expired.
        // Previously `used_at IS NULL` alone meant an admin could silently reset
        // the 1-hour window on a ticket that was already in "approved" status.
        const result = await pool.query(
            `UPDATE tickets
             SET status = 'approved', approved_at = NOW(), approval_expires_at = $1
             WHERE id = $2
               AND used_at IS NULL
               AND status IN ('pending', 'expired')
             RETURNING id, secret_key, status, approval_expires_at`,
            [expiresAt, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Ticket not found, already used, or already has an active approval.",
            });
        }

        return res.json(result.rows[0]);
    } catch (err) {
        console.error("Approve ticket error:", err);
        return res.status(500).json({ error: "Server error approving ticket." });
    }
});

// ADMIN: Export keys as CSV
app.get("/api/admin/export.csv", requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT private_key, play_code, used_at, expires_at, created_at FROM redeem_keys ORDER BY created_at DESC"
        );

        const header = "private_key,status,play_code,expires_at,created_at\n";
        const rows = result.rows
            .map((row) => {
                const status = getKeyStatus(row);
                return [
                    csvCell(row.private_key),
                    csvCell(status),
                    csvCell(row.play_code),
                    csvCell(new Date(row.expires_at).toISOString()),
                    csvCell(new Date(row.created_at).toISOString()),
                ].join(",");
            })
            .join("\n");

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="lili-redeem-keys.csv"');
        return res.send(header + rows);
    } catch (err) {
        console.error("CSV export error:", err);
        return res.status(500).json({ error: "Server error exporting CSV." });
    }
});

initDb()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error("Failed to initialize database:", err);
        process.exit(1);
    });
