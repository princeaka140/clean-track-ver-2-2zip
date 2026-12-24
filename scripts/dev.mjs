import { spawn } from "node:child_process";
import { lookup } from "node:dns/promises";
import { resolve } from "node:path";

const isWindows = process.platform === "win32";
const packageManager = isWindows ? "npm.cmd" : "npm";

try {
  process.loadEnvFile(resolve(process.cwd(), ".env"));
} catch (error) {
  if (error.code !== "ENOENT") {
    console.error(`[dev] Could not load .env: ${error.message}`);
    process.exit(1);
  }
}

const requiredVariables = ["DATABASE_URL", "JWT_SECRET", "BACKUP_SECRET"];
const missingVariables = requiredVariables.filter((key) => !process.env[key]?.trim());
if (missingVariables.length > 0) {
  console.error(`[dev] Missing required variables: ${missingVariables.join(", ")}`);
  console.error("[dev] Add them to the root .env file or the current shell environment.");
  process.exit(1);
}

const databaseUrl = process.env.EXTERNAL_DATABASE_URL || process.env.DATABASE_URL;
let databaseHost;
try {
  databaseHost = new URL(databaseUrl).hostname;
  await lookup(databaseHost);
} catch (error) {
  const reason = error.code === "ENOTFOUND" || error.code === "EAI_AGAIN"
    ? "the hostname does not resolve"
    : error.message;
  console.error(`[dev] PostgreSQL host is unreachable (${reason}).`);
  console.error("[dev] Check DATABASE_URL or EXTERNAL_DATABASE_URL and use the hostname for an active database.");
  process.exit(1);
}

const processes = [
  ["api-server", ["run", "dev", "--workspace=@workspace/api-server"]],
  ["frontend", ["run", "dev", "--workspace=@workspace/clean-track"]],
];
const childEnv = {
  ...process.env,
  VITE_ADMIN_APP_URL: process.env.VITE_ADMIN_APP_URL || "http://localhost:5001",
};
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
    console.error(`[dev] Could not start ${name}: ${error.message}`);
    stopAll(1);
  });
  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(`[dev] ${name} exited (${signal ?? code ?? "unknown"})`);
      stopAll(code ?? 1);
    }
  });
}

process.on("SIGINT", () => stopAll(130));
process.on("SIGTERM", () => stopAll(143));
