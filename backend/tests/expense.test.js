import { clearTestDB, registerUser, setupTestDB, teardownTestDB } from "./setup.js";

describe("Expense Management API", () => {
  beforeAll(setupTestDB);
  afterEach(clearTestDB);
  afterAll(teardownTestDB);

  test("creates, edits, filters, and deletes expenses across all split types", async () => {
    const alice = await registerUser("Alice", "alice@test.com");
    const bob = await registerUser("Bob", "bob@test.com");
    const charlie = await registerUser("Charlie", "charlie@test.com");

    const groupRes = await alice.agent.post("/api/groups").send({
      name: "Roadtrip",
      memberIds: [bob.user.id, charlie.user.id]
    });
    const groupId = groupRes.body.data.group._id;

    const equalRes = await alice.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Dinner",
      amount: 900,
      category: "FOOD",
      paidBy: alice.user.id,
      splitType: "EQUAL",
      splits: [
        { userId: alice.user.id },
        { userId: bob.user.id },
        { userId: charlie.user.id }
      ]
    });
    expect(equalRes.statusCode).toBe(201);
    const expenseId = equalRes.body.data.expense._id;

    const exactRes = await bob.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Fuel",
      amount: 1000,
      category: "TRANSPORT",
      paidBy: bob.user.id,
      splitType: "EXACT",
      splits: [
        { userId: alice.user.id, amount: 500 },
        { userId: bob.user.id, amount: 300 },
        { userId: charlie.user.id, amount: 200 }
      ]
    });
    expect(exactRes.statusCode).toBe(201);

    const pctRes = await charlie.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Hotel",
      amount: 2000,
      category: "ACCOMMODATION",
      paidBy: charlie.user.id,
      splitType: "PERCENTAGE",
      splits: [
        { userId: alice.user.id, percentage: 50 },
        { userId: bob.user.id, percentage: 25 },
        { userId: charlie.user.id, percentage: 25 }
      ]
    });
    expect(pctRes.statusCode).toBe(201);

    const sharesRes = await alice.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Snacks",
      amount: 400,
      category: "FOOD",
      paidBy: alice.user.id,
      splitType: "SHARES",
      splits: [
        { userId: alice.user.id, shares: 2 },
        { userId: bob.user.id, shares: 1 },
        { userId: charlie.user.id, shares: 1 }
      ]
    });
    expect(sharesRes.statusCode).toBe(201);
    expect(sharesRes.body.data.expense.splits[0].sharePaise).toBe(20000);

    const editRes = await alice.agent
      .patch(`/api/groups/${groupId}/expenses/${expenseId}`)
      .send({ title: "Team Dinner", amount: 1200 });
    expect(editRes.statusCode).toBe(200);
    expect(editRes.body.data.expense.title).toBe("Team Dinner");
    expect(editRes.body.data.expense.splits[0].sharePaise).toBe(40000);

    const foodList = await alice.agent.get(`/api/groups/${groupId}/expenses?category=FOOD`);
    expect(foodList.statusCode).toBe(200);
    expect(foodList.body.data.expenses).toHaveLength(2);

    const delRes = await alice.agent.delete(
      `/api/groups/${groupId}/expenses/${expenseId}`
    );
    expect(delRes.statusCode).toBe(200);

    const allList = await alice.agent.get(`/api/groups/${groupId}/expenses`);
    expect(allList.body.data.expenses).toHaveLength(3);
  });
});
