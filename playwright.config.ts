import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
process.env.THELA_TEST_PASSWORD ??= crypto.randomUUID();
process.env.THELA_TEST_MAIL ??= mkdtempSync(path.join(tmpdir(), "thela-mail-"));
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 60000,
  use: { baseURL: "http://127.0.0.1:3198", channel: "chrome" },
  webServer: {
    command:
      process.env.THELA_NATIVE_BROWSER === "1"
        ? "npm start -- --hostname 127.0.0.1 --port 3198"
        : "npx tsx tests/start-review.ts && npm start -- --hostname 127.0.0.1 --port 3198",
    url: "http://127.0.0.1:3198",
    env:
      process.env.THELA_NATIVE_BROWSER === "1"
        ? {}
        : {
            THELA_DATABASE_URL: "",
            BREVO_API_KEY: "",
            THELA_MAIL_FROM: "",
            THELA_DATA_DIR: mkdtempSync(path.join(tmpdir(), "thela-e2e-")),
          },
  },
});
