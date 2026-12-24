import { describe, expect, it } from "vitest";
import { rankReveals, type RevealCandidate } from "../ranking";

const mk = (over: Partial<RevealCandidate>): RevealCandidate => ({
  commitId: "c",
  commitSequence: 0,
  makerId: "maker",
  receiveAmount: 100n,
  valid: true,
  ...over,
});

describe("winner selection", () => {
  const opts = { minReceive: 90n, feeBps: 10 };

  it("ranks by maximum net receive", () => {
    const res = rankReveals(
      [
        mk({ commitId: "a", makerId: "m1", receiveAmount: 100n }),
        mk({ commitId: "b", makerId: "m2", receiveAmount: 120n }),
        mk({ commitId: "c", makerId: "m3", receiveAmount: 110n }),
      ],
      opts,
    );
    expect(res.winner?.commitId).toBe("b");
    expect(res.ranked.map((r) => r.commitId)).toEqual(["b", "c", "a"]);
  });

  it("is invariant to reveal order (permutations)", () => {
    const items = [
      mk({ commitId: "a", commitSequence: 1, makerId: "m1", receiveAmount: 100n }),
      mk({ commitId: "b", commitSequence: 2, makerId: "m2", receiveAmount: 120n }),
      mk({ commitId: "c", commitSequence: 0, makerId: "m3", receiveAmount: 120n }),
    ];
    for (const perm of [
      [0, 1, 2],
      [2, 1, 0],
      [1, 0, 2],
      [0, 2, 1],
    ]) {
      const res = rankReveals(perm.map((i) => items[i]), opts);
      expect(res.winner?.commitId).toBe("c");
    }
  });

  it("tie breaks by earliest commit sequence then maker id", () => {
    const res = rankReveals(
      [
        mk({ commitId: "a", commitSequence: 5, makerId: "m1", receiveAmount: 100n }),
        mk({ commitId: "b", commitSequence: 2, makerId: "m9", receiveAmount: 100n }),
        mk({ commitId: "c", commitSequence: 2, makerId: "m2", receiveAmount: 100n }),
      ],
      opts,
    );
    expect(res.winner?.commitId).toBe("c");
    expect(res.ranked.map((r) => r.commitId)).toEqual(["c", "b", "a"]);
  });

  it("enforces minimum receive and invalid reveals", () => {
    const res = rankReveals(
      [
        mk({ commitId: "low", receiveAmount: 89n }),
        mk({ commitId: "bad", receiveAmount: 200n, valid: false, invalidReason: "COMMITMENT_MISMATCH" }),
        mk({ commitId: "ok", receiveAmount: 90n }),
      ],
      opts,
    );
    expect(res.winner?.commitId).toBe("ok");
    expect(res.rejected.map((r) => r.commitId).sort()).toEqual(["bad", "low"]);
  });

  it("returns no winner when no valid quote exists", () => {
    const res = rankReveals([mk({ valid: false })], opts);
    expect(res.winner).toBeNull();
    expect(res.ranked).toHaveLength(0);
  });
});
