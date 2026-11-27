import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// Every run uses new emails, so nothing clashes with real accounts.
const stamp = Date.now();
const ownerEmail = `owner-${stamp}@example.com`;
const otherEmail = `other-${stamp}@example.com`;
const password = "password123";

let ownerToken = "";
let otherToken = "";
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

beforeAll(async () => {
  ownerToken = await register("Owner Test", ownerEmail);
  otherToken = await register("Other Test", otherEmail);

  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: ownerEmail },
  });

  const publicRecipe = await prisma.recipe.create({
    data: {
      userId: owner.id,
      name: "Test public recipe",
      cuisine: "Test",
      minutes: 20,
      isPublic: true,
      ingredients: {
        create: [{ name: "rice", quantity: 200, unit: "g", position: 1 }],
      },
      steps: { create: [{ stepNumber: 1, instruction: "Cook the rice." }] },
    },
  });
  const privateRecipe = await prisma.recipe.create({
    data: {
      userId: owner.id,
      name: "Test private recipe",
      cuisine: "Test",
      minutes: 10,
      isPublic: false,
    },
  });

  publicId = publicRecipe.id;
  privateId = privateRecipe.id;
});

// Deleting the users also deletes their recipes, likes and comments.
afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { in: [ownerEmail, otherEmail] } },
  });
  await prisma.$disconnect();
});

describe("GET /api/recipes/:id", () => {
  it("returns a public recipe with its ingredients and steps", async () => {
    const res = await request(app).get(`/api/recipes/${publicId}`);

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Test public recipe");
    expect(res.body.ingredients).toHaveLength(1);
    expect(res.body.steps).toHaveLength(1);
    expect(res.body.viewer.isOwner).toBe(false);
  });

  it("returns 404 for a recipe that does not exist", async () => {
    const res = await request(app).get("/api/recipes/99999999");
    expect(res.status).toBe(404);
  });

  it("returns 400 for an id that is not a number", async () => {
    const res = await request(app).get("/api/recipes/abc");
    expect(res.status).toBe(400);
  });

  it("hides a private recipe from guests", async () => {
    const res = await request(app).get(`/api/recipes/${privateId}`);
    expect(res.status).toBe(404);
  });

  it("hides a private recipe from other users", async () => {
    const res = await request(app)
      .get(`/api/recipes/${privateId}`)
      .set(as(otherToken));
    expect(res.status).toBe(404);
  });

  it("shows a private recipe to its owner", async () => {
    const res = await request(app)
      .get(`/api/recipes/${privateId}`)
      .set(as(ownerToken));

    expect(res.status).toBe(200);
    expect(res.body.viewer.isOwner).toBe(true);
  });
});

describe("likes", () => {
  it("needs a sign in", async () => {
    const res = await request(app).post(`/api/recipes/${publicId}/like`);
    expect(res.status).toBe(401);
  });

  it("counts a like once, even if sent twice", async () => {
    await request(app)
      .post(`/api/recipes/${publicId}/like`)
      .set(as(otherToken));
    const res = await request(app)
      .post(`/api/recipes/${publicId}/like`)
      .set(as(otherToken));

    expect(res.status).toBe(200);
    expect(res.body.liked).toBe(true);
    expect(res.body.likes).toBe(1);
  });

  it("removes a like", async () => {
    const res = await request(app)
      .delete(`/api/recipes/${publicId}/like`)
      .set(as(otherToken));

    expect(res.status).toBe(200);
    expect(res.body.liked).toBe(false);
    expect(res.body.likes).toBe(0);
  });

  it("does not let another user like a private recipe", async () => {
    const res = await request(app)
      .post(`/api/recipes/${privateId}/like`)
      .set(as(otherToken));
    expect(res.status).toBe(404);
  });
});

describe("favourites", () => {
  it("adds a favourite and shows it on the recipe", async () => {
    const add = await request(app)
      .post(`/api/recipes/${publicId}/favourite`)
      .set(as(otherToken));
    expect(add.status).toBe(200);
    expect(add.body.favourited).toBe(true);

    const detail = await request(app)
      .get(`/api/recipes/${publicId}`)
      .set(as(otherToken));
    expect(detail.body.viewer.favourited).toBe(true);
  });

  it("removes a favourite", async () => {
    const res = await request(app)
      .delete(`/api/recipes/${publicId}/favourite`)
      .set(as(otherToken));

    expect(res.status).toBe(200);
    expect(res.body.favourited).toBe(false);
  });
});

describe("comments", () => {
  it("needs a sign in", async () => {
    const res = await request(app)
      .post(`/api/recipes/${publicId}/comments`)
      .send({ body: "Hello" });

    expect(res.status).toBe(401);
  });

  it("posts a comment", async () => {
    const res = await request(app)
      .post(`/api/recipes/${publicId}/comments`)
      .set(as(otherToken))
      .send({ body: "Looks great" });

    expect(res.status).toBe(201);
    expect(res.body.body).toBe("Looks great");
    commentId = res.body.id;
  });

  it("rejects an empty comment", async () => {
    const res = await request(app)
      .post(`/api/recipes/${publicId}/comments`)
      .set(as(otherToken))
      .send({ body: "   " });

    expect(res.status).toBe(400);
  });

  it("rejects a comment that is too long", async () => {
    const res = await request(app)
      .post(`/api/recipes/${publicId}/comments`)
      .set(as(otherToken))
      .send({ body: "a".repeat(1001) });

    expect(res.status).toBe(400);
  });

  it("does not let someone else delete a comment", async () => {
    const res = await request(app)
      .delete(`/api/comments/${commentId}`)
      .set(as(ownerToken));
    expect(res.status).toBe(403);
  });

  it("lets you delete your own comment", async () => {
    const res = await request(app)
      .delete(`/api/comments/${commentId}`)
      .set(as(otherToken));
    expect(res.status).toBe(204);
  });
});
