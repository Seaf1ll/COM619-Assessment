import { prisma } from "../src/lib/prisma";

type Kind = "cuisine" | "meal" | "foodType" | "preference";

const groups: { type: Kind; names: string[] }[] = [
  {
    type: "cuisine",
    names: [
      "Nigerian",
      "Ghanaian",
      "Indian",
      "Italian",
      "Mexican",
      "Chinese",
      "Japanese",
      "Thai",
      "French",
      "American",
      "British",
      "Jamaican",
      "Moroccan",
      "Ethiopian",
    ],
  },
  { type: "meal", names: ["Breakfast", "Lunch", "Dinner", "Snack"] },
  {
    type: "foodType",
    names: ["Desserts", "Soups", "Pasta", "Smoothies", "Cakes", "Parfaits"],
  },
  {
    type: "preference",
    names: ["Healthy Meals", "Vegetarian", "Vegan", "Quick & Easy"],
  },
];

// If a recipe name has the word, it joins these categories.
const rules: [string, string[]][] = [
  ["soup", ["Lunch", "Soups"]],
  ["pasta", ["Dinner", "Pasta"]],
  ["chicken", ["Dinner"]],
  ["smoothie", ["Breakfast", "Smoothies", "Healthy Meals"]],
  ["bowl", ["Lunch", "Healthy Meals"]],
  ["crumble", ["Desserts"]],
  ["cookie", ["Desserts", "Snack"]],
];

async function link(recipeId: number, categoryId: number): Promise<void> {
  await prisma.recipeCategory.upsert({
    where: { recipeId_categoryId: { recipeId, categoryId } },
    create: { recipeId, categoryId },
    update: {},
  });
}

async function main(): Promise<void> {
  for (const group of groups) {
    for (const name of group.names) {
      await prisma.category.upsert({
        where: { type_name: { type: group.type, name } },
        create: { type: group.type, name },
        update: {},
      });
    }
  }

  const categories = await prisma.category.findMany();
  const recipes = await prisma.recipe.findMany({
    select: { id: true, name: true, cuisine: true },
  });

  for (const recipe of recipes) {
    // The old cuisine text becomes a cuisine category link.
    const cuisine = await prisma.category.upsert({
      where: { type_name: { type: "cuisine", name: recipe.cuisine } },
      create: { type: "cuisine", name: recipe.cuisine },
      update: {},
    });
    await link(recipe.id, cuisine.id);

    const lower = recipe.name.toLowerCase();
    for (const [word, names] of rules) {
      if (!lower.includes(word)) continue;
      for (const category of categories.filter((c) => names.includes(c.name))) {
        await link(recipe.id, category.id);
      }
    }
  }
}

main().finally(() => prisma.$disconnect());
