import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { execSync } from "node:child_process";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// A few bytes that start like a PNG file. The server only checks the type and size.
const image = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);

// A complete recipe body without the category fields.
// beforeAll fills in photoUrl once the test user has uploaded a photo.
const baseRecipe = {
  name: "Category test recipe",
  description: "Made by the category tests",
  minutes: 20,
  isPublic: true,
  ingredients: [{ name: "Rice", quantity: 1, unit: "cup" }],
  steps: ["Cook the rice"],
  photoUrl: "",
};

const stamp = Date.now();
const email = `cat-${stamp}@example.com`;
const password = "password123";
const missingId = 2147483000; // an id that cannot exist
const as = (token: string) => ({ Authorization: `Bearer ${token}` });

// Lists may come back as a plain array or wrapped in an object.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const asList = (body: any): any[] =>
  Array.isArray(body) ? body : (body.recipes ?? body.categories ?? []);

let token = "";
let userId = 0;
let cuisineId = 0;
let cuisineName = "";
let mealId = 0;
let mealName = "";
let foodTypeId = 0;
let foodTypeName = "";
let preferenceId = 0;
let privateOnlyId = 0;
let privateOnlyName = "";
let tilePublicIds: number[] = [];
let tilePrivateId = 0;
let unrelatedPublicId = 0;
let createdId = 0;

async function makeRecipeInDb(name: string, isPublic: boolean) {
  return prisma.recipe.create({
    data: { userId, name, cuisine: "Test", minutes: 5, isPublic },
  });
}

beforeAll(async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ fullName: "Category Test", email, password });
  token = res.body.token;
  userId = (await prisma.user.findUniqueOrThrow({ where: { email } })).id;

  // Every recipe needs a photo, so the test user uploads one to reuse.
  const photo = await request(app)
    .post("/api/photos")
    .set(as(token))
    .set("Content-Type", "image/png")
    .send(image);
  baseRecipe.photoUrl = photo.body.url;

  // Our own test categories, so we do not depend on what the seed contains.
  cuisineName = `Testland ${stamp}`;
  mealName = `Testmeal ${stamp}`;
  foodTypeName = `Testfood ${stamp}`;
  const cuisine = await prisma.category.create({
    data: { name: cuisineName, type: "cuisine" },
  });
  const meal = await prisma.category.create({
    data: { name: mealName, type: "meal" },
  });
  const foodType = await prisma.category.create({
    data: { name: foodTypeName, type: "foodType" },
  });
  const preference = await prisma.category.create({
    data: { name: `Testpref ${stamp}`, type: "preference" },
  });
  cuisineId = cuisine.id;
  mealId = meal.id;
  foodTypeId = foodType.id;
  preferenceId = preference.id;

  // Two public recipes and one private recipe, all in the test meal category.
  const p1 = await makeRecipeInDb("Tile public one", true);
  const p2 = await makeRecipeInDb("Tile public two", true);
  const priv = await makeRecipeInDb("Tile private", false);
  tilePublicIds = [p1.id, p2.id];
  tilePrivateId = priv.id;
  await prisma.recipeCategory.createMany({
    data: [p1.id, p2.id, priv.id].map((recipeId) => ({
      recipeId,
      categoryId: mealId,
    })),
  });

  // A category whose only recipe is private, to check it stays hidden.
  privateOnlyName = `Testprivate ${stamp}`;
  const privateOnly = await prisma.category.create({
    data: { name: privateOnlyName, type: "meal" },
  });
  privateOnlyId = privateOnly.id;
  await prisma.recipeCategory.create({
    data: { recipeId: priv.id, categoryId: privateOnlyId },
  });

  // A public recipe with no categories, to check the filter leaves it out.
  unrelatedPublicId = (await makeRecipeInDb("Unrelated public", true)).id;
});

