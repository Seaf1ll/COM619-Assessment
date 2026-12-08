import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

let privateRecipeId: number;

// Runs once before the tests: add a private recipe to check it stays hidden.
beforeAll(async () => {
  const user = await prisma.user.findFirstOrThrow({
    where: { email: "demo@example.com" },
  });
  const recipe = await prisma.recipe.create({
    data: {
      userId: user.id,
      name: "Secret test recipe",
      cuisine: "Italian",
      minutes: 10,
      isPublic: false,
    },
  });
  privateRecipeId = recipe.id;
});

// Runs once after the tests: remove it again and close the connection.
afterAll(async () => {
  await prisma.recipe.delete({ where: { id: privateRecipeId } });
  await prisma.$disconnect();
});

describe("GET /api/recipes", () => {
  it("returns every public recipe", async () => {
    const response = await request(app).get("/api/recipes");
    const publicCount = await prisma.recipe.count({
      where: { isPublic: true },
    });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(publicCount);
  });

  it("returns each recipe in the shape the frontend expects", async () => {
    const response = await request(app).get("/api/recipes");

    for (const recipe of response.body) {
      expect(Object.keys(recipe).sort()).toEqual([
        "cuisine",
        "id",
        "likes",
        "minutes",
        "name",
        "photo",
      ]);
      expect(typeof recipe.id).toBe("number");
      expect(typeof recipe.likes).toBe("number");
    }
  });

  it("filters by cuisine", async () => {
    const response = await request(app).get("/api/recipes?category=Indian");
    const indianCount = await prisma.recipe.count({
      where: { cuisine: "Indian", isPublic: true },
    });

    expect(response.status).toBe(200);
    expect(indianCount).toBeGreaterThan(0);
    expect(response.body).toHaveLength(indianCount);
    for (const recipe of response.body) {
      expect(recipe.cuisine).toBe("Indian");
    }
  });

  it("returns an empty list for a cuisine with no recipes", async () => {
    const response = await request(app).get("/api/recipes?category=Martian");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("never returns private recipes", async () => {
    const response = await request(app).get("/api/recipes?category=Italian");
    const names = response.body.map((r: { name: string }) => r.name);

    expect(names).not.toContain("Secret test recipe");
  });
});
