/**
 * Exact integer money handling. No floating point is ever used for amounts.
 * Stellar assets use 7 decimal places (1 unit = 10_000_000 stroops).
 */

export const STELLAR_DECIMALS = 7;

export class MoneyError extends Error {
  constructor(
    public code: "INVALID_AMOUNT" | "PRECISION" | "OVERFLOW" | "UNDERFLOW" | "DIV_ZERO" | "NEGATIVE",
    message: string,
  ) {
    super(message);
    this.name = "MoneyError";
  }
}

/** Largest value representable by a signed 128-bit integer (soroban i128 max). */
export const I128_MAX = (1n << 127n) - 1n;
export const I128_MIN = -(1n << 127n);

export function assertI128(value: bigint): bigint {
  if (value > I128_MAX) throw new MoneyError("OVERFLOW", "i128 overflow");
  if (value < I128_MIN) throw new MoneyError("UNDERFLOW", "i128 underflow");
  return value;
}

export function checkedAdd(a: bigint, b: bigint): bigint {
  return assertI128(a + b);
}

export function checkedSub(a: bigint, b: bigint): bigint {
  return assertI128(a - b);
}

export function checkedMul(a: bigint, b: bigint): bigint {
  return assertI128(a * b);
}

/** Floor division with checked range; divisor must be positive. */
export function checkedDivFloor(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new MoneyError("DIV_ZERO", "division by zero");
  if (b < 0n) throw new MoneyError("NEGATIVE", "negative divisor");
  return assertI128(a / b);
}

/** floor(a * b / d) with bigint intermediate (no precision loss). */
export function mulDivFloor(a: bigint, b: bigint, d: bigint): bigint {
  if (d === 0n) throw new MoneyError("DIV_ZERO", "division by zero");
  if (a < 0n || b < 0n || d < 0n) throw new MoneyError("NEGATIVE", "mulDiv requires non-negative values");
  return assertI128((a * b) / d);
}

/** Parse a decimal string into integer base units at the given precision. */
export function parseAmount(input: string, decimals = STELLAR_DECIMALS): bigint {
  const raw = input.trim();
  if (!/^\d+(\.\d+)?$/.test(raw)) {
    throw new MoneyError("INVALID_AMOUNT", "amount must be a positive decimal number");
  }
  const [whole, frac = ""] = raw.split(".");
  if (frac.length > decimals) {
    throw new MoneyError("PRECISION", `amount supports at most ${decimals} decimal places`);
  }
  const padded = frac.padEnd(decimals, "0");
  const value = BigInt(whole + padded);
  if (value <= 0n) throw new MoneyError("NEGATIVE", "amount must be greater than zero");
  return assertI128(value);
}

/** Format integer base units for display without floating point loss. */
export function formatAmount(units: bigint, decimals = STELLAR_DECIMALS): string {
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const s = abs.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = decimals === 0 ? "" : s.slice(s.length - decimals).replace(/0+$/, "");
  const body = frac.length ? `${whole}.${frac}` : whole;
  return negative ? `-${body}` : body;
}

/** Group the whole part with thousands separators for display. */
export function formatAmountGrouped(units: bigint, decimals = STELLAR_DECIMALS): string {
  const formatted = formatAmount(units, decimals);
  const negative = formatted.startsWith("-");
  const body = negative ? formatted.slice(1) : formatted;
  const [whole, frac] = body.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped}${frac ? "." + frac : ""}`;
}

/** Basis points of a non-negative amount (floor). 10000 bps = 100%. */
export function bpsOf(amount: bigint, bps: number): bigint {
  if (!Number.isInteger(bps) || bps < 0 || bps > 10000) {
    throw new MoneyError("INVALID_AMOUNT", "basis points must be an integer in [0, 10000]");
  }
  return mulDivFloor(amount, BigInt(bps), 10000n);
}
