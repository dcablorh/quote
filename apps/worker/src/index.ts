import fs from "node:fs";
import path from "node:path";
import { reconcile } from "./reconcile.ts";

const dataDir = process.env.SEALQUOTE_DATA_DIR || path.join(process.cwd(), ".data");
const candidate = ["store.json", path.join("..", "..", "..", "apps", "web", ".data", "store.json")].map((p) => (path.isAbsolute(p) ? p : path.join(dataDir, p)));

function findStore(): string {
  for (const p of candidate) if (fs.existsSync(p)) return p;
  throw new Error(`store not found (looked in ${candidate.join(", ")})`);
}

function main() {
  const file = findStore();
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const state = raw.ledger;
  const now = Number(process.env.SEALQUOTE_NOW || Math.floor(Date.now() / 1000)) + (raw.clockOffsetSeconds || 0);
  const report = reconcile(state, now);
  const checkpointFile = path.join(path.dirname(file), "worker-checkpoint.json");
  fs.writeFileSync(checkpointFile, JSON.stringify({ eventCursor: report.eventCursor, checkedAt: now, ok: report.ok }, null, 2));
  console.log(JSON.stringify({ ...report, store: file }, null, 2));
  if (!report.ok) process.exit(1);
}

main();
