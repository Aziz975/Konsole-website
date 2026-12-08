// Startup file for process managers that load files with require():
//   - PM2 on the VPS (see ecosystem.config.cjs)
//   - Passenger / cPanel "Setup Node.js App" (Application startup file = start.cjs)
// The app itself is an ES module, so this CommonJS file loads it with import().
import("./server.js").catch((err) => {
  console.error("Failed to start the API:", err);
  process.exit(1);
});
