import {
  buildUserSettlementView,
  simplifyDebts
} from "../src/services/debtSimplification.service.js";

describe("Debt Simplification Service", () => {
  test("simplifies cyclic A/B/C balances to minimum transactions", () => {
    const balances = [
      { userId: "A", name: "Alice", email: "a@test.com", balancePaise: -30000 },
      { userId: "B", name: "Bob", email: "b@test.com", balancePaise: -20000 },
      { userId: "C", name: "Charlie", email: "c@test.com", balancePaise: 50000 }
    ];

    const transactions = simplifyDebts(balances);

    expect(transactions).toHaveLength(2);
    expect(transactions[0]).toMatchObject({
      from: { userId: "A" },
      to: { userId: "C" },
      amountPaise: 30000,
      amount: 300
    });
    expect(transactions[1]).toMatchObject({
      from: { userId: "B" },
      to: { userId: "C" },
      amountPaise: 20000,
      amount: 200
    });

    const aliceView = buildUserSettlementView(transactions, "A");
    expect(aliceView.isSettled).toBe(false);
    expect(aliceView.totalToPay).toBe(300);
    expect(aliceView.totalToReceive).toBe(0);
    expect(aliceView.toPay[0].to.userId).toBe("C");

    const charlieView = buildUserSettlementView(transactions, "C");
    expect(charlieView.totalToReceive).toBe(500);
    expect(charlieView.toReceive).toHaveLength(2);
  });

  test("returns empty transactions when everyone is settled", () => {
    const balances = [
      { userId: "A", name: "Alice", email: "a@test.com", balancePaise: 0 },
      { userId: "B", name: "Bob", email: "b@test.com", balancePaise: 0 }
    ];

    const transactions = simplifyDebts(balances);
    expect(transactions).toEqual([]);

    const view = buildUserSettlementView(transactions, "A");
    expect(view.isSettled).toBe(true);
    expect(view.netBalancePaise).toBe(0);
  });
});
