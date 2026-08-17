import { defineConfig } from "vite";

// Relative base so the built site works under any sub-path (`/runs/<id>/build/`).
export default defineConfig({
  base: "./",
  build: {
    target: "es2020",
    assetsInlineLimit: 0,
  },
});
