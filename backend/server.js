const express = require("express");
const { Pool } = require("pg");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 4000;
const APP_VERSION = process.env.APP_VERSION || "dev";

const pool = new Pool({
  host: process.env.DB_HOST || "db",
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.POSTGRES_DB || "formflow",
  user: process.env.POSTGRES_USER || "formflow_user",
  password: process.env.POSTGRES_PASSWORD,
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS submissions (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
}

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", version: APP_VERSION });
  } catch (err) {
    res.status(500).json({ status: "error", error: "db_unreachable" });
  }
});

app.get("/api/submissions", async (req, res) => {
  const result = await pool.query(
    "SELECT id, name, message, created_at FROM submissions ORDER BY id DESC"
  );
  res.json({ version: APP_VERSION, items: result.rows });
});

app.post("/api/submissions", async (req, res) => {
  const { name, message } = req.body || {};
  if (!name || !message) {
    return res.status(400).json({ error: "name and message are required" });
  }
  const result = await pool.query(
    "INSERT INTO submissions (name, message) VALUES ($1, $2) RETURNING *",
    [name, message]
  );
  res.status(201).json(result.rows[0]);
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`FormFlow backend (${APP_VERSION}) listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });

  