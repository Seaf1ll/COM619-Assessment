import { Router } from "express";
import { prisma } from "../lib/prisma";
import { toRecipeSummary } from "../lib/recipeSummary";
import { getViewerId } from "../lib/viewer";

const router = Router();

// GET /api/recipes            -> all public recipes
// GET /api/recipes?category=X -> only that cuisine
router.get("/", async (req, res) => {
  const category =
    typeof req.query.category === "string" ? req.query.category : undefined;

  const rows = await prisma.recipe.findMany({
    where: category
      ? { isPublic: true, cuisine: category }
      : { isPublic: true },
    include: {
      photos: { where: { isThumbnail: true }, take: 1 },
      _count: { select: { likes: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  res.json(rows.map(toRecipeSummary));
});

// GET /api/recipes/:id -> one recipe with everything the detail page shows
router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid recipe id" });
    return;
  }

  const person = { select: { id: true, displayName: true, avatarUrl: true } };

  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      user: person,
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { stepNumber: "asc" } },
      photos: { orderBy: { position: "asc" } },
      comments: { orderBy: { createdAt: "desc" }, include: { user: person } },
      _count: { select: { likes: true, favourites: true } },
    },
  });

  const viewerId = await getViewerId(req);

  // Private recipes only show to their owner. We say "not found" so nobody learns it exists.
  if (!recipe || (!recipe.isPublic && recipe.userId !== viewerId)) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }

  let liked = false;
  let favourited = false;
  if (viewerId) {
    const key = { userId_recipeId: { userId: viewerId, recipeId: id } };
    liked = Boolean(await prisma.like.findUnique({ where: key }));
    favourited = Boolean(await prisma.favourite.findUnique({ where: key }));
  }

  res.json({
    id: recipe.id,
    name: recipe.name,
    description: recipe.description,
    cuisine: recipe.cuisine,
    minutes: recipe.minutes,
    isPublic: recipe.isPublic,
    createdAt: recipe.createdAt,
    author: recipe.user,
    photos: recipe.photos.map((p) => ({
      url: p.url,
      isThumbnail: p.isThumbnail,
    })),
    ingredients: recipe.ingredients.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unit: i.unit,
    })),
    steps: recipe.steps.map((s) => ({
      stepNumber: s.stepNumber,
      instruction: s.instruction,
    })),
    comments: recipe.comments.map((c) => ({
      id: c.id,
      body: c.body,
      createdAt: c.createdAt,
      author: c.user,
    })),
    likes: recipe._count.likes,
    favourites: recipe._count.favourites,
    viewer: { isOwner: viewerId === recipe.userId, liked, favourited },
  });
});

export default router;
