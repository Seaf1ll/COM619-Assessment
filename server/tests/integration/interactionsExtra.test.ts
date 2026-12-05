import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import type { Request } from "express";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";
import { getViewerId } from "../../src/lib/viewer";

// New emails every run, so nothing clashes with real accounts.
const stamp = Date.now();
const ownerEmail = `extra-owner-${stamp}@example.com`;
const otherEmail = `extra-other-${stamp}@example.com`;
const logoutEmail = `extra-logout-${stamp}@example.com`;
const raceEmail = `extra-race-${stamp}@example.com`;
const password = "password123";
const secret = process.env.JWT_SECRET as string;

// An id that cannot exist (the biggest ids are around 2.1 billion).
const missingId = 2147483000;

let ownerToken = "";
let otherToken = "";
let ownerId = 0;
let otherId = 0;
let publicId = 0;
let privateId = 0;
let commentId = 0;

const as = (token: string) => ({ Authorization: `Bearer ${token}` });

async function register(name: string, email: string): Promise<string> {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ fullName: name, email, password });
  return res.body.token;
}

// A fake request with just the header, so we can call getViewerId directly.
const reqWith = (authorization?: string) =>
  ({ headers: authorization ? { authorization } : {} }) as unknown as Request;

// The five things a signed in person can do to a recipe.
const actions = [
  ["like", "post", "/like"],
  ["unlike", "delete", "/like"],
  ["favourite", "post", "/favourite"],
  ["unfavourite", "delete", "/favourite"],
  ["comment", "post", "/comments"],
] as const;

beforeAll(async () => {
  ownerToken = await register("Extra Owner", ownerEmail);
  otherToken = await register("Extra Other", otherEmail);

  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: ownerEmail },
  });
  const other = await prisma.user.findUniqueOrThrow({
    where: { email: otherEmail },
  });
  ownerId = owner.id;
  otherId = other.id;

  const publicRecipe = await prisma.recipe.create({
    data: {
      userId: ownerId,
      name: "Extra public recipe",
      cuisine: "Test",
      minutes: 10,
      isPublic: true,
    },
  });
  const privateRecipe = await prisma.recipe.create({
    data: {
      userId: ownerId,
      name: "Extra private recipe",
      cuisine: "Test",
      minutes: 10,
      isPublic: false,
    },
  });
  publicId = publicRecipe.id;
  privateId = privateRecipe.id;

  // One comment by the owner, used by the edit tests.
  const comment = await request(app)
    .post(`/api/recipes/${publicId}/comments`)
    .set(as(ownerToken))
    .send({ body: "First comment" });
  commentId = comment.body.id;
});

