import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname), // Look for .env in project root, not client/
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
  },
  server: {
    // Local: the Marketing dashboard (blckbx-growth-dashboard, `pnpm dev -p 3100`).
    proxy: {
      "/marketing": { target: "http://localhost:3100", ws: true },
    },
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
