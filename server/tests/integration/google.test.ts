import { describe, it, expect, afterAll, beforeEach, vi } from "vitest";
import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";
import { verifyGoogleToken } from "../../src/lib/google";

// The real check talks to Google, so the tests swap it for a fake.
vi.mock("../../src/lib/google", () => ({ verifyGoogleToken: vi.fn() }));
const fakeGoogle = vi.mocked(verifyGoogleToken);

// Every run uses new emails, so the tests never clash with real accounts.
const newEmail = `google-new-${Date.now()}@example.com`;
const oldEmail = `google-old-${Date.now()}@example.com`;

beforeEach(() => {
  fakeGoogle.mockReset();
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: [newEmail, oldEmail] } } });
  await prisma.$disconnect();
});

describe("POST /api/auth/google", () => {
  it("rejects a request with no token", async () => {
    const res = await request(app).post("/api/auth/google").send({});
    expect(res.status).toBe(400);
  });

  it("rejects a token that Google does not accept", async () => {
    fakeGoogle.mockResolvedValue(null);
    const res = await request(app).post("/api/auth/google").send({ credential: "bad-token" });
    expect(res.status).toBe(401);
  });

  it("creates a new user the first time and returns a working token", async () => {
    fakeGoogle.mockResolvedValue({ email: newEmail, name: "Google Tester" });

    const res = await request(app).post("/api/auth/google").send({ credential: "good-token" });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(newEmail);
    expect(res.body.user.displayName).toBe("Google Tester");

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(newEmail);
  });

  it("signs in to the same user the next time", async () => {
    fakeGoogle.mockResolvedValue({ email: newEmail, name: "Google Tester" });

    const first = await request(app).post("/api/auth/google").send({ credential: "good-token" });
    const second = await request(app).post("/api/auth/google").send({ credential: "good-token" });
    expect(second.body.user.id).toBe(first.body.user.id);
  });

  it("uses the existing account when the email already has a password account", async () => {
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ fullName: "Old Account", email: oldEmail, password: "password123" });

    fakeGoogle.mockResolvedValue({ email: oldEmail, name: "Someone Else" });
    const res = await request(app).post("/api/auth/google").send({ credential: "good-token" });

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(registered.body.user.id);
    expect(res.body.user.displayName).toBe("Old Account");
  });

  it("cuts a very long Google name down to 50 characters", async () => {
    const longEmail = `google-long-${Date.now()}@example.com`;
    fakeGoogle.mockResolvedValue({ email: longEmail, name: "A".repeat(80) });

    const res = await request(app).post("/api/auth/google").send({ credential: "good-token" });
    expect(res.status).toBe(200);
    expect(res.body.user.displayName).toHaveLength(50);

    await prisma.user.deleteMany({ where: { email: longEmail } });
  });

  it("gives Google users no usable password", async () => {
    fakeGoogle.mockResolvedValue({ email: newEmail, name: "Google Tester" });
    await request(app).post("/api/auth/google").send({ credential: "good-token" });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: newEmail, password: "password123" });
    expect(res.status).toBe(401);
  });
});
