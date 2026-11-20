import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// Every run uses a new email, so the tests never clash with real accounts.
const email = `auth-test-${Date.now()}@example.com`;
const password = "password123";
let token = "";

// Remove the test user afterwards and close the connection.
afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe("POST /api/auth/register", () => {
  it("creates an account and returns a token", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ fullName: "Auth Test", email, password });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe(email);
  });

  it("rejects an email that is already used", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ fullName: "Auth Test", email, password });

    expect(res.status).toBe(409);
  });

  it("rejects missing fields", async () => {
    const res = await request(app).post("/api/auth/register").send({ email });
    expect(res.status).toBe(400);
  });

  it("rejects a password that is too short", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        fullName: "Short Pass",
        email: "short@example.com",
        password: "123",
      });

    expect(res.status).toBe(400);
  });

  it("stores the password as a hash, not as plain text", async () => {
    const user = await prisma.user.findUnique({ where: { email } });
    expect(user?.passwordHash).not.toBe(password);
    expect(user?.passwordHash?.startsWith("$2")).toBe(true);
  });
});

describe("POST /api/auth/login", () => {
  it("signs in with the right password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email, password });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    token = res.body.token;
  });

  it("rejects the wrong password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "wrongpassword" });

    expect(res.status).toBe(401);
  });

  it("rejects an email that does not exist", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password });

    expect(res.status).toBe(401);
  });
});

describe("GET /api/auth/me and logout", () => {
  it("rejects a request with no token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns the user when the token is valid", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.email).toBe(email);
  });

  it("logs out", async () => {
    const res = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(204);
  });

  it("rejects the same token after logout", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
  });
});
