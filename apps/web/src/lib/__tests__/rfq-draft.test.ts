import { describe, it, expect } from "vitest";
import { parseAmount } from "@sealquote/domain";
import { initialRfqDraft, restoreRfqDraft, validateRfqDraft, type Draft } from "../rfq-draft";
import { rfqNumber } from "../testnet-input";
const makers = [{ accountId: "acct_maker", name: "Maker", orgName: "Market" }];
const assets = [
  { id: "native", label: "XLM", balance: parseAmount("250000").toString(), riskRemaining: parseAmount("200000").toString() },
  { id: "USDC:LOCALSIM", label: "USDC", balance: parseAmount("150000").toString(), riskRemaining: null },
];
const base = initialRfqDraft(makers);
const check = (changes: Partial<Draft>) => validateRfqDraft({ ...base, ...changes }, assets, makers);
describe("RFQ review guard", () => {
  it("accepts the smallest quantity and names the relevant asset in amount errors", () => {
    expect(check({ sellAmount: "0.0000001" }).ticket).not.toBeNull();
    expect(check({ sellAmount: "1,000" }).errors.sellAmount).toContain("XLM");
    expect(check({ sellAssetId: "USDC:LOCALSIM", buyAssetId: "native", sellAmount: "0" }).errors.sellAmount).toContain("USDC (sim)");
    expect(check({ minReceive: "0" }).errors.minReceive).toContain("USDC (sim)");
    expect(check({ makerCollateral: "0" }).errors.makerCollateral).toContain("USDC (sim)");
    expect(check({ minReceive: "999999999999999999999999999999999999999" }).errors.minReceive).toContain("too large");
  });
  it("gives one person five minutes for each manual bidding and reveal step", () => {
    expect(base.commitWindowSeconds).toBe("300");
    expect(base.revealWindowSeconds).toBe("300");
    expect(base.graceWindowSeconds).toBe("300");
    expect(check({}).ticket?.commitWindowSeconds).toBe(300);
  });
  it("converts valid fields to exact shared schema values", () => {
    const result = check({ sellAmount: "1.1234567", commitWindowSeconds: "30", revealWindowSeconds: "3600", graceWindowSeconds: "10", feeBps: "500", oracleMaxAgeSeconds: "3600", oracleMaxDeviationBps: "5000", nonRevealPenaltyBps: "5000", winnerDefaultPenaltyBps: "0" });
    expect(result.errors).toEqual({});
    expect(result.ticket?.sellAmount).toBe("1.1234567");
    expect(result.ticket?.feeBps).toBe(500);
    expect(result.ticket?.graceWindowSeconds).toBe(10);
  });
  it.each(["0", "", "-1", "1e3", "1.12345678", "1,000", "   ", "9999999999999999999999999999999999999999"])("blocks invalid sell quantity %s", (value) => {
    const result = check({ sellAmount: value });
    expect(result.ticket).toBeNull();
    expect(result.errors.sellAmount).toBeTruthy();
  });
  it("compares exact current balance and remaining risk headroom", () => {
    expect(check({ sellAmount: "200000" }).ticket).not.toBeNull();
    expect(check({ sellAmount: "200000.0000001" }).errors.sellAmount).toContain("200,000 XLM");
    expect(check({ sellAmount: "250000.0000001" }).errors.sellAmount).toMatch(/available/);
    expect(check({ sellAssetId: "USDC:LOCALSIM", buyAssetId: "native", sellAmount: "150000" }).ticket).not.toBeNull();
  });
  it.each([
    ["commitWindowSeconds", "29"], ["commitWindowSeconds", "30.5"], ["commitWindowSeconds", "3601"], ["revealWindowSeconds", "3601"], ["graceWindowSeconds", "9"], ["graceWindowSeconds", "3601"],
    ["feeBps", "501"], ["feeBps", "10.5"], ["feeBps", ""], ["nonRevealPenaltyBps", "5001"], ["winnerDefaultPenaltyBps", "-1"],
    ["oracleMaxAgeSeconds", "9"], ["oracleMaxAgeSeconds", "3601"], ["oracleMaxDeviationBps", "0"], ["oracleMaxDeviationBps", "5001"],
  ] as const)("blocks %s=%s", (key, value) => {
    const result = check({ [key]: value });
    expect(result.ticket).toBeNull();
    expect(result.errors[key]).toBeTruthy();
  });
  it("blocks stale or duplicate makers and unsupported/same assets", () => {
    expect(check({ eligibleMakerIds: [] }).errors.makers).toBeTruthy();
    expect(check({ eligibleMakerIds: ["acct_maker", "acct_maker"] }).errors.makers).toBeTruthy();
    expect(check({ eligibleMakerIds: ["other"] }).errors.makers).toBeTruthy();
    expect(check({ buyAssetId: "native" }).errors.buyAssetId).toBeTruthy();
    expect(check({ makerCollateralAssetId: "unknown" }).errors.makerCollateralAssetId).toBeTruthy();
  });
  it("restores unsubmitted edits including invalid values, but rejects malformed storage", () => {
    const saved = { ...base, sellAmount: "7654.321", feeBps: "" };
    expect(restoreRfqDraft(saved, base)).toEqual(saved);
    expect(restoreRfqDraft({ ...saved, eligibleMakerIds: [{}] }, base)).toBeNull();
    expect(restoreRfqDraft({ ...saved, feeBps: 400 }, base)).toBeNull();
    expect(check({ feeBps: "" }).ticket).toBeNull();
  });
});
describe("testnet RFQ identifier", () => {
  it.each(["", "-1", "1.5", "abc", "18446744073709551616"])("rejects malformed or overflowing %s with RFQ-specific error", (value) => {
    expect(() => rfqNumber(value)).toThrow(/whole RFQ number/);
  });
  it("accepts full contract u64 range, including 0", () => {
    expect(rfqNumber("0")).toBe(0n);
    expect(rfqNumber("18446744073709551615")).toBe((1n << 64n) - 1n);
  });
});
