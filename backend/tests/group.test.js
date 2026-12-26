import { clearTestDB, registerUser, setupTestDB, teardownTestDB } from "./setup.js";

describe("Group Management & Authorization API", () => {
  beforeAll(setupTestDB);
  afterEach(clearTestDB);
  afterAll(teardownTestDB);

  test("creates group, manages members, and blocks non-members", async () => {
    const alice = await registerUser("Alice", "alice@test.com");
    const bob = await registerUser("Bob", "bob@test.com");
    const charlie = await registerUser("Charlie", "charlie@test.com");

    const createRes = await alice.agent.post("/api/groups").send({
      name: "Goa Trip",
      description: "Beach weekend",
      memberIds: [bob.user.id]
    });
    expect(createRes.statusCode).toBe(201);
    const groupId = createRes.body.data.group._id;
    expect(createRes.body.data.group.members).toHaveLength(2);

    const forbiddenRes = await charlie.agent.get(`/api/groups/${groupId}`);
    expect(forbiddenRes.statusCode).toBe(403);

    const addRes = await alice.agent
      .post(`/api/groups/${groupId}/members`)
      .send({ email: "charlie@test.com" });
    expect(addRes.statusCode).toBe(200);
    expect(addRes.body.data.group.members).toHaveLength(3);

    const nowAllowed = await charlie.agent.get(`/api/groups/${groupId}`);
    expect(nowAllowed.statusCode).toBe(200);

    const removeRes = await alice.agent.delete(
      `/api/groups/${groupId}/members/${charlie.user.id}`
    );
    expect(removeRes.statusCode).toBe(200);
    expect(removeRes.body.data.group.members).toHaveLength(2);
  });

  test("prevents removing a member with unsettled balance", async () => {
    const alice = await registerUser("Alice", "alice@test.com");
    const bob = await registerUser("Bob", "bob@test.com");

    const groupRes = await alice.agent.post("/api/groups").send({
      name: "Flatmates",
      memberIds: [bob.user.id]
    });
    const groupId = groupRes.body.data.group._id;

    await alice.agent.post(`/api/groups/${groupId}/expenses`).send({
      title: "Rent",
      amount: 1000,
      category: "ACCOMMODATION",
      paidBy: alice.user.id,
      splitType: "EQUAL",
      splits: [{ userId: alice.user.id }, { userId: bob.user.id }]
    });

    const removeRes = await alice.agent.delete(
      `/api/groups/${groupId}/members/${bob.user.id}`
    );
    expect(removeRes.statusCode).toBe(400);
    expect(removeRes.body.message).toMatch(/unsettled balance/i);
  });
});
