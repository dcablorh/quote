import { describe, expect, it } from "vitest";
import {
  I128_MAX,
  MoneyError,
  bpsOf,
  checkedAdd,
  checkedMul,
  checkedSub,
  formatAmount,
  formatAmountGrouped,
  mulDivFloor,
  parseAmount,
} from "../money";

describe("money", () => {
  it("parses 7-decimal amounts exactly", () => {
    expect(parseAmount("100")).toBe(1_000_000_000n);
    expect(parseAmount("0.0000001")).toBe(1n);
    expect(parseAmount("1234.5678901")).toBe(12_345_678_901n);
  });

  it("rejects excess precision, zero, negatives and non-numerics", () => {
    expect(() => parseAmount("1.12345678")).toThrow(MoneyError);
    expect(() => parseAmount("0")).toThrow(/greater than zero/);
    expect(() => parseAmount("-5")).toThrow(MoneyError);
    expect(() => parseAmount("abc")).toThrow(MoneyError);
    expect(() => parseAmount("1e5")).toThrow(MoneyError);
  });

  it("formats without floating point loss", () => {
    expect(formatAmount(1_000_000_000n)).toBe("100");
    expect(formatAmount(1n)).toBe("0.0000001");
    expect(formatAmount(12_345_678_901n)).toBe("1234.5678901");
    expect(formatAmountGrouped(12_345_678_901n)).toBe("1,234.5678901");
  });

  it("checked arithmetic bounds at i128", () => {
    expect(checkedAdd(1n, 2n)).toBe(3n);
    expect(checkedSub(5n, 2n)).toBe(3n);
    expect(checkedMul(3n, 4n)).toBe(12n);
    expect(() => checkedAdd(I128_MAX, 1n)).toThrow(/overflow/i);
    expect(mulDivFloor(10n, 3n, 4n)).toBe(7n); // floor(30/4)
    expect(() => mulDivFloor(1n, 1n, 0n)).toThrow(/division by zero/);
  });

  it("computes basis points and caps at 10000", () => {
    expect(bpsOf(10_000n, 25)).toBe(25n);
    expect(() => bpsOf(1n, 10001)).toThrow();
    expect(() => bpsOf(1n, 1.5)).toThrow();
  });
});
