import { Router } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

const thumbnail = {
  photos: { where: { isThumbnail: true }, take: 1, select: { url: true } },
};

// GET /api/categories -> the tiles on the categories page
router.get("/", async (_req, res) => {
  const categories = await prisma.category.findMany({
    orderBy: { id: "asc" },
    include: {
      recipes: {
        where: { recipe: { isPublic: true } },
        take: 1,
        include: { recipe: { select: thumbnail } },
      },
    },
  });

  const groups: Record<string, { name: string; photo: string }[]> = {
    cuisine: [],
    meal: [],
    foodType: [],
    preference: [],
  };

  // Only show categories that have at least one public recipe.
  for (const category of categories) {
    const first = category.recipes[0];
    if (!first) continue;
    groups[category.type]?.push({
      name: category.name,
      photo: first.recipe.photos[0]?.url ?? "",
    });
  }

  res.json(groups);
});

// GET /api/categories/options -> ids and names for the add recipe form
router.get("/options", async (_req, res) => {
  const categories = await prisma.category.findMany({
    orderBy: { id: "asc" },
    select: { id: true, type: true, name: true },
  });

  const options: Record<string, { id: number; name: string }[]> = {
    cuisine: [],
    meal: [],
    foodType: [],
    preference: [],
  };
  for (const category of categories) {
    options[category.type]?.push({ id: category.id, name: category.name });
  }

  res.json(options);
});

export default router;
