import { spawn } from "node:child_process";
import { resolve } from "node:path";

const isWindows = process.platform === "win32";
const packageManager = isWindows ? "npm.cmd" : "npm";

try {
  process.loadEnvFile(resolve(process.cwd(), ".env"));
} catch (error) {
  if (error.code !== "ENOENT") {
    console.error(`[dev:admin] Could not load .env: ${error.message}`);
    process.exit(1);
  }
}

const googleClientId =
  process.env.GOOGLE_CLIENT_ID?.trim() ||
  process.env.VITE_GOOGLE_CLIENT_ID?.trim();

const missing = ["JWT_SECRET"].filter((key) => !process.env[key]?.trim());
if (!googleClientId) missing.push("GOOGLE_CLIENT_ID or VITE_GOOGLE_CLIENT_ID");
if (!process.env.DATABASE_URL?.trim() && !process.env.EXTERNAL_DATABASE_URL?.trim()) {
  missing.push("DATABASE_URL or EXTERNAL_DATABASE_URL");
}
if (missing.length > 0) {
  console.error(`[dev:admin] Missing required environment variables: ${missing.join(", ")}`);
  console.error("[dev:admin] Configure them in the root .env file or current shell.");
  process.exit(1);
}

const adminApiPort = process.env.ADMIN_API_PORT || "3002";
const childEnv = {
  ...process.env,
  GOOGLE_CLIENT_ID: googleClientId,
  ADMIN_API_PORT: adminApiPort,
  ADMIN_API_TARGET: process.env.ADMIN_API_TARGET || `http://localhost:${adminApiPort}`,
  ADMIN_ALLOWED_ORIGINS: process.env.ADMIN_ALLOWED_ORIGINS || "http://localhost:5001",
  VITE_ADMIN_API_URL: process.env.VITE_ADMIN_API_URL || "",
  VITE_GOOGLE_CLIENT_ID: googleClientId,
  VITE_USER_APP_URL: process.env.VITE_USER_APP_URL || "http://localhost:5000",
};

const processes = [
  ["admin-api", ["run", "dev", "--workspace=@workspace/admin-api-server"]],
  ["admin-frontend", ["run", "dev", "--workspace=@workspace/admin"]],
];
const children = [];
let shuttingDown = false;

function stopAll(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (isWindows) {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  }

  const running = children.filter((child) => child.exitCode === null).length;
  if (running === 0) process.exit(exitCode);

  let remaining = running;
  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    child.once("exit", () => {
      remaining -= 1;
      if (remaining === 0) process.exit(exitCode);
    });
  }

  setTimeout(() => process.exit(exitCode), 5000).unref();
}

for (const [name, args] of processes) {
  const child = spawn(packageManager, args, {
    cwd: process.cwd(),
    env: childEnv,
    stdio: "inherit",
    shell: isWindows,
  });
  children.push(child);
  child.on("error", (error) => {
    console.error(`[dev:admin] Could not start ${name}: ${error.message}`);
    stopAll(1);
  });
  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(`[dev:admin] ${name} exited (${signal ?? code ?? "unknown"})`);
      stopAll(code ?? 1);
    }
  });
}

process.on("SIGINT", () => stopAll(130));
process.on("SIGTERM", () => stopAll(143));
