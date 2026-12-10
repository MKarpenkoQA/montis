/**
 * cPanel / Passenger startup (CommonJS — лучше совместимость с хостингом).
 * В Node.js App укажите: Application startup file = app.cjs
 */
"use strict";

process.env.NODE_ENV = "production";

const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const bundle = path.join(root, "dist-server/index.cjs");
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
  require(bundle);
} catch (error) {
  log(`FATAL: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  process.exit(1);
}
