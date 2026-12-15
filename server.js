const express = require("express");
const crypto = require("crypto");
const path = require("path");
const Database = require("better-sqlite3");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-this-admin-password";
const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const db = new Database("redeem.db");
db.exec(`
  CREATE TABLE IF NOT EXISTS keys_inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    private_key TEXT UNIQUE NOT NULL,
    play_code TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    status TEXT NOT NULL DEFAULT 'unused'
  )
`);

function refreshExpiredKeys() {
  const now = Date.now();
  db.prepare(`
    UPDATE keys_inventory
    SET status = 'expired'
    WHERE status = 'unused' AND expires_at <= ?
  `).run(now);
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  if (!token || token !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

// Customer: redeem a private key
app.post("/api/redeem", (req, res) => {
  refreshExpiredKeys();
  const keyInput = String(req.body.privateKey || "").trim().toUpperCase();
  if (!keyInput) {
    return res.status(400).json({ error: "Please enter a private key." });
  }

  const row = db
    .prepare("SELECT * FROM keys_inventory WHERE private_key = ?")
    .get(keyInput);

  if (!row) {
    return res.status(404).json({ error: "Invalid private key." });
  }
  if (row.status === "used") {
    return res.status(400).json({ error: "This private key has already been used." });
  }
  if (row.status === "expired" || Date.now() >= row.expires_at) {
    db.prepare("UPDATE keys_inventory SET status = 'expired' WHERE id = ?").run(row.id);
    return res.status(400).json({ error: "This private key has expired (15-day limit)." });
  }

  const now = Date.now();
  db.prepare(`
    UPDATE keys_inventory
    SET status = 'used', used_at = ?
    WHERE id = ? AND status = 'unused'
  `).run(now, row.id);

  return res.json({
    message: "Key verified! Here is your Google Play redeem code:",
    playCode: row.play_code
  });
});

// Admin: create key linked to 1 Google Play code (15-day validity from creation)
app.post("/api/admin/keys", requireAdmin, (req, res) => {
  refreshExpiredKeys();
  const playCode = String(req.body.playCode || "").trim();
  const customKey = String(req.body.privateKey || "").trim().toUpperCase();

  if (!playCode) {
    return res.status(400).json({ error: "Google Play redeem code is required." });
  }

  const privateKey =
    customKey || `LILI-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const createdAt = Date.now();
  const expiresAt = createdAt + FIFTEEN_DAYS_MS;

  try {
    db.prepare(`
      INSERT INTO keys_inventory (private_key, play_code, created_at, expires_at, status)
      VALUES (?, ?, ?, ?, 'unused')
    `).run(privateKey, playCode, createdAt, expiresAt);

    return res.status(201).json({
      privateKey,
      expiresAt: new Date(expiresAt).toISOString()
    });
  } catch (err) {
    return res.status(400).json({ error: "Private key already exists. Try another." });
  }
});

// Admin: dashboard summary & list
app.get("/api/admin/dashboard", requireAdmin, (req, res) => {
  refreshExpiredKeys();
  const rows = db.prepare("SELECT * FROM keys_inventory ORDER BY id DESC").all();
  const summary = {
    total: rows.length,
    unused: rows.filter((r) => r.status === "unused").length,
    used: rows.filter((r) => r.status === "used").length,
    expired: rows.filter((r) => r.status === "expired").length
  };
  res.json({ summary, keys: rows });
});

// Admin: export CSV
app.get("/api/admin/export.csv", requireAdmin, (req, res) => {
  refreshExpiredKeys();
  const rows = db.prepare("SELECT * FROM keys_inventory ORDER BY id DESC").all();
  const header = "id,private_key,play_code,status,created_at,expires_at,used_at\n";
  const csvLines = rows.map((r) =>
    [
      r.id,
      r.private_key,
      `"${String(r.play_code).replace(/"/g, '""')}"`,
      r.status,
      new Date(r.created_at).toISOString(),
      new Date(r.expires_at).toISOString(),
      r.used_at ? new Date(r.used_at).toISOString() : ""
    ].join(",")
  );
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", 'attachment; filename="lili-redeem-keys.csv"');
  res.send(header + csvLines.join("\n"));
});

app.listen(PORT, () => {
  console.log(`Lili Redeem Code running on port ${PORT}`);
});