afterAll(async () => {
  // Remove everything this file made, children first.
  const emails = [ownerEmail, otherEmail, logoutEmail, raceEmail];
  const users = await prisma.user.findMany({
    where: { email: { in: emails } },
  });
  const userIds = users.map((u) => u.id);
  const recipes = await prisma.recipe.findMany({
    where: { userId: { in: userIds } },
  });
  const recipeIds = recipes.map((r) => r.id);
  const either = {
    OR: [{ userId: { in: userIds } }, { recipeId: { in: recipeIds } }],
  };

  await prisma.comment.deleteMany({ where: either });
  await prisma.like.deleteMany({ where: either });
  await prisma.favourite.deleteMany({ where: either });
  await prisma.recipe.deleteMany({ where: { id: { in: recipeIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

// 1. Edit comment
describe("PUT /api/comments/:commentId", () => {
  it("lets the owner edit their own comment", async () => {
    const res = await request(app)
      .put(`/api/comments/${commentId}`)
      .set(as(ownerToken))
      .send({ body: "  Edited comment  " });

    expect(res.status).toBe(200);
    expect(res.body.body).toBe("Edited comment"); // spaces trimmed
    expect(res.body.author.id).toBe(ownerId);

    const saved = await prisma.comment.findUniqueOrThrow({
      where: { id: commentId },
    });
    expect(saved.body).toBe("Edited comment");
  });

  it("refuses to let someone else edit it, and leaves it unchanged", async () => {
    const before = await prisma.comment.findUniqueOrThrow({
      where: { id: commentId },
    });

    const res = await request(app)
      .put(`/api/comments/${commentId}`)
      .set(as(otherToken))
      .send({ body: "Hacked" });

    expect(res.status).toBe(403);
    const after = await prisma.comment.findUniqueOrThrow({
      where: { id: commentId },
    });
    expect(after.body).toBe(before.body);
  });

  it("returns 404 for a comment that does not exist", async () => {
    const res = await request(app)
      .put(`/api/comments/${missingId}`)
      .set(as(ownerToken))
      .send({ body: "Hello" });
    expect(res.status).toBe(404);
  });

  it("returns 404 when the id is not a number", async () => {
    const res = await request(app)
      .put("/api/comments/abc")
      .set(as(ownerToken))
      .send({ body: "Hello" });
    expect(res.status).toBe(404);
  });

  it("rejects an empty comment", async () => {
    const res = await request(app)
      .put(`/api/comments/${commentId}`)
      .set(as(ownerToken))
      .send({ body: "   " });
    expect(res.status).toBe(400);
  });

  it("rejects a comment over 1000 characters", async () => {
    const res = await request(app)
      .put(`/api/comments/${commentId}`)
      .set(as(ownerToken))
      .send({ body: "a".repeat(1001) });
    expect(res.status).toBe(400);
  });

  it("rejects a request with no token", async () => {
    const res = await request(app)
      .put(`/api/comments/${commentId}`)
      .send({ body: "Hello" });
    expect(res.status).toBe(401);
  });
});

// 2. Recipe that does not exist
describe("a recipe that does not exist", () => {
  it.each(actions)("%s returns 404", async (_name, method, suffix) => {
    const res = await request(app)
      [method](`/api/recipes/${missingId}${suffix}`)
      .set(as(otherToken))
      .send({ body: "Hello" });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Recipe not found");
  });

  it("returns 404 when the recipe id is not a number", async () => {
    const res = await request(app)
      .post("/api/recipes/abc/like")
      .set(as(otherToken));
    expect(res.status).toBe(404);
  });
});

// 3. Private recipe
describe("a private recipe", () => {
  it.each(actions)(
    "%s is refused for another user (404, so it stays hidden)",
    async (_name, method, suffix) => {
      const res = await request(app)
        [method](`/api/recipes/${privateId}${suffix}`)
        .set(as(otherToken))
        .send({ body: "Hello" });

      expect(res.status).toBe(404);
    },
  );

  it("left nothing behind from the other user", async () => {
    const where = { recipeId: privateId, userId: otherId };
    expect(await prisma.like.count({ where })).toBe(0);
    expect(await prisma.favourite.count({ where })).toBe(0);
    expect(await prisma.comment.count({ where })).toBe(0);
  });

  it("still lets the owner like, favourite and comment", async () => {
    const like = await request(app)
      .post(`/api/recipes/${privateId}/like`)
      .set(as(ownerToken));
    expect(like.status).toBe(200);
    expect(like.body).toEqual({ liked: true, likes: 1 });

    const fav = await request(app)
      .post(`/api/recipes/${privateId}/favourite`)
      .set(as(ownerToken));
    expect(fav.status).toBe(200);

    const comment = await request(app)
      .post(`/api/recipes/${privateId}/comments`)
      .set(as(ownerToken))
      .send({ body: "My own note" });
    expect(comment.status).toBe(201);
  });
});

// 4. Expired token
describe("expired token", () => {
  it("is rejected on a protected route", async () => {
    // exp is a time in the past, so the token ran out a minute ago.
    const expired = jwt.sign(
      { userId: ownerId, exp: Math.floor(Date.now() / 1000) - 60 },
      secret,
    );
    const res = await request(app).get("/api/auth/me").set(as(expired));
    expect(res.status).toBe(401);
  });

  it("a fresh token for the same user is accepted (so the test above is fair)", async () => {
    const fresh = jwt.sign({ userId: ownerId }, secret, { expiresIn: "1h" });
    const res = await request(app).get("/api/auth/me").set(as(fresh));
    expect(res.status).toBe(200);
  });
});

// 5. getViewerId
describe("getViewerId", () => {
  it("gives the user id for a good token", async () => {
    const token = jwt.sign({ userId: ownerId }, secret, { expiresIn: "1h" });
    expect(await getViewerId(reqWith(`Bearer ${token}`))).toBe(ownerId);
  });

  it("gives null when there is no header", async () => {
    expect(await getViewerId(reqWith())).toBeNull();
  });

  it("gives null when the header is not a Bearer token", async () => {
    expect(await getViewerId(reqWith("Basic abc123"))).toBeNull();
  });

  it("gives null for a made up token", async () => {
    expect(await getViewerId(reqWith("Bearer not.a.token"))).toBeNull();
  });

  it("gives null for a token signed with the wrong secret", async () => {
    const forged = jwt.sign({ userId: ownerId }, "not-the-secret");
    expect(await getViewerId(reqWith(`Bearer ${forged}`))).toBeNull();
  });

  it("gives null for an expired token", async () => {
    const expired = jwt.sign(
      { userId: ownerId, exp: Math.floor(Date.now() / 1000) - 60 },
      secret,
    );
    expect(await getViewerId(reqWith(`Bearer ${expired}`))).toBeNull();
  });

  it("gives null for a token after the user has logged out", async () => {
    const token = await register("Extra Logout", logoutEmail);
    expect(await getViewerId(reqWith(`Bearer ${token}`))).not.toBeNull();

    await request(app).post("/api/auth/logout").set(as(token));

    expect(await getViewerId(reqWith(`Bearer ${token}`))).toBeNull();
  });
});

// 6. Register race
describe("two sign ups with the same email at the same time", () => {
  it("lets one succeed and gives the other a clean 409", async () => {
    const send = () =>
      request(app)
        .post("/api/auth/register")
        .send({ fullName: "Race Test", email: raceEmail, password });

    // Promise.all starts both at once, so they race each other.
    const results = await Promise.all([send(), send()]);
    const statuses = results.map((r) => r.status);

    expect(statuses.filter((s) => s < 300)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(1);
    expect(await prisma.user.count({ where: { email: raceEmail } })).toBe(1);
  });
});
