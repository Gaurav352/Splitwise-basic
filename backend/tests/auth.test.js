import request from "supertest";
import app from "../src/app.js";
import { clearTestDB, setupTestDB, teardownTestDB } from "./setup.js";

describe("Authentication API", () => {
  beforeAll(setupTestDB);
  afterEach(clearTestDB);
  afterAll(teardownTestDB);

  test("registers, accesses protected route, logs out, and logs back in", async () => {
    const agent = request.agent(app);

    const registerRes = await agent.post("/api/auth/register").send({
      name: "Alice",
      email: "alice@test.com",
      password: "password123"
    });
    expect(registerRes.statusCode).toBe(201);
    expect(registerRes.body.data.user.email).toBe("alice@test.com");
    expect(registerRes.body.data.user.password).toBeUndefined();
    expect(registerRes.headers["set-cookie"]).toBeDefined();

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.data.user.name).toBe("Alice");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.statusCode).toBe(200);

    const unauthRes = await agent.get("/api/auth/me");
    expect(unauthRes.statusCode).toBe(401);

    const loginRes = await agent.post("/api/auth/login").send({
      email: "alice@test.com",
      password: "password123"
    });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.body.data.user.email).toBe("alice@test.com");
  });

  test("rejects duplicate email and invalid password", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "alice@test.com",
      password: "password123"
    });

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Alice Two",
      email: "alice@test.com",
      password: "password123"
    });
    expect(dupRes.statusCode).toBe(409);

    const badLogin = await request(app).post("/api/auth/login").send({
      email: "alice@test.com",
      password: "wrongpassword"
    });
    expect(badLogin.statusCode).toBe(401);
  });
});
