// Membuat ulang gambar README: node scripts/readme/render.mjs
// Tambahkan --compose-only untuk menyusun ulang dari screenshot yang sudah ada.
// Lihat bagian "Memperbarui gambar" di README.md.
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { captureAll, startServer } from "./capture.mjs";
import { composeAll } from "./compose.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = Number(process.env.PORT ?? 4103);
const TOOLS = process.env.README_TOOLS ?? path.join(os.tmpdir(), "adhigana-readme-tools");
const SHOTS = path.join(TOOLS, "shots");
const OUTPUT = path.join(ROOT, "Docs", "readme");

function loadPlaywright() {
  try {
    return createRequire(path.join(TOOLS, "noop.js"))("playwright-core");
  } catch {
    console.error(`playwright-core belum ada di ${TOOLS}. Pasang di luar repo:\n  npm install --prefix "${TOOLS}" playwright-core`);
    process.exit(1);
  }
}

const { chromium } = loadPlaywright();
await mkdir(SHOTS, { recursive: true });
await mkdir(OUTPUT, { recursive: true });
const server = await startServer(ROOT, PORT);
const browser = await chromium.launch({ channel: "chrome" });
try {
  if (!process.argv.includes("--compose-only")) await captureAll(browser, `http://127.0.0.1:${PORT}`, SHOTS);
  await composeAll(browser, { root: ROOT, shots: SHOTS, output: OUTPUT });
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
