import { defineConfig } from "@playwright/test";
import fs from "node:fs";
const url = process.env.BASE_URL || "http://localhost:3000";
const exe = process.env.PW_CHROMIUM || (fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
export default defineConfig({
  testDir: "tests/e2e", timeout: 120_000, expect: { timeout: 15_000 }, workers: 1, reporter: [["list"]],
  use: { baseURL: url, actionTimeout: 20_000, locale: "es-CO", timezoneId: "America/Bogota", launchOptions: { executablePath: exe, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["camera", "microphone"] },
  projects: [{ name: "ingreso", testMatch: /ingreso\.setup\.ts/ }, { name: "pruebas", testMatch: /.*\.spec\.ts/, dependencies: ["ingreso"] }],
});
