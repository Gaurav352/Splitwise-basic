import { clearTestDB, registerUser, setupTestDB, teardownTestDB } from "./setup.js";

describe("Dashboard Analytics API", () => {
  beforeAll(setupTestDB);
  afterEach(clearTestDB);
  afterAll(teardownTestDB);

  test("returns total, individual, category, monthly, and pending balance analytics", async () => {
    const alice = await registerUser("Alice", "alice@test.com");
    const bob = await registerUser("Bob", "bob@test.com");

    const groupRes = await alice.agent.post("/api/groups").send({
      name: "Office Lunch",
      memberIds: [bob.user.id]
    });
    const groupId = groupRes.body.data.group._id;

    await alice.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Pizza",
      amount: 1000,
      category: "FOOD",
      paidBy: alice.user.id,
      splitType: "EQUAL",
      splits: [{ userId: alice.user.id }, { userId: bob.user.id }],
      expenseDate: "2026-01-15T12:00:00.000Z"
    });

    await bob.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Cab",
      amount: 400,
      category: "TRANSPORT",
      paidBy: bob.user.id,
      splitType: "EQUAL",
      splits: [{ userId: alice.user.id }, { userId: bob.user.id }],
      expenseDate: "2026-02-10T09:00:00.000Z"
    });

    const analyticsRes = await alice.agent.get(`/api/groups/${groupId}/analytics`);
    expect(analyticsRes.statusCode).toBe(200);

    const data = analyticsRes.body.data;
    expect(data.totalExpenses).toBe(1400);
    expect(data.expenseCount).toBe(2);
    expect(data.categoryBreakdown).toHaveLength(2);
    expect(data.categoryBreakdown[0].category).toBe("FOOD");
    expect(data.categoryBreakdown[0].total).toBe(1000);
    expect(data.monthlyExpenses).toEqual([
      { month: "2026-01", totalPaise: 100000, count: 1, total: 1000 },
      { month: "2026-02", totalPaise: 40000, count: 1, total: 400 }
    ]);
    expect(data.pendingBalances).toHaveLength(2);
    expect(data.myBalance.balance).toBe(300);
  });
});
