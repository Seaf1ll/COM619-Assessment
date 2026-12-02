import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// Every run uses new emails, so nothing clashes with real accounts.
const stamp = Date.now();
const meEmail = `profile-me-${stamp}@example.com`;
const otherEmail = `profile-other-${stamp}@example.com`;
const password = "password123";

let meToken = "";
let otherToken = "";
let meId = 0;
let otherId = 0;
let myPublicId = 0;
let myPrivateId = 0;
let otherPublicId = 0;
let otherLaterId = 0;

const as = (token: string) => ({ Authorization: `Bearer ${token}` });

async function register(name: string, email: string) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ fullName: name, email, password });
  return { token: res.body.token as string, id: res.body.user.id as number };
}

function recipeData(userId: number, name: string, isPublic: boolean) {
  return {
    userId,
    name,
    cuisine: "Test",
    minutes: 10,
    isPublic,
    ingredients: {
      create: [{ name: "rice", quantity: 1, unit: "cup", position: 1 }],
    },
    steps: { create: [{ stepNumber: 1, instruction: "Cook it." }] },
  };
}

beforeAll(async () => {
  const me = await register("Profile Me", meEmail);
  const other = await register("Profile Other", otherEmail);
  meToken = me.token;
  meId = me.id;
  otherToken = other.token;
  otherId = other.id;

  myPublicId = (
    await prisma.recipe.create({
      data: recipeData(meId, "Test my public", true),
    })
  ).id;
  myPrivateId = (
    await prisma.recipe.create({
      data: recipeData(meId, "Test my private", false),
    })
  ).id;
  otherPublicId = (
    await prisma.recipe.create({
      data: recipeData(otherId, "Test other public", true),
    })
  ).id;
  otherLaterId = (
    await prisma.recipe.create({
      data: recipeData(otherId, "Test other later", true),
    })
  ).id;

  // The other person likes my public recipe, and I save one of theirs.
  await prisma.like.create({ data: { userId: otherId, recipeId: myPublicId } });
  await prisma.favourite.create({
    data: { userId: meId, recipeId: otherPublicId },
  });
});

// Deleting the users also deletes their recipes, likes and comments.
afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { in: [meEmail, otherEmail] } },
  });
  await prisma.$disconnect();
});

describe("GET /api/users/me/profile", () => {
  it("needs a sign in", async () => {
    const res = await request(app).get("/api/users/me/profile");
    expect(res.status).toBe(401);
  });

  it("returns your details and your numbers", async () => {
    const res = await request(app)
      .get("/api/users/me/profile")
      .set(as(meToken));

    expect(res.status).toBe(200);
    expect(res.body.displayName).toBe("Profile Me");
    expect(res.body.email).toBe(meEmail);
    expect(res.body.bio).toBeNull();
    expect(res.body.stats).toEqual({ recipes: 2, likes: 1, saved: 1 });
  });

  it("never sends the password hash", async () => {
    const res = await request(app)
      .get("/api/users/me/profile")
      .set(as(meToken));
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });
});

describe("GET /api/users/me/recipes", () => {
  it("needs a sign in", async () => {
    const res = await request(app).get("/api/users/me/recipes");
    expect(res.status).toBe(401);
  });

  it("returns only your recipes, including private ones", async () => {
    const res = await request(app)
      .get("/api/users/me/recipes")
      .set(as(meToken));
    const ids = res.body.map((r: { id: number }) => r.id);

    expect(res.status).toBe(200);
    expect(ids).toEqual(expect.arrayContaining([myPublicId, myPrivateId]));
    expect(ids).not.toContain(otherPublicId);

    const privateOne = res.body.find(
      (r: { id: number }) => r.id === myPrivateId,
    );
    expect(privateOne.isPublic).toBe(false);
  });
});

describe("GET /api/users/me/favourites", () => {
  it("needs a sign in", async () => {
    const res = await request(app).get("/api/users/me/favourites");
    expect(res.status).toBe(401);
  });

  it("returns the recipes you saved", async () => {
    const res = await request(app)
      .get("/api/users/me/favourites")
      .set(as(meToken));
    const ids = res.body.map((r: { id: number }) => r.id);

    expect(res.status).toBe(200);
    expect(ids).toEqual([otherPublicId]);
  });

  it("hides a saved recipe once its owner makes it private", async () => {
    await prisma.favourite.create({
      data: { userId: meId, recipeId: otherLaterId },
    });

    const before = await request(app)
      .get("/api/users/me/favourites")
      .set(as(meToken));
    expect(before.body.map((r: { id: number }) => r.id)).toContain(
      otherLaterId,
    );

    await prisma.recipe.update({
      where: { id: otherLaterId },
      data: { isPublic: false },
    });

    const after = await request(app)
      .get("/api/users/me/favourites")
      .set(as(meToken));
    expect(after.body.map((r: { id: number }) => r.id)).not.toContain(
      otherLaterId,
    );
  });
});

