import { clearTestDB, registerUser, setupTestDB, teardownTestDB } from "./setup.js";

describe("Automatic Balance Calculation & Simplification API", () => {
  beforeAll(setupTestDB);
  afterEach(clearTestDB);
  afterAll(teardownTestDB);

  test("calculates exact balances and simplified suggestions for A=3000, B=1500, C=0", async () => {
    const a = await registerUser("Alice", "a@test.com");
    const b = await registerUser("Bob", "b@test.com");
    const c = await registerUser("Charlie", "c@test.com");

    const groupRes = await a.agent.post("/api/groups").send({
      name: "Weekend",
      memberIds: [b.user.id, c.user.id]
    });
    const groupId = groupRes.body.data.group._id;

    const allSplits = [
      { userId: a.user.id },
      { userId: b.user.id },
      { userId: c.user.id }
    ];

    await a.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Booking",
      amount: 3000,
      category: "ACCOMMODATION",
      paidBy: a.user.id,
      splitType: "EQUAL",
      splits: allSplits
    });

    await b.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Food",
      amount: 1500,
      category: "FOOD",
      paidBy: b.user.id,
      splitType: "EQUAL",
      splits: allSplits
    });

    const balRes = await a.agent.get(`/api/groups/${groupId}/balances`);
    expect(balRes.statusCode).toBe(200);
    const byId = Object.fromEntries(
      balRes.body.data.balances.map((entry) => [entry.userId, entry])
    );
    expect(byId[a.user.id].balance).toBe(1500);
    expect(byId[a.user.id].status).toBe("RECEIVE");
    expect(byId[b.user.id].balance).toBe(0);
    expect(byId[b.user.id].status).toBe("SETTLED");
    expect(byId[c.user.id].balance).toBe(-1500);
    expect(byId[c.user.id].status).toBe("OWE");

    const suggestC = await c.agent.get(
      `/api/groups/${groupId}/settlements/suggestions`
    );
    expect(suggestC.statusCode).toBe(200);
    expect(suggestC.body.data.simplifiedTransactions).toHaveLength(1);
    expect(suggestC.body.data.mySummary.totalToPay).toBe(1500);
    expect(suggestC.body.data.mySummary.toPay[0].to.userId).toBe(a.user.id);
    expect(suggestC.body.data.mySummary.isSettled).toBe(false);

    const suggestB = await b.agent.get(
      `/api/groups/${groupId}/settlements/suggestions`
    );
    expect(suggestB.body.data.mySummary.isSettled).toBe(true);

    const meRes = await a.agent.get("/api/balances/me/suggestions");
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.data.overall.totalToReceive).toBe(1500);
    expect(meRes.body.data.overall.totalToPay).toBe(0);
  });
});
