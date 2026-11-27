import request from "supertest";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

const email = "settings-test@example.com";
let userId: number;
let token: string;

// Makes a login token the same way the auth route does.
function makeToken(id: number): string {
  return jwt.sign({ userId: id }, process.env.JWT_SECRET as string, {
    expiresIn: "1h",
    jwtid: randomUUID(),
  });
}

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: "not-used-in-this-test",
      displayName: "Settings Tester",
    },
  });
  userId = user.id;
  token = makeToken(user.id);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe("requireAuth", () => {
  it("rejects a request with no token", async () => {
    const response = await request(app).get("/api/users/me/preferences");
    expect(response.status).toBe(401);
  });

  it("rejects a fake token", async () => {
    const response = await request(app)
      .get("/api/users/me/preferences")
      .set("Authorization", "Bearer not-a-real-token");
    expect(response.status).toBe(401);
  });

  it("rejects a token after the user has logged out", async () => {
    const oldToken = makeToken(userId);

    const logout = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${oldToken}`);
    expect(logout.status).toBe(204);

    const response = await request(app)
      .get("/api/users/me/preferences")
      .set("Authorization", `Bearer ${oldToken}`);
    expect(response.status).toBe(401);
  });
});

describe("GET /api/users/me/preferences", () => {
  it("returns the defaults for a new user", async () => {
    const response = await request(app)
      .get("/api/users/me/preferences")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ theme: "light", units: "metric" });
  });
});

describe("PUT /api/users/me/preferences", () => {
  it("saves dark mode to the database", async () => {
    const response = await request(app)
      .put("/api/users/me/preferences")
      .set("Authorization", `Bearer ${token}`)
      .send({ theme: "dark" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ theme: "dark", units: "metric" });

    const saved = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(saved.theme).toBe("dark");
  });

  it("rejects a value that isn't allowed", async () => {
    const response = await request(app)
      .put("/api/users/me/preferences")
      .set("Authorization", `Bearer ${token}`)
      .send({ theme: "purple" });

    expect(response.status).toBe(400);
  });
});