import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const IGNORE_DIRS = new Set(["node_modules", ".git", "session", "data", "tmp"]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.isFile() && /\.(m?js|cjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out.sort();
}

const files = walk(process.cwd());
let failed = 0;

for (const file of files) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (err) {
    failed += 1;
    console.error(`FAIL ${path.relative(process.cwd(), file)}:\n${err.stderr?.toString() || err.message}`);
  }
}

if (failed > 0) {
  process.exit(1);
}

console.log(`OK: ${files.length} archivos verificados sin errores de sintaxis.`);
