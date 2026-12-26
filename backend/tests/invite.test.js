import { Invite } from "../src/models/invite.model.js";
import { clearTestDB, registerUser, setupTestDB, teardownTestDB } from "./setup.js";

describe("Room Invitations API", () => {
  beforeAll(setupTestDB);
  afterEach(clearTestDB);
  afterAll(teardownTestDB);

  test("creates invite with 2-day expiry, lets invitee view and accept", async () => {
    const alice = await registerUser("Alice", "alice@test.com");
    const bob = await registerUser("Bob", "bob@test.com");

    const groupRes = await alice.agent.post("/api/groups").send({
      name: "Manali Trip"
    });
    const groupId = groupRes.body.data.group._id;

    const inviteRes = await alice.agent
      .post(`/api/groups/${groupId}/invites`)
      .send({ email: "bob@test.com" });
    expect(inviteRes.statusCode).toBe(201);
    expect(inviteRes.body.data.emailSent).toBe(true);

    const invite = inviteRes.body.data.invite;
    const diffMs = new Date(invite.expiresAt).getTime() - Date.now();
    const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
    expect(diffMs).toBeGreaterThan(twoDaysMs - 60000);
    expect(diffMs).toBeLessThanOrEqual(twoDaysMs + 1000);

    const dupRes = await alice.agent
      .post(`/api/groups/${groupId}/invites`)
      .send({ email: "bob@test.com" });
    expect(dupRes.statusCode).toBe(409);

    const myInvitesRes = await bob.agent.get("/api/invites/me");
    expect(myInvitesRes.statusCode).toBe(200);
    expect(myInvitesRes.body.data.invites).toHaveLength(1);
    expect(myInvitesRes.body.data.invites[0].group.name).toBe("Manali Trip");

    const acceptRes = await bob.agent.post(`/api/invites/${invite._id}/accept`);
    expect(acceptRes.statusCode).toBe(200);
    expect(acceptRes.body.data.group.members).toHaveLength(2);

    const bobGroups = await bob.agent.get("/api/groups");
    expect(bobGroups.body.data.groups).toHaveLength(1);

    const remaining = await Invite.countDocuments({});
    expect(remaining).toBe(0);
  });

  test("configures TTL index on expiresAt with expireAfterSeconds 0", async () => {
    await Invite.syncIndexes();
    const indexes = await Invite.collection.indexes();
    const ttlIndex = indexes.find((idx) => idx.key && idx.key.expiresAt === 1);
    expect(ttlIndex).toBeDefined();
    expect(ttlIndex.expireAfterSeconds).toBe(0);
  });

  test("declines invite and rejects expired invite or wrong user", async () => {
    const alice = await registerUser("Alice", "alice@test.com");
    const bob = await registerUser("Bob", "bob@test.com");
    const charlie = await registerUser("Charlie", "charlie@test.com");

    const groupRes = await alice.agent.post("/api/groups").send({
      name: "Room 402"
    });
    const groupId = groupRes.body.data.group._id;

    const inv1 = await alice.agent
      .post(`/api/groups/${groupId}/invites`)
      .send({ email: "bob@test.com" });
    const inviteId = inv1.body.data.invite._id;

    const wrongUserRes = await charlie.agent.post(`/api/invites/${inviteId}/accept`);
    expect(wrongUserRes.statusCode).toBe(403);

    const declineRes = await bob.agent.post(`/api/invites/${inviteId}/decline`);
    expect(declineRes.statusCode).toBe(200);

    const inv2 = await alice.agent
      .post(`/api/groups/${groupId}/invites`)
      .send({ email: "charlie@test.com" });
    const expiredId = inv2.body.data.invite._id;

    await Invite.updateOne(
      { _id: expiredId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    const expiredAccept = await charlie.agent.post(`/api/invites/${expiredId}/accept`);
    expect(expiredAccept.statusCode).toBe(410);
  });
});
