/**
 * cPanel Node.js startup file.
 * Runs the compiled server in-process (Passenger requires no child spawn).
 */
process.env.NODE_ENV = "production";

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const bundle = path.join(root, "dist-server/index.cjs"); // собирается scripts/build-server.mjs
const logPath = path.join(root, "startup.log");

const log = (message) => {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.error(line);
  try {
    fs.appendFileSync(logPath, `${line}\n`);
  } catch {
    // ignore
  }
};

if (!fs.existsSync(bundle)) {
  log(`FATAL: ${bundle} not found. On your computer run: npm run build`);
  process.exit(1);
}

try {
  await import(bundle);
} catch (error) {
  log(`FATAL: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  process.exit(1);
}
