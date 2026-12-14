import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import app from "../../src/app";
import { prisma } from "../../src/lib/prisma";

// A few bytes that start like a PNG file. The server only checks the type and size.
const image = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);

const stamp = Date.now();
const ownerEmail = `photos-owner-${stamp}@example.com`;
const otherEmail = `photos-other-${stamp}@example.com`;
let ownerToken = "";
let otherToken = "";
let cuisineId = 0;
let mealId = 0;

async function register(email: string, displayName: string): Promise<string> {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email, password: "Password123!", fullName: displayName });
  return response.body.token as string;
}

async function upload(token: string): Promise<string> {
  const response = await request(app)
    .post("/api/photos")
    .set("Authorization", `Bearer ${token}`)
    .set("Content-Type", "image/png")
    .send(image);
  return response.body.url as string;
}

// A complete recipe, so only the photo decides whether it is accepted.
function newRecipe(photoUrl?: string) {
  return {
    name: "Photo test dish",
    description: "A dish for the photo tests",
    cuisineId,
    categoryIds: [mealId],
    minutes: 10,
    isPublic: true,
    ingredients: [{ name: "Rice", quantity: 1, unit: "cup" }],
    steps: ["Cook it"],
    photoUrl,
  };
}

beforeAll(async () => {
  ownerToken = await register(ownerEmail, "Photo Owner");
  otherToken = await register(otherEmail, "Photo Other");
  const cuisine = await prisma.category.findFirstOrThrow({
    where: { type: "cuisine" },
  });
  const meal = await prisma.category.findFirstOrThrow({
    where: { type: "meal" },
  });
  cuisineId = cuisine.id;
  mealId = meal.id;
});

// Deleting the users also deletes their uploads and recipes.
afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { in: [ownerEmail, otherEmail] } },
  });
  await prisma.$disconnect();
});

describe("POST /api/photos", () => {
  it("rejects a visitor who is not signed in", async () => {
    const response = await request(app)
      .post("/api/photos")
      .set("Content-Type", "image/png")
      .send(image);

    expect(response.status).toBe(401);
  });

  it("saves a photo and returns its address", async () => {
    const url = await upload(ownerToken);

    expect(url).toMatch(/^\/api\/photos\/\d+$/);
  });

  it("rejects a file that is not a JPEG, PNG or WebP image", async () => {
    const response = await request(app)
      .post("/api/photos")
      .set("Authorization", `Bearer ${ownerToken}`)
      .set("Content-Type", "application/pdf")
      .send(image);

    expect(response.status).toBe(400);
  });

  it("rejects an empty upload", async () => {
    const response = await request(app)
      .post("/api/photos")
      .set("Authorization", `Bearer ${ownerToken}`)
      .set("Content-Type", "image/png")
      .send(Buffer.alloc(0));

    expect(response.status).toBe(400);
  });

  it("rejects a photo over 1 MB", async () => {
    const response = await request(app)
      .post("/api/photos")
      .set("Authorization", `Bearer ${ownerToken}`)
      .set("Content-Type", "image/png")
      .send(Buffer.alloc(1024 * 1024 + 10));

    expect(response.status).toBe(413);
    expect(response.body.error).toMatch(/1 MB/);
  });
});

describe("GET /api/photos/:id", () => {
  it("sends the same image back with the right type", async () => {
    const url = await upload(ownerToken);
    const response = await request(app).get(url);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("image/png");
    expect(Buffer.compare(Buffer.from(response.body), image)).toBe(0);
  });

  it("gives 404 for a photo that does not exist", async () => {
    const response = await request(app).get("/api/photos/99999999");

    expect(response.status).toBe(404);
  });

  it("gives 400 for an id that is not a number", async () => {
    const response = await request(app).get("/api/photos/abc");

    expect(response.status).toBe(400);
  });
});

describe("recipe photos", () => {
  it("saves a recipe with the uploaded photo", async () => {
    const url = await upload(ownerToken);
    const created = await request(app)
      .post("/api/recipes")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(newRecipe(url));

    expect(created.status).toBe(201);

    const details = await request(app).get(`/api/recipes/${created.body.id}`);
    expect(details.body.photos[0].url).toBe(url);
    expect(details.body.photos[0].isThumbnail).toBe(true);
  });

  it("rejects a recipe with no photo", async () => {
    const response = await request(app)
      .post("/api/recipes")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(newRecipe());

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/photo/i);
  });

  it("rejects a photo that another user uploaded", async () => {
    const url = await upload(ownerToken);
    const response = await request(app)
      .post("/api/recipes")
      .set("Authorization", `Bearer ${otherToken}`)
      .send(newRecipe(url));

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/not uploaded by you/);
  });

  it("rejects a photo link that is not one of our uploads", async () => {
    const response = await request(app)
      .post("/api/recipes")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(newRecipe("https://example.com/dish.jpg"));

    expect(response.status).toBe(400);
  });
});

describe("profile picture", () => {
  it("saves the uploaded photo as the profile picture", async () => {
    const url = await upload(ownerToken);
    const response = await request(app)
      .put("/api/users/me")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ displayName: "Photo Owner", avatarUrl: url });

    expect(response.status).toBe(200);
    expect(response.body.avatarUrl).toBe(url);
  });

  it("keeps the picture when only the name changes", async () => {
    const url = await upload(ownerToken);
    await request(app)
      .put("/api/users/me")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ displayName: "Photo Owner", avatarUrl: url });

    const response = await request(app)
      .put("/api/users/me")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ displayName: "New Name" });

    expect(response.status).toBe(200);
    expect(response.body.avatarUrl).toBe(url);
  });

  it("rejects a photo that another user uploaded", async () => {
    const url = await upload(ownerToken);
    const response = await request(app)
      .put("/api/users/me")
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ displayName: "Photo Other", avatarUrl: url });

    expect(response.status).toBe(400);
  });
});
