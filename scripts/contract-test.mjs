#!/usr/bin/env node
// Runs the Rust contract test suite when a Rust toolchain is available.
import { execSync, spawnSync } from "node:child_process";

const check = spawnSync("cargo", ["--version"], { stdio: "ignore" });
if (check.status !== 0) {
  console.error("contract test BLOCKED: cargo/rustc not installed in this environment.");
  console.error("Install Rust (https://rustup.rs), then run: cd contracts/sealquote && cargo test --lib --locked");
  process.exit(1);
}
try {
  execSync("cargo test --lib --locked", { cwd: "contracts/sealquote", stdio: "inherit" });
} catch {
  process.exit(1);
}
