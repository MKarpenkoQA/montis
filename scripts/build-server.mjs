import * as esbuild from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

await esbuild.build({
  entryPoints: [path.join(ROOT, "server/index.ts")],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  outfile: path.join(ROOT, "dist-server/index.cjs"),
  packages: "external",
  logLevel: "info",
});

console.log("Server bundle: dist-server/index.cjs");
