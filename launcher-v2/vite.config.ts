// K.OS Home (Yeni) build. Built inside the K.OS image (Containerfile, stage "ui")
// and served by the K.OS Home helper at http://127.0.0.1:47800/yeni/.
// Two pages: index.html (K.OS Home) and menu.html (Quick Menu, not wired yet).
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  base: "/yeni/",
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      input: {
        home: path.resolve(import.meta.dirname, "index.html"),
        menu: path.resolve(import.meta.dirname, "menu.html"),
      },
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 8443,
    // While developing: the helper's answers (/api, sounds) come from a running helper
    proxy: {
      "/api": "http://127.0.0.1:47800",
      "/audio": "http://127.0.0.1:47800",
      "/js": "http://127.0.0.1:47800",
      "/demo-art": "http://127.0.0.1:47800",
    },
  },
});