describe("PUT /api/users/me", () => {
  it("needs a sign in", async () => {
    const res = await request(app)
      .put("/api/users/me")
      .send({ displayName: "Anyone" });
    expect(res.status).toBe(401);
  });

  it("changes the name and bio", async () => {
    const res = await request(app)
      .put("/api/users/me")
      .set(as(meToken))
      .send({ displayName: "  New Name  ", bio: "Loves jollof" });

    expect(res.status).toBe(200);
    expect(res.body.displayName).toBe("New Name");
    expect(res.body.bio).toBe("Loves jollof");

    const profile = await request(app)
      .get("/api/users/me/profile")
      .set(as(meToken));
    expect(profile.body.displayName).toBe("New Name");
  });

  it("clears the bio when it is empty", async () => {
    const res = await request(app)
      .put("/api/users/me")
      .set(as(meToken))
      .send({ displayName: "New Name", bio: "   " });

    expect(res.status).toBe(200);
    expect(res.body.bio).toBeNull();
  });

  it("rejects an empty name", async () => {
    const res = await request(app)
      .put("/api/users/me")
      .set(as(meToken))
      .send({ displayName: "   ", bio: "Hello" });

    expect(res.status).toBe(400);
  });

  it("rejects a name that is too long", async () => {
    const res = await request(app)
      .put("/api/users/me")
      .set(as(meToken))
      .send({ displayName: "a".repeat(51) });

    expect(res.status).toBe(400);
  });

  it("rejects a bio that is too long", async () => {
    const res = await request(app)
      .put("/api/users/me")
      .set(as(meToken))
      .send({ displayName: "New Name", bio: "a".repeat(501) });

    expect(res.status).toBe(400);
  });

  it("ignores fields it should not change", async () => {
    await request(app)
      .put("/api/users/me")
      .set(as(meToken))
      .send({ displayName: "Safe Name", email: "hacker@example.com" });

    const profile = await request(app)
      .get("/api/users/me/profile")
      .set(as(meToken));
    expect(profile.body.email).toBe(meEmail);
  });
});

describe("DELETE /api/recipes/:id", () => {
  it("needs a sign in", async () => {
    const res = await request(app).delete(`/api/recipes/${myPublicId}`);
    expect(res.status).toBe(401);
  });

  it("returns 404 for a recipe that does not exist", async () => {
    const res = await request(app)
      .delete("/api/recipes/99999999")
      .set(as(meToken));
    expect(res.status).toBe(404);
  });

  it("does not let you delete someone else's recipe", async () => {
    const res = await request(app)
      .delete(`/api/recipes/${otherPublicId}`)
      .set(as(meToken));
    expect(res.status).toBe(403);

    const still = await request(app).get(`/api/recipes/${otherPublicId}`);
    expect(still.status).toBe(200);
  });

  it("deletes your own recipe", async () => {
    const created = await prisma.recipe.create({
      data: recipeData(meId, "Test delete me", true),
    });

    const res = await request(app)
      .delete(`/api/recipes/${created.id}`)
      .set(as(meToken));
    expect(res.status).toBe(204);

    const gone = await request(app).get(`/api/recipes/${created.id}`);
    expect(gone.status).toBe(404);
  });

  it("removes its comments and likes with it", async () => {
    const created = await prisma.recipe.create({
      data: recipeData(meId, "Test delete all", true),
    });
    await prisma.comment.create({
      data: { userId: otherId, recipeId: created.id, body: "Nice" },
    });
    await prisma.like.create({
      data: { userId: otherId, recipeId: created.id },
    });

    const res = await request(app)
      .delete(`/api/recipes/${created.id}`)
      .set(as(meToken));
    expect(res.status).toBe(204);
    expect(
      await prisma.comment.count({ where: { recipeId: created.id } }),
    ).toBe(0);
    expect(await prisma.like.count({ where: { recipeId: created.id } })).toBe(
      0,
    );
  });
});
