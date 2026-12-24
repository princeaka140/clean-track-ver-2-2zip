import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function parseEnvFile(contents: string): void {
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  path.join(process.cwd(), ".env"),
  path.resolve(moduleDir, "../../../../../.env"),
];

for (const candidate of candidates) {
  if (fs.existsSync(candidate)) {
    parseEnvFile(fs.readFileSync(candidate, "utf8"));
    if (!process.env.GOOGLE_CLIENT_ID?.trim()) {
      process.env.GOOGLE_CLIENT_ID = process.env.VITE_GOOGLE_CLIENT_ID?.trim();
    }
    break;
  }
}
