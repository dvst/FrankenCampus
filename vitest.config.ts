import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Resolves the "@/" alias from tsconfig so tests can load route handlers and
// components that use it.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
});
