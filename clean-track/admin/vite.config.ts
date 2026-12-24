import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  cacheDir: path.resolve(directory, "../../node_modules/.vite/admin"),
  envDir: path.resolve(directory, "../.."),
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
