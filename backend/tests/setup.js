import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";

let replSet;

export async function setupTestDB() {
  process.env.JWT_SECRET = "test_jwt_secret_key_for_jest";
  process.env.NODE_ENV = "test";

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 }
  });
  const uri = replSet.getUri();
  await mongoose.connect(uri);
}

export async function clearTestDB() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function teardownTestDB() {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
}

export async function registerUser(name, email, password = "password123") {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/register")
    .send({ name, email, password });
  return { agent, user: res.body.data.user, res };
}
