import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { include: ["tests/unit/**/*.test.ts"], globalSetup: ["tests/unit/base.ts"], setupFiles: ["tests/unit/preparar.ts"], fileParallelism: false },
});
