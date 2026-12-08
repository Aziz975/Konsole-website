// PM2 config for the Bluehost VPS.
//   pm2 start ecosystem.config.cjs && pm2 save
// Settings (DB, JWT_SECRET, CLIENT_ORIGIN, ...) are read from .env in this folder.
module.exports = {
  apps: [
    {
      name: "konsole-api",
      script: "start.cjs",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,
      max_memory_restart: "300M",
      time: true,
      env: {
        NODE_ENV: "production",
        HOST: "127.0.0.1", // only reachable through the web server proxy
        PORT: "5000",
      },
    },
  ],
};
