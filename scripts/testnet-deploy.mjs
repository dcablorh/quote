#!/usr/bin/env node
// Testnet deployment is explicit and gated. Never runs without an authorized operator.
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const reasons = [];
const stellar = spawnSync("stellar", ["--version"], { stdio: "ignore" });
if (stellar.status !== 0) reasons.push("stellar CLI not installed");
const wasm = "contracts/sealquote/target/wasm32v1-none/release/sealquote.wasm";
if (!fs.existsSync(wasm)) reasons.push(`contract wasm not built (${wasm})`);
if (!process.env.STELLAR_DEPLOYER_SECRET) reasons.push("STELLAR_DEPLOYER_SECRET not set (testnet deployer key)");
if (!process.env.STELLAR_CONTRACT_WASM_SHA) reasons.push("no recorded wasm build to reproduce");

if (reasons.length) {
  console.error("testnet deploy BLOCKED:");
  for (const r of reasons) console.error(` - ${r}`);
  process.exit(1);
}

console.error("testnet deploy: all prerequisites present, but automated deploy is intentionally disabled until reviewed.");
console.error("Run manually with the documented command in docs/RUNBOOK.md.");
process.exit(1);
