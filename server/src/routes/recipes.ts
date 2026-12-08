import { Router } from "express";
import { prisma } from "../lib/prisma";
import { toRecipeSummary } from "../lib/recipeSummary";
import { getViewerId } from "../lib/viewer";
import { requireAuth } from "../middleware/requireAuth";

const router = Router();

// GET /api/recipes                              -> all public recipes
// GET /api/recipes?category=Nigerian            -> one cuisine (old way, still works)
// GET /api/recipes?type=meal&name=Lunch         -> one category
router.get("/", async (req, res) => {
  const category =
    typeof req.query.category === "string" ? req.query.category : undefined;
  const type = typeof req.query.type === "string" ? req.query.type : undefined;
  const name = typeof req.query.name === "string" ? req.query.name : undefined;

  const validTypes = ["cuisine", "meal", "foodType", "preference"] as const;
  const filterByCategory =
    type !== undefined &&
    name !== undefined &&
    (validTypes as readonly string[]).includes(type);

  const rows = await prisma.recipe.findMany({
    where: {
      isPublic: true,
      ...(category ? { cuisine: category } : {}),
      ...(filterByCategory
        ? {
            categories: {
              some: {
                category: { type: type as (typeof validTypes)[number], name },
              },
            },
          }
        : {}),
    },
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
      categories: { include: { category: true } },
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
    categories: recipe.categories.map((c) => ({
      id: c.category.id,
      name: c.category.name,
      type: c.category.type,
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

// POST /api/recipes -> create a recipe for the signed in user
router.post("/", requireAuth, async (req, res) => {
  const userId = res.locals.userId as number;
  const {
    name,
    description,
    cuisineId,
    minutes,
    isPublic,
    ingredients,
    steps,
    categoryIds,
    photoUrl,
  } = req.body ?? {};

  const cleanName = typeof name === "string" ? name.trim() : "";

  const cleanIngredients = (Array.isArray(ingredients) ? ingredients : [])
    .map((item: any) => ({
      name: typeof item?.name === "string" ? item.name.trim() : "",
      quantity:
        typeof item?.quantity === "number" && Number.isFinite(item.quantity)
          ? item.quantity
          : null,
      unit:
        typeof item?.unit === "string" && item.unit.trim()
          ? item.unit.trim().slice(0, 20)
          : null,
    }))
    .filter((item) => item.name)
    .map((item, index) => ({ ...item, position: index + 1 }));

  const cleanSteps = (Array.isArray(steps) ? steps : [])
    .map((step: any) => (typeof step === "string" ? step : step?.instruction))
    .map((text: unknown) => (typeof text === "string" ? text.trim() : ""))
    .filter((text) => text)
    .map((instruction, index) => ({ instruction, stepNumber: index + 1 }));

  // Only ids that really exist in the Category table are used.
  const pickedIds: number[] = [
    cuisineId,
    ...(Array.isArray(categoryIds) ? categoryIds : []),
  ].filter((id: unknown): id is number => Number.isInteger(id));
  const found = pickedIds.length
    ? await prisma.category.findMany({ where: { id: { in: pickedIds } } })
    : [];
  const cuisine = found.find((c) => c.id === cuisineId && c.type === "cuisine");
  const others = found.filter((c) => c.type !== "cuisine");

  const problems: string[] = [];
  // The photo must be one this user uploaded through /api/photos.
  let cleanPhotoUrl: string | null = null;
  if (typeof photoUrl === "string" && photoUrl) {
    const match = /^\/api\/photos\/(\d+)$/.exec(photoUrl);
    const upload = match
      ? await prisma.upload.findFirst({
          where: { id: Number(match[1]), userId },
          select: { id: true },
        })
      : null;
    if (upload) cleanPhotoUrl = photoUrl;
    else problems.push("That photo was not uploaded by you");
  }
  if (categoryIds !== undefined && !Array.isArray(categoryIds)) {
    problems.push("Categories must be a list");
  }
  if (pickedIds.some((id) => !found.some((c) => c.id === id))) {
    problems.push("One of the categories does not exist");
  }
  if (!cleanName || cleanName.length > 120)
    problems.push("Give the recipe a title of up to 120 characters");
  if (!cuisine) problems.push("Choose a cuisine");
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    problems.push("Time must be a whole number of minutes");
  }
  if (cleanIngredients.length === 0)
    problems.push("Add at least one ingredient");
  if (cleanSteps.length === 0) problems.push("Add at least one step");

  if (problems.length > 0 || !cuisine) {
    res.status(400).json({ error: problems.join(". ") });
    return;
  }

  const recipe = await prisma.recipe.create({
    data: {
      userId,
      name: cleanName,
      description:
        typeof description === "string" && description.trim()
          ? description.trim()
          : null,
      cuisine: cuisine.name,
      minutes,
      isPublic: isPublic !== false,
      ingredients: { create: cleanIngredients },
      steps: { create: cleanSteps },
      photos: cleanPhotoUrl
        ? { create: { url: cleanPhotoUrl, isThumbnail: true } }
        : undefined,
      categories: {
        create: [cuisine, ...others].map((c) => ({ categoryId: c.id })),
      },
    },
  });

  res.status(201).json({ id: recipe.id });
});

export default router;
