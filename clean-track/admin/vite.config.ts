import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(directory, "../..");
const isWorkspace = existsSync(path.join(workspaceRoot, "package.json"))
  && existsSync(path.join(workspaceRoot, "clean-track", "admin", "package.json"))
  && existsSync(path.join(workspaceRoot, "clean-track", "business", "package.json"));
const rootNodeModules = path.join(workspaceRoot, "node_modules");
const cacheNodeModules = isWorkspace && existsSync(rootNodeModules)
  ? rootNodeModules
  : path.join(directory, "node_modules");

export default defineConfig({
  cacheDir: path.join(cacheNodeModules, ".vite", "admin"),
  envDir: isWorkspace ? workspaceRoot : directory,
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(directory, "./src"),
      "@shared": path.resolve(directory, "../business/src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5001,
    allowedHosts: true,
    proxy: {
      "/api": {
        target: process.env.ADMIN_API_TARGET || "http://localhost:3002",
        changeOrigin: true,
      },
    },
  },
});
