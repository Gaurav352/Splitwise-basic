import { clearTestDB, registerUser, setupTestDB, teardownTestDB } from "./setup.js";

describe("Settlement Management API", () => {
  beforeAll(setupTestDB);
  afterEach(clearTestDB);
  afterAll(teardownTestDB);

  test("supports partial payments, prevents overpayment and duplicate keys, and handles concurrency", async () => {
    const alice = await registerUser("Alice", "alice@test.com");
    const bob = await registerUser("Bob", "bob@test.com");

    const groupRes = await alice.agent.post("/api/groups").send({
      name: "Roommates",
      memberIds: [bob.user.id]
    });
    const groupId = groupRes.body.data.group._id;

    await alice.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Groceries",
      amount: 1000,
      category: "FOOD",
      paidBy: alice.user.id,
      splitType: "EQUAL",
      splits: [{ userId: alice.user.id }, { userId: bob.user.id }]
    });

    const partialRes = await bob.agent.post(`/api/groups/${groupId}/settlements`).send({
      fromUser: bob.user.id,
      toUser: alice.user.id,
      amount: 200,
      note: "First installment",
      idempotencyKey: "pay-001"
    });
    expect(partialRes.statusCode).toBe(201);

    const bobBalanceAfterPartial = partialRes.body.data.balances.find(
      (b) => b.userId === bob.user.id
    );
    expect(bobBalanceAfterPartial.balance).toBe(-300);

    const dupRes = await bob.agent.post(`/api/groups/${groupId}/settlements`).send({
      fromUser: bob.user.id,
      toUser: alice.user.id,
      amount: 200,
      idempotencyKey: "pay-001"
    });
    expect(dupRes.statusCode).toBe(409);

    const overpayRes = await bob.agent.post(`/api/groups/${groupId}/settlements`).send({
      fromUser: bob.user.id,
      toUser: alice.user.id,
      amount: 400
    });
    expect(overpayRes.statusCode).toBe(400);
    expect(overpayRes.body.message).toMatch(/exceeds outstanding balance/i);

    const [c1, c2] = await Promise.all([
      bob.agent.post(`/api/groups/${groupId}/settlements`).send({
        fromUser: bob.user.id,
        toUser: alice.user.id,
        amount: 300,
        idempotencyKey: "concurrent-1"
      }),
      bob.agent.post(`/api/groups/${groupId}/settlements`).send({
        fromUser: bob.user.id,
        toUser: alice.user.id,
        amount: 300,
        idempotencyKey: "concurrent-2"
      })
    ]);

    const statuses = [c1.statusCode, c2.statusCode].sort((x, y) => x - y);
    expect(statuses).toEqual([201, 400]);

    const historyRes = await alice.agent.get(`/api/groups/${groupId}/settlements`);
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.body.data.settlements).toHaveLength(2);

    const balRes = await alice.agent.get(`/api/groups/${groupId}/balances`);
    expect(balRes.body.data.myBalance.status).toBe("SETTLED");
  });
});
