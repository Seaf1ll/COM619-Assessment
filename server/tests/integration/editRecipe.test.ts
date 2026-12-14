import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// A few bytes that start like a PNG file. The server only checks the type and size.
const image = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);

const stamp = Date.now();
const ownerEmail = `edit-owner-${stamp}@example.com`;
const otherEmail = `edit-other-${stamp}@example.com`;
let ownerToken = "";
let otherToken = "";
let cuisineA = { id: 0, name: "" };
let cuisineB = { id: 0, name: "" };
let mealId = 0;
let recipeId = 0;

// The register route expects the name in a field called fullName.
async function register(email: string, displayName: string): Promise<string> {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email, password: "Password123!", fullName: displayName });
  return response.body.token as string;
}

// A complete recipe. No photo here, because an edit may keep the old one.
function recipeBody(overrides: Record<string, unknown> = {}) {
  return {
    name: "Edit test dish",
    description: "Edit test description",
    cuisineId: cuisineA.id,
    minutes: 20,
    isPublic: true,
    ingredients: [{ name: "Rice", quantity: 1, unit: "cup" }],
    steps: ["Cook it"],
    categoryIds: [mealId],
    ...overrides,
  };
}

function edit(id: number | string, token: string | null, data: object) {
  const req = request(app).put(`/api/recipes/${id}`);
  if (token) req.set("Authorization", `Bearer ${token}`);
  return req.send(data);
}

async function details(id: number, token = ownerToken) {
  return request(app)
    .get(`/api/recipes/${id}`)
    .set("Authorization", `Bearer ${token}`);
}

async function upload(token: string): Promise<string> {
  const response = await request(app)
    .post("/api/photos")
    .set("Authorization", `Bearer ${token}`)
    .set("Content-Type", "image/png")
    .send(image);
  return response.body.url as string;
}

beforeAll(async () => {
  ownerToken = await register(ownerEmail, "Edit Owner");
  otherToken = await register(otherEmail, "Edit Other");

  const cuisines = await prisma.category.findMany({
    where: { type: "cuisine" },
    orderBy: { id: "asc" },
    take: 2,
  });
  cuisineA = { id: cuisines[0].id, name: cuisines[0].name };
  cuisineB = { id: cuisines[1].id, name: cuisines[1].name };
  mealId = (await prisma.category.findFirstOrThrow({ where: { type: "meal" } }))
    .id;

  // Every recipe needs a photo, so the test recipe starts with one.
  const firstPhoto = await upload(ownerToken);
  const created = await request(app)
    .post("/api/recipes")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send(recipeBody({ photoUrl: firstPhoto }));
  recipeId = created.body.id;
});

// Deleting the users also deletes their recipes and uploads.
afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { in: [ownerEmail, otherEmail] } },
  });
  await prisma.$disconnect();
});

describe("PUT /api/recipes/:id", () => {
  it("rejects a visitor who is not signed in", async () => {
    const response = await edit(recipeId, null, recipeBody());

    expect(response.status).toBe(401);
  });

  it("gives 400 for an id that is not a number", async () => {
    const response = await edit("abc", ownerToken, recipeBody());

    expect(response.status).toBe(400);
  });

  it("gives 404 for a recipe that does not exist", async () => {
    const response = await edit(99999999, ownerToken, recipeBody());

    expect(response.status).toBe(404);
  });

  it("gives 403 when the recipe belongs to someone else", async () => {
    const response = await edit(
      recipeId,
      otherToken,
      recipeBody({ name: "Stolen" }),
    );

    expect(response.status).toBe(403);
    const after = await details(recipeId);
    expect(after.body.name).toBe("Edit test dish");
  });

  it("rejects an edit with no title and changes nothing", async () => {
    const response = await edit(
      recipeId,
      ownerToken,
      recipeBody({ name: "  " }),
    );

    expect(response.status).toBe(400);
    const after = await details(recipeId);
    expect(after.body.name).toBe("Edit test dish");
  });

  it("rejects an edit with no description", async () => {
    const response = await edit(
      recipeId,
      ownerToken,
      recipeBody({ description: "" }),
    );

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/description/i);
  });

  it("rejects an edit with no meal type", async () => {
    const response = await edit(
      recipeId,
      ownerToken,
      recipeBody({ categoryIds: [] }),
    );

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/meal/i);
  });

  it("rejects an edit with no ingredients", async () => {
    const response = await edit(
      recipeId,
      ownerToken,
      recipeBody({ ingredients: [] }),
    );

    expect(response.status).toBe(400);
  });

  it("changes the title, time, description, cuisine and privacy", async () => {
    const response = await edit(
      recipeId,
      ownerToken,
      recipeBody({
        name: "Edited dish",
        description: "A new description",
        cuisineId: cuisineB.id,
        minutes: 45,
        isPublic: false,
      }),
    );

    expect(response.status).toBe(200);
    const after = await details(recipeId);
    expect(after.body.name).toBe("Edited dish");
    expect(after.body.description).toBe("A new description");
    expect(after.body.minutes).toBe(45);
    expect(after.body.cuisine).toBe(cuisineB.name);
    expect(after.body.isPublic).toBe(false);
  });

  it("replaces the ingredients and steps", async () => {
    await edit(
      recipeId,
      ownerToken,
      recipeBody({
        ingredients: [
          { name: "Eggs", quantity: 3, unit: "" },
          { name: "Milk", quantity: 200, unit: "ml" },
        ],
        steps: ["Whisk", "Fry"],
      }),
    );

    const after = await details(recipeId);
    expect(after.body.ingredients.map((i: { name: string }) => i.name)).toEqual(
      ["Eggs", "Milk"],
    );
    expect(
      after.body.steps.map((s: { instruction: string }) => s.instruction),
    ).toEqual(["Whisk", "Fry"]);
  });

  it("replaces the categories", async () => {
    await edit(
      recipeId,
      ownerToken,
      recipeBody({ cuisineId: cuisineA.id, categoryIds: [mealId] }),
    );

    const after = await details(recipeId);
    const ids = after.body.categories.map((c: { id: number }) => c.id).sort();
    expect(ids).toEqual([cuisineA.id, mealId].sort());
  });

  it("keeps the old photo when no new photo is sent", async () => {
    const first = await upload(ownerToken);
    await edit(recipeId, ownerToken, recipeBody({ photoUrl: first }));

    const response = await edit(
      recipeId,
      ownerToken,
      recipeBody({ name: "Name only change" }),
    );

    expect(response.status).toBe(200);
    const after = await details(recipeId);
    expect(after.body.photos).toHaveLength(1);
    expect(after.body.photos[0].url).toBe(first);
  });

  it("replaces the photo when a new one is sent", async () => {
    const second = await upload(ownerToken);
    await edit(recipeId, ownerToken, recipeBody({ photoUrl: second }));

    const after = await details(recipeId);
    expect(after.body.photos).toHaveLength(1);
    expect(after.body.photos[0].url).toBe(second);
  });

  it("rejects a photo that another user uploaded", async () => {
    const theirs = await upload(otherToken);
    const response = await edit(
      recipeId,
      ownerToken,
      recipeBody({ photoUrl: theirs }),
    );

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/not uploaded by you/);
  });
});
