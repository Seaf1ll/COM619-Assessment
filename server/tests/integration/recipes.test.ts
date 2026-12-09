import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// These tests make their own user and recipes, so they do not depend on
// the seed data or on what other people have added to the database.
const stamp = Date.now();
const email = `recipes-test-${stamp}@example.com`;
const cuisine = `TestCuisine${stamp}`;

beforeAll(async () => {
  await prisma.user.create({
    data: {
      email,
      passwordHash: "not-used-in-this-test",
      displayName: "Recipes Test",
      recipes: {
        create: [
          { name: "Test public one", cuisine, minutes: 10, isPublic: true },
          { name: "Test public two", cuisine, minutes: 20, isPublic: true },
          { name: "Secret test recipe", cuisine, minutes: 5, isPublic: false },
        ],
      },
    },
  });
});

// Deleting the user also deletes its recipes (cascade).
afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe("GET /api/recipes", () => {
  it("returns every public recipe", async () => {
    const response = await request(app).get("/api/recipes");
    const publicCount = await prisma.recipe.count({ where: { isPublic: true } });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(publicCount);
  });

  it("returns each recipe in the shape the frontend expects", async () => {
    const response = await request(app).get("/api/recipes");

    for (const recipe of response.body) {
      expect(Object.keys(recipe).sort()).toEqual(
        ["cuisine", "id", "likes", "minutes", "name", "photo"],
      );
      expect(typeof recipe.id).toBe("number");
      expect(typeof recipe.likes).toBe("number");
    }
  });

  it("filters by cuisine", async () => {
    const response = await request(app).get(`/api/recipes?category=${cuisine}`);
    const names = response.body.map((r: { name: string }) => r.name).sort();

    expect(response.status).toBe(200);
    expect(names).toEqual(["Test public one", "Test public two"]);
  });

  it("returns an empty list for a cuisine with no recipes", async () => {
    const response = await request(app).get("/api/recipes?category=Martian");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("never returns private recipes", async () => {
    const response = await request(app).get(`/api/recipes?category=${cuisine}`);
    const names = response.body.map((r: { name: string }) => r.name);

    expect(names).not.toContain("Secret test recipe");
  });
});