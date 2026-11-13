import { describe, it, expect } from "vitest";
import { toRecipeSummary, type RecipeRow } from "../../src/lib/recipeSummary";

const row: RecipeRow = {
  id: 7,
  cuisine: "Italian",
  name: "Lemon garlic shrimp pasta",
  minutes: 25,
  photos: [{ url: "assets/pasta.jpg" }],
  _count: { likes: 3 },
};

describe("toRecipeSummary", () => {
  it("turns a database row into the shape the frontend expects", () => {
    expect(toRecipeSummary(row)).toEqual({
      id: 7,
      cuisine: "Italian",
      name: "Lemon garlic shrimp pasta",
      photo: "assets/pasta.jpg",
      minutes: 25,
      likes: 3,
    });
  });

  it("uses an empty photo when the recipe has no thumbnail", () => {
    const noPhoto = { ...row, photos: [] };
    expect(toRecipeSummary(noPhoto).photo).toBe("");
  });
});