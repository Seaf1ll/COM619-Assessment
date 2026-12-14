import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// Every run uses a new email, so nothing clashes with real accounts.
const email = `add-test-${Date.now()}@example.com`;
const password = "password123";

// A few bytes that start like a PNG file. The server only checks the type and size.
const image = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);

let token = "";
let userId = 0;
let publicId = 0;
let privateId = 0;

const as = (value: string) => ({ Authorization: `Bearer ${value}` });

// A complete recipe. beforeAll fills in the cuisine, meal type and photo.
const valid = {
  name: "Test add recipe",
  description: "A test recipe",
  cuisineId: 0,
  categoryIds: [] as number[],
  photoUrl: "",
  minutes: 30,
  isPublic: true,
  ingredients: [
    { name: "rice", quantity: 2, unit: "cups" },
    { name: "salt", quantity: null, unit: "" },
  ],
  steps: ["Wash the rice", "Cook it"],
};

const create = (body: object) =>
  request(app).post("/api/recipes").set(as(token)).send(body);

beforeAll(async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ fullName: "Add Test", email, password });
  token = res.body.token;
  userId = res.body.user.id;

  const cuisine = await prisma.category.findFirstOrThrow({
    where: { type: "cuisine" },
  });
  const meal = await prisma.category.findFirstOrThrow({
    where: { type: "meal" },
  });
  valid.cuisineId = cuisine.id;
  valid.categoryIds = [meal.id];

  const photo = await request(app)
    .post("/api/photos")
    .set(as(token))
    .set("Content-Type", "image/png")
    .send(image);
  valid.photoUrl = photo.body.url;
});

// Deleting the user also deletes the recipes the tests made.
afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe("POST /api/recipes", () => {
  it("needs a sign in", async () => {
    const res = await request(app).post("/api/recipes").send(valid);
    expect(res.status).toBe(401);
  });

  it("creates a recipe and returns its id", async () => {
    const res = await create(valid);

    expect(res.status).toBe(201);
    expect(typeof res.body.id).toBe("number");
    publicId = res.body.id;
  });

  it("saves the ingredients and steps in order", async () => {
    const res = await request(app)
      .get(`/api/recipes/${publicId}`)
      .set(as(token));

    expect(res.status).toBe(200);
    expect(res.body.ingredients.map((i: { name: string }) => i.name)).toEqual([
      "rice",
      "salt",
    ]);
    expect(res.body.ingredients[0].quantity).toBe(2);
    expect(res.body.ingredients[0].unit).toBe("cups");
    expect(res.body.ingredients[1].unit).toBeNull();
    expect(
      res.body.steps.map((s: { instruction: string }) => s.instruction),
    ).toEqual(["Wash the rice", "Cook it"]);
    expect(
      res.body.steps.map((s: { stepNumber: number }) => s.stepNumber),
    ).toEqual([1, 2]);
    expect(res.body.viewer.isOwner).toBe(true);
  });

  it("saves the description, photo and meal type", async () => {
    const res = await request(app)
      .get(`/api/recipes/${publicId}`)
      .set(as(token));

    expect(res.body.description).toBe("A test recipe");
    expect(res.body.photos[0].url).toBe(valid.photoUrl);
    expect(
      res.body.categories.some((c: { type: string }) => c.type === "meal"),
    ).toBe(true);
  });

  it("shows a public recipe in the public list", async () => {
    const res = await request(app).get("/api/recipes");
    const ids = res.body.map((r: { id: number }) => r.id);

    expect(ids).toContain(publicId);
  });

  it("keeps a private recipe out of the public list", async () => {
    const created = await create({
      ...valid,
      name: "Test private add",
      isPublic: false,
    });
    expect(created.status).toBe(201);
    privateId = created.body.id;

    const res = await request(app).get("/api/recipes");
    const ids = res.body.map((r: { id: number }) => r.id);

    expect(ids).not.toContain(privateId);
  });

  it("hides a private recipe from guests", async () => {
    const res = await request(app).get(`/api/recipes/${privateId}`);
    expect(res.status).toBe(404);
  });

  it("shows a private recipe to its owner", async () => {
    const res = await request(app)
      .get(`/api/recipes/${privateId}`)
      .set(as(token));

    expect(res.status).toBe(200);
    expect(res.body.isPublic).toBe(false);
  });

  it("trims the text and drops empty rows", async () => {
    const created = await create({
      ...valid,
      name: "  Spaced name  ",
      ingredients: [{ name: "  rice  " }, { name: "   " }],
      steps: ["  one  ", "   "],
    });
    expect(created.status).toBe(201);

    const res = await request(app)
      .get(`/api/recipes/${created.body.id}`)
      .set(as(token));

    expect(res.body.name).toBe("Spaced name");
    expect(res.body.ingredients).toHaveLength(1);
    expect(res.body.ingredients[0].name).toBe("rice");
    expect(res.body.steps).toHaveLength(1);
    expect(res.body.steps[0].instruction).toBe("one");
  });

  it("uses the signed in person as the author, not what the browser sends", async () => {
    const created = await create({
      ...valid,
      name: "Test author check",
      userId: 1,
    });
    expect(created.status).toBe(201);

    const res = await request(app)
      .get(`/api/recipes/${created.body.id}`)
      .set(as(token));

    expect(res.body.author.id).toBe(userId);
  });

  it("rejects a missing title", async () => {
    const res = await create({ ...valid, name: "" });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/title/i);
  });

  it("rejects a title that is too long", async () => {
    const res = await create({ ...valid, name: "a".repeat(121) });
    expect(res.status).toBe(400);
  });

  it("rejects a missing description", async () => {
    const res = await create({ ...valid, description: "   " });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/description/i);
  });

  it("rejects a description over 500 characters", async () => {
    const res = await create({ ...valid, description: "a".repeat(501) });
    expect(res.status).toBe(400);
  });

  it("rejects a missing cuisine", async () => {
    const res = await create({ ...valid, cuisineId: 0 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/cuisine/i);
  });

  it("rejects a recipe with no meal type", async () => {
    const res = await create({ ...valid, categoryIds: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/meal/i);
  });

  it("rejects a recipe with no photo", async () => {
    const res = await create({ ...valid, photoUrl: undefined });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/photo/i);
  });

  it("rejects a recipe that is not marked public or private", async () => {
    const res = await create({ ...valid, isPublic: undefined });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/public or private/i);
  });

  it("rejects a recipe with no ingredients", async () => {
    const res = await create({ ...valid, ingredients: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/ingredient/i);
  });

  it("rejects ingredients that have no name", async () => {
    const res = await create({
      ...valid,
      ingredients: [{ name: "  ", quantity: 1, unit: "g" }],
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/ingredient/i);
  });

  it("rejects a recipe with no steps", async () => {
    const res = await create({ ...valid, steps: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/step/i);
  });

  it("rejects a time that is not a whole number of minutes", async () => {
    for (const minutes of [0, 1.5, "60", 2000]) {
      const res = await create({ ...valid, minutes });
      expect(res.status).toBe(400);
    }
  });

  it("rejects an id that is not a cuisine", async () => {
    const meal = await prisma.category.findFirstOrThrow({
      where: { type: "meal" },
    });
    const res = await create({ ...valid, cuisineId: meal.id });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/cuisine/i);
  });

  it("saves nothing when the recipe is incomplete", async () => {
    const before = await prisma.recipe.count({ where: { userId } });
    await create({ ...valid, description: "" });
    const after = await prisma.recipe.count({ where: { userId } });

    expect(after).toBe(before);
  });
});
