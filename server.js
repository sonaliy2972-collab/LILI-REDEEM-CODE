const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Connect to Postgres (uses SSL automatically for Render/cloud Postgres)
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("localhost")
        ? { rejectUnauthorized: false }
        : false,
});

// Create tables on startup if they don't exist
async function initDb() {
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
            secret_key TEXT UNIQUE NOT NULL,
            account_name TEXT NOT NULL,
            account_number TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            approved_until TIMESTAMPTZ NULL,
            used_at TIMESTAMPTZ NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    console.log("Postgres connected & tables ready.");
}

// Helper: generate random private key like LILI-XXXXXXXX
function generateKey(prefix = "LILI") {
    return `${prefix}-` + crypto.randomBytes(4).toString("hex").toUpperCase();
}

// Middleware: check Authorization: Bearer <ADMIN_PASSWORD>
function requireAdmin(req, res, next) {
    if (!ADMIN_PASSWORD) {
        return res.status(500).json({ error: "ADMIN_PASSWORD is not configured on the server." });
    }
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token || token !== ADMIN_PASSWORD.trim()) {
        return res.status(401).json({ error: "Invalid admin password." });
    }
    next();
}

// Helper: compute status from row
function getStatus(row) {
    if (row.used_at) return "used";
    if (new Date(row.expires_at) < new Date()) return "expired";
    return "unused";
}

// PUBLIC: Redeem a private key (LILI-...) OR an approved ticket secret key (TKT-...)
app.post("/api/redeem", async (req, res) => {
    try {
        const rawKey = (req.body && req.body.privateKey ? req.body.privateKey : "").trim().toUpperCase();
        if (!rawKey) {
            return res.status(400).json({ error: "Please enter a key." });
        }

        // Case 1: Ticket Secret Key (TKT-...)
        if (rawKey.startsWith("TKT-")) {
            const ticketRes = await pool.query(
                "SELECT * FROM tickets WHERE UPPER(secret_key) = $1",
                [rawKey]
            );
            if (ticketRes.rows.length === 0) {
                return res.status(404).json({ error: "Invalid ticket secret key." });
            }
            const ticket = ticketRes.rows[0];
            if (ticket.used_at) {
                return res.status(400).json({ error: "This ticket key has already been redeemed." });
            }
            if (ticket.status !== "approved" || !ticket.approved_until || new Date(ticket.approved_until) < new Date()) {
                return res.status(400).json({ error: "This ticket is not approved or its 1-hour approval window has expired." });
            }

            // Pull an unused key from redeem_keys
            const keyRes = await pool.query(
                "SELECT * FROM redeem_keys WHERE used_at IS NULL AND expires_at > NOW() ORDER BY created_at ASC LIMIT 1"
            );
            if (keyRes.rows.length === 0) {
                return res.status(400).json({ error: "No unused Google Play codes available right now. Please contact admin." });
            }
            const keyRow = keyRes.rows[0];

            // Mark both as used
            await pool.query("UPDATE redeem_keys SET used_at = NOW() WHERE id = $1", [keyRow.id]);
            await pool.query("UPDATE tickets SET used_at = NOW(), status = 'used' WHERE id = $1", [ticket.id]);

            return res.json({ playCode: keyRow.play_code });
        }

        // Case 2: Standard Private Key (LILI-...)
        const result = await pool.query(
            "SELECT * FROM redeem_keys WHERE UPPER(private_key) = $1",
            [rawKey]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Invalid private key." });
        }
        const row = result.rows[0];
        if (row.used_at) {
            return res.status(400).json({ error: "This key has already been redeemed." });
        }
        if (new Date(row.expires_at) < new Date()) {
            return res.status(400).json({ error: "This key has expired." });
        }

        await pool.query("UPDATE redeem_keys SET used_at = NOW() WHERE id = $1", [row.id]);
        res.json({ playCode: row.play_code });
    } catch (err) {
        console.error("Redeem error:", err);
        res.status(500).json({ error: "Server error while redeeming key." });
    }
});

// PUBLIC: Raise a Ticket
app.post("/api/tickets", async (req, res) => {
    try {
        const name = (req.body && req.body.name ? req.body.name : "").trim();
        const accountNumber = (req.body && req.body.accountNumber ? req.body.accountNumber : "").trim();
        if (!name || !accountNumber) {
            return res.status(400).json({ error: "Name and Account Number are required." });
        }

        const accRes = await pool.query(
            "SELECT * FROM accounts WHERE LOWER(name) = LOWER($1) AND account_number = $2",
            [name, accountNumber]
        );
        if (accRes.rows.length === 0) {
            return res.status(404).json({ error: "No matching registered account found." });
        }

        const secretKey = generateKey("TKT");
        await pool.query(
            "INSERT INTO tickets (secret_key, account_name, account_number) VALUES ($1, $2
