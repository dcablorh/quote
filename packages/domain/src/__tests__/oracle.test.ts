import { describe, expect, it } from "vitest";
import { deviationBps, evaluateOracleGuard, priceToRational, referenceReceive, type OracleSnapshot } from "../oracle";
import { netReceive, executionFee, improvementBps, nonRevealPenalty, winnerDefaultPenalty } from "../economics";

const snap = (over: Partial<OracleSnapshot> = {}): OracleSnapshot => ({
  price: "1.0",
  decimals: 7,
  source: "fixture-reference-v1",
  observedAt: 1000,
  live: false,
  ...over,
});

const policy = { maxAgeSeconds: 300, maxDeviationBps: 150, sellDecimals: 7, buyDecimals: 7 };

describe("oracle risk guard", () => {
  it("normalizes decimal conversion exactly", () => {
    // 1 sell unit = 1 buy unit at 7 decimals
    expect(priceToRational(snap(), 7, 7)).toEqual({ num: 10_000_000n * 10_000_000n, den: 10_000_000n * 10_000_000n });
    expect(referenceReceive(100_0000000n, snap(), 7, 7)).toBe(100_0000000n);
    expect(referenceReceive(100_0000000n, snap({ price: "0.995" }), 7, 7)).toBe(995_000_000n);
  });

  it("computes deviation in basis points", () => {
    expect(deviationBps(101n, 100n)).toBe(100);
    expect(deviationBps(100n, 100n)).toBe(0);
    expect(deviationBps(150n, 100n)).toBe(5000);
  });

  it("accepts fresh feed within deviation", () => {
    const res = evaluateOracleGuard({
      now: 1100,
      policy,
      creationSnapshot: snap(),
      currentSnapshot: snap({ observedAt: 1100 }),
      sellAmount: 100_0000000n,
      winnerNetReceive: 99_0000000n,
    });
    expect(res.ok).toBe(true);
  });

  it("rejects stale, future-dated, unavailable and deviating feeds", () => {
    expect(
      evaluateOracleGuard({
        now: 1301,
        policy,
        creationSnapshot: snap(),
        currentSnapshot: snap({ observedAt: 1000 }),
        sellAmount: 100_0000000n,
        winnerNetReceive: 99_0000000n,
      }),
    ).toMatchObject({ ok: false, code: "ORACLE_STALE" });

    expect(
      evaluateOracleGuard({
        now: 900,
        policy,
        creationSnapshot: snap(),
        currentSnapshot: snap({ observedAt: 1000 }),
        sellAmount: 100_0000000n,
        winnerNetReceive: 99_0000000n,
      }),
    ).toMatchObject({ ok: false, code: "ORACLE_STALE" });

    expect(
      evaluateOracleGuard({
        now: 1100,
        policy,
        creationSnapshot: snap(),
        currentSnapshot: null,
        sellAmount: 100_0000000n,
        winnerNetReceive: 99_0000000n,
      }),
    ).toMatchObject({ ok: false, code: "ORACLE_UNAVAILABLE" });

    expect(
      evaluateOracleGuard({
        now: 1100,
        policy,
        creationSnapshot: snap(),
        currentSnapshot: snap({ observedAt: 1100 }),
        sellAmount: 100_0000000n,
        winnerNetReceive: 110_0000000n,
      }),
    ).toMatchObject({ ok: false, code: "ORACLE_DEVIATION" });
  });

  it("allows exact age and deviation boundaries", () => {
    const res = evaluateOracleGuard({
      now: 1300,
      policy,
      creationSnapshot: snap(),
      currentSnapshot: snap(),
      sellAmount: 100_0000000n,
      winnerNetReceive: 101_5000000n, // 150 bps deviation exactly
    });
    expect(res.ok).toBe(true);
  });
});

describe("economics", () => {
  it("computes execution fee and net receive", () => {
    expect(executionFee(100_0000000n, 10)).toBe(1_000000n);
    expect(netReceive(100_0000000n, 10)).toBe(999_000000n);
  });

  it("computes direction-aware improvement in bps", () => {
    expect(improvementBps(101_0000000n, 100_0000000n, 1n, 1n)).toBe(100);
    expect(improvementBps(99_0000000n, 100_0000000n, 1n, 1n)).toBe(-100);
  });

  it("computes penalties from collateral", () => {
    const p = { nonRevealPenaltyBps: 100, winnerDefaultPenaltyBps: 500 };
    expect(nonRevealPenalty(100_0000000n, p)).toBe(10_000000n);
    expect(winnerDefaultPenalty(100_0000000n, p)).toBe(50_000000n);
  });
});
