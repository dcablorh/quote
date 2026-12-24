export const ASSET_LABELS: Record<string, string> = {
  native: "XLM",
  "USDC:LOCALSIM": "USDC (sim)",
  "EURC:LOCALSIM": "EURC (sim)",
};

export function assetLabel(id: string): string {
  return ASSET_LABELS[id] ?? id;
}

export function formatUnits(units: string | bigint | null | undefined, decimals = 7, maxFraction = 7): string {
  if (units === null || units === undefined) return "—";
  const n = typeof units === "bigint" ? units : BigInt(units);
  const negative = n < 0n;
  const abs = negative ? -n : n;
  const s = abs.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = decimals === 0 ? "" : s.slice(s.length - decimals).slice(0, maxFraction).replace(/0+$/, "");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped}${frac ? "." + frac : ""}`;
}

export function utc(seconds: number | null | undefined): string {
  if (!seconds) return "—";
  return new Date(seconds * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function shortHash(hash: string | null | undefined, head = 10, tail = 6): string {
  if (!hash) return "—";
  if (hash.length <= head + tail) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function countdown(target: number, now: number): string {
  const diff = target - now;
  if (diff <= 0) return "ended";
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function bpsToPct(bps: number | null | undefined): string {
  if (bps === null || bps === undefined) return "—";
  return `${(bps / 100).toFixed(2)}%`;
}
