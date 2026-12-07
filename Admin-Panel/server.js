
import env from "./config/env.js";
import pool from "./config/db.js";
import app from "./app.js";
import heroRoutes from "./routes/hero.js";

import express from "express";
import path from "path";
import { fileURLToPath } from "url";

// ES Module __dirname setup
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ================= ROUTES =================

app.use("/api/hero", heroRoutes);


// Serve uploaded images
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
);

// ================= START SERVER =================

const start = async () => {
  try {
    // Check MySQL connection
    await pool.query("SELECT 1");

    console.log(
      `MySQL connected (${env.db.host}:${env.db.port}/${env.db.database})`
    );
  } catch (err) {
    console.error("Could not connect to MySQL:", err.message);
    console.error(
      "Check your .env values and run `npm run db:init` if the database does not exist yet."
    );

    process.exit(1);
  }

  const server = app.listen(env.port, '127.0.0.1', () => {
    console.log(`API running on http://localhost:${env.port}`);
  });

  // ================= GRACEFUL SHUTDOWN =================

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);

    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

start();
