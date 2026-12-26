import { calculateSplits } from "../src/services/split.service.js";
import { SPLIT_TYPES } from "../src/constants/enums.js";

describe("Split Service", () => {
  const u1 = "507f1f77bcf86cd799439011";
  const u2 = "507f1f77bcf86cd799439012";
  const u3 = "507f1f77bcf86cd799439013";

  test("splits equally with remainder distributed cleanly in paise", () => {
    const result = calculateSplits(1000, SPLIT_TYPES.EQUAL, [
      { userId: u1 },
      { userId: u2 },
      { userId: u3 }
    ]);

    expect(result.map((r) => r.sharePaise)).toEqual([334, 333, 333]);
    expect(result.reduce((sum, r) => sum + r.sharePaise, 0)).toBe(1000);
  });

  test("splits by exact amounts", () => {
    const result = calculateSplits(50000, SPLIT_TYPES.EXACT, [
      { userId: u1, amount: 250.5 },
      { userId: u2, amount: 149.5 },
      { userId: u3, amount: 100 }
    ]);

    expect(result.map((r) => r.sharePaise)).toEqual([25050, 14950, 10000]);
  });

  test("rejects exact split when sum does not match expense total", () => {
    expect(() =>
      calculateSplits(50000, SPLIT_TYPES.EXACT, [
        { userId: u1, amount: 200 },
        { userId: u2, amount: 200 }
      ])
    ).toThrow("Exact split total");
  });

  test("splits by percentage with exact paise conservation", () => {
    const result = calculateSplits(10000, SPLIT_TYPES.PERCENTAGE, [
      { userId: u1, percentage: 50 },
      { userId: u2, percentage: 30 },
      { userId: u3, percentage: 20 }
    ]);

    expect(result.map((r) => r.sharePaise)).toEqual([5000, 3000, 2000]);
  });

  test("rejects percentage split when sum is not 100", () => {
    expect(() =>
      calculateSplits(10000, SPLIT_TYPES.PERCENTAGE, [
        { userId: u1, percentage: 60 },
        { userId: u2, percentage: 30 }
      ])
    ).toThrow("Percentages must add up to 100");
  });

  test("splits by shares ratio 2:1:1", () => {
    const result = calculateSplits(40000, SPLIT_TYPES.SHARES, [
      { userId: u1, shares: 2 },
      { userId: u2, shares: 1 },
      { userId: u3, shares: 1 }
    ]);

    expect(result.map((r) => r.sharePaise)).toEqual([20000, 10000, 10000]);
  });

  test("rejects duplicate participants", () => {
    expect(() =>
      calculateSplits(1000, SPLIT_TYPES.EQUAL, [{ userId: u1 }, { userId: u1 }])
    ).toThrow("Duplicate participant");
  });

  test("rejects non-member participants when allowedMemberIds is provided", () => {
    const allowed = new Set([u1, u2]);
    expect(() =>
      calculateSplits(1000, SPLIT_TYPES.EQUAL, [{ userId: u1 }, { userId: u3 }], allowed)
    ).toThrow("not a member");
  });
});
