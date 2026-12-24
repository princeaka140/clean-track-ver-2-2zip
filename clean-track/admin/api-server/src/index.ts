import "./lib/load-env.js";
import { pool } from "@workspace/db";
import app from "./app.js";

if (!process.env.GOOGLE_CLIENT_ID) {
  console.error("[admin-api] GOOGLE_CLIENT_ID is required.");
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error("[admin-api] JWT_SECRET is required.");
  process.exit(1);
}

if (process.env.NODE_ENV === "production" && !process.env.ADMIN_ALLOWED_ORIGINS?.trim()) {
  console.error("[admin-api] ADMIN_ALLOWED_ORIGINS is required in production.");
  process.exit(1);
}

const port = Number(process.env.ADMIN_API_PORT || process.env.PORT || 3002);
const server = app.listen(port, "0.0.0.0", () => {
  console.log(`[admin-api] CleanTrack Admin API listening on port ${port}`);
});

let shuttingDown = false;
function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[admin-api] Received ${signal}; shutting down.`);
  server.close((error) => {
    if (error) {
      console.error("[admin-api] HTTP server shutdown failed:", error);
      process.exitCode = 1;
    }
    void pool.end().finally(() => process.exit());
  });
  setTimeout(() => {
    console.error("[admin-api] Forced exit after 10 seconds.");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
