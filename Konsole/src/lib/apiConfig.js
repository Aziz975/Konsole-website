// Where the API lives.
// - Production (PHP API in public_html/api on the same cPanel): leave VITE_API_URL empty;
//   the site's own address is used, so www and non-www both work.
// - A separate API host: set VITE_API_URL=https://api.example.com (no /api at the end).
// - Local development: defaults to http://localhost:5000.
const configured = (import.meta.env.VITE_API_URL || "").trim();

export const API_ORIGIN = (
  configured ||
  (import.meta.env.DEV ? "http://localhost:5000" : window.location.origin)
).replace(/\/+$/, "");

export const API_BASE_URL = `${API_ORIGIN}/api`;
