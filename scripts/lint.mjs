#!/usr/bin/env node
// Lightweight lint gate: blocks committed secrets and runs workspace typechecks.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const banned = [
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bS[A-Z2-7]{55}\b/, // Stellar secret seed
  /sk_live_[A-Za-z0-9]{16,}/,
];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".next", ".data", "target", "dist"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|mjs|rs|toml|sql|md|yml|yaml|json)$/.test(entry.name) && !entry.name.includes("lock")) out.push(full);
  }
  return out;
}

let problems = 0;
for (const file of walk(root)) {
  const text = fs.readFileSync(file, "utf8");
  for (const re of banned) {
    if (re.test(text)) {
      console.error(`secret-like value found in ${path.relative(root, file)}`);
      problems += 1;
    }
  }
}
if (problems > 0) {
  console.error(`lint failed: ${problems} secret-like values found`);
  process.exit(1);
}

try {
  execSync("npx pnpm -r --if-present typecheck", { stdio: "inherit" });
} catch {
  process.exit(1);
}
console.log("lint: no secret-like values; typechecks passed");
