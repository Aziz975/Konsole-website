import env from "./config/env.js";
import pool from "./config/db.js";
import app from "./app.js";

// Started by PM2 / systemd via start.cjs (or directly with `npm start`).
// Listens on HOST:PORT, 127.0.0.1:5000 by default, behind the Nginx/Apache proxy.

const start = async () => {
  try {
    await pool.query("SELECT 1");
    console.log(
      `MySQL connected (${env.db.host}:${env.db.port}/${env.db.database})`
    );
  } catch (err) {
    // Keep the server up so /api/health can report the problem instead of crash-looping.
    console.error("Could not connect to MySQL:", err.message);
    console.error(
      "Check DB_HOST / DB_USER / DB_PASSWORD / DB_NAME and run `npm run db:init` if the tables do not exist yet."
    );
  }

  const server = app.listen(env.port, env.host, () => {
    console.log(`API running on http://${env.host}:${env.port}`);
  });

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