afterAll(async () => {
  const recipes = await prisma.recipe.findMany({ where: { userId } });
  const recipeIds = recipes.map((r) => r.id);
  const categoryIds = [
    cuisineId,
    mealId,
    foodTypeId,
    preferenceId,
    privateOnlyId,
  ];

  await prisma.recipeCategory.deleteMany({
    where: {
      OR: [
        { recipeId: { in: recipeIds } },
        { categoryId: { in: categoryIds } },
      ],
    },
  });
  await prisma.photo.deleteMany({ where: { recipeId: { in: recipeIds } } });
  await prisma.ingredient.deleteMany({
    where: { recipeId: { in: recipeIds } },
  });
  await prisma.step.deleteMany({ where: { recipeId: { in: recipeIds } } });
  await prisma.recipe.deleteMany({ where: { id: { in: recipeIds } } });
  await prisma.category.deleteMany({ where: { id: { in: categoryIds } } });
  // Deleting the user also deletes the uploaded test photo.
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

// The seed script fills the controlled list of categories once.
describe("seed script", () => {
  it("can run twice without making duplicates", async () => {
    const run = () =>
      execSync("npx tsx prisma/seedCategories.ts", { stdio: "pipe" });

    run();
    const first = await prisma.category.count();
    run();
    const second = await prisma.category.count();

    expect(first).toBeGreaterThan(0);
    expect(second).toBe(first);
  }, 120_000);

  it("fills all four types", async () => {
    for (const type of ["cuisine", "meal", "foodType", "preference"] as const) {
      expect(await prisma.category.count({ where: { type } })).toBeGreaterThan(
        0,
      );
    }
  });
});

// The tiles for the categories page, grouped by type.
describe("GET /api/categories", () => {
  type Tile = { name: string; photo: string };
  const getTiles = async () => {
    const res = await request(app).get("/api/categories");
    expect(res.status).toBe(200);
    return res.body as Record<string, Tile[]>;
  };

  it("groups the tiles by type", async () => {
    const tiles = await getTiles();

    for (const type of ["cuisine", "meal", "foodType", "preference"]) {
      expect(Array.isArray(tiles[type])).toBe(true);
    }
  });

  it("shows a category that has a public recipe, with a name and photo", async () => {
    const tiles = await getTiles();
    const tile = tiles.meal.find((t) => t.name === mealName);

    expect(tile).toBeDefined();
    // Recipes made straight in the database have no photo, so it is an empty string.
    expect(typeof tile?.photo).toBe("string");
  });

  it("hides a category whose only recipe is private", async () => {
    const tiles = await getTiles();
    const names = tiles.meal.map((t) => t.name);

    expect(names).not.toContain(privateOnlyName);
  });
});

// The choices for the add recipe form.
describe("GET /api/categories/options", () => {
  it("groups the choices by type", async () => {
    const res = await request(app).get("/api/categories/options");

    expect(res.status).toBe(200);
    for (const type of ["cuisine", "meal", "foodType", "preference"]) {
      expect(Array.isArray(res.body[type])).toBe(true);
    }
  });

  it("puts each category under its own type", async () => {
    const res = await request(app).get("/api/categories/options");
    const ids = (type: string) =>
      res.body[type].map((c: { id: number }) => c.id);

    expect(ids("cuisine")).toContain(cuisineId);
    expect(ids("meal")).toContain(mealId);
    expect(ids("foodType")).toContain(foodTypeId);
    expect(ids("preference")).toContain(preferenceId);
    expect(ids("meal")).not.toContain(cuisineId);
  });
});

// Creating a recipe with categories.
describe("POST /api/recipes with categories", () => {
  const send = (body: object) =>
    request(app).post("/api/recipes").set(as(token)).send(body);

  it("creates the recipe and links the chosen categories", async () => {
    const res = await send({
      ...baseRecipe,
      cuisineId,
      categoryIds: [mealId, foodTypeId, preferenceId],
    });

    expect(res.status).toBe(201);
    createdId = res.body.id;

    const links = await prisma.recipeCategory.findMany({
      where: { recipeId: createdId },
    });
    const linked = links.map((l) => l.categoryId);
    expect(linked).toEqual(
      expect.arrayContaining([mealId, foodTypeId, preferenceId]),
    );
  });

  it("fills the recipe's cuisine text from the chosen cuisine", async () => {
    // We kept Badr's cuisine column, so it must match the category name.
    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: createdId },
    });
    expect(saved.cuisine).toBe(cuisineName);
  });

  it("rejects a recipe with no cuisine", async () => {
    const res = await send({ ...baseRecipe, categoryIds: [mealId] });
    expect(res.status).toBe(400);
  });

  it("rejects a cuisine id that is really a meal category", async () => {
    const res = await send({
      ...baseRecipe,
      cuisineId: mealId,
      categoryIds: [],
    });
    expect(res.status).toBe(400);
  });

  it("rejects a cuisine id that does not exist", async () => {
    const res = await send({
      ...baseRecipe,
      cuisineId: missingId,
      categoryIds: [mealId],
    });
    expect(res.status).toBe(400);
  });

  it("rejects an unknown category id and saves nothing", async () => {
    const before = await prisma.recipe.count({ where: { userId } });

    const res = await send({
      ...baseRecipe,
      cuisineId,
      categoryIds: [mealId, missingId],
    });

    expect(res.status).toBe(400);
    expect(await prisma.recipe.count({ where: { userId } })).toBe(before);
  });

  it("rejects categoryIds that is not a list", async () => {
    const res = await send({ ...baseRecipe, cuisineId, categoryIds: "meal" });
    expect(res.status).toBe(400);
  });

  it("rejects an empty list of categories, because a meal type is required", async () => {
    const res = await send({ ...baseRecipe, cuisineId, categoryIds: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/meal/i);
  });

  it("rejects categories that have no meal type", async () => {
    const res = await send({
      ...baseRecipe,
      cuisineId,
      categoryIds: [foodTypeId, preferenceId],
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/meal/i);
  });

  it("stores a category once even if it is sent twice", async () => {
    const res = await send({
      ...baseRecipe,
      cuisineId,
      categoryIds: [mealId, mealId],
    });

    expect(res.status).toBe(201);
    const count = await prisma.recipeCategory.count({
      where: { recipeId: res.body.id, categoryId: mealId },
    });
    expect(count).toBe(1);
  });

  it("rejects a request with no token", async () => {
    const res = await request(app)
      .post("/api/recipes")
      .send({ ...baseRecipe, cuisineId, categoryIds: [mealId] });
    expect(res.status).toBe(401);
  });
});

// Reading the categories back.
describe("recipes and their categories", () => {
  it("shows the categories on the recipe details", async () => {
    const res = await request(app).get(`/api/recipes/${createdId}`);

    expect(res.status).toBe(200);
    const names = res.body.categories.map((c: { name: string }) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([cuisineName, mealName, foodTypeName]),
    );
  });

  it("filters the recipe list by category type and name", async () => {
    const res = await request(app)
      .get("/api/recipes")
      .query({ type: "meal", name: mealName });

    expect(res.status).toBe(200);
    const ids = asList(res.body).map((r) => r.id);
    expect(ids).toEqual(expect.arrayContaining([...tilePublicIds, createdId]));
    expect(ids).not.toContain(unrelatedPublicId);
  });

  it("never returns private recipes in the filter", async () => {
    const res = await request(app)
      .get("/api/recipes")
      .query({ type: "meal", name: mealName });

    const ids = asList(res.body).map((r) => r.id);
    expect(ids).not.toContain(tilePrivateId);
  });
});
