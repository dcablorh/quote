#!/usr/bin/env node
// Resets the local-sim data store. The web app reseeds on next start.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, process.env.SEALQUOTE_DATA_DIR || ".data");
const alt = path.join(root, "apps", "web", process.env.SEALQUOTE_DATA_DIR || ".data");

if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
if (fs.existsSync(alt)) fs.rmSync(alt, { recursive: true, force: true });
console.log("seed: removed local-sim store; restart the web app to reseed demo organizations, members, assets and balances.");
