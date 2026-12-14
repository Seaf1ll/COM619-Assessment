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

// GET /api/recipes/popular -> the 8 public recipes people interact with most
// Score = likes + favourites + comments. Newest first when the score is the same.
// This must stay above /:id, or "popular" would be read as a recipe id.
router.get("/popular", async (_req, res) => {
  const rows = await prisma.recipe.findMany({
    where: { isPublic: true },
    include: {
      photos: { where: { isThumbnail: true }, take: 1 },
      _count: { select: { likes: true, favourites: true, comments: true } },
    },
  });

  const score = (r: (typeof rows)[number]) =>
    r._count.likes + r._count.favourites + r._count.comments;

  const top = rows
    .sort(
      (a, b) =>
        score(b) - score(a) || b.createdAt.getTime() - a.createdAt.getTime(),
    )
    .slice(0, 8);

  res.json(top.map(toRecipeSummary));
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

// Reads and checks the recipe fields sent by the add and edit forms.
// Returns either { error } or { value } with everything cleaned up.
// hasPhoto is true when the recipe being edited already has a photo,
// so an edit does not have to send a new one.
async function readRecipe(body: any, userId: number, hasPhoto = false) {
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
  } = body ?? {};

  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanDescription =
    typeof description === "string" ? description.trim() : "";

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
  if (categoryIds !== undefined && !Array.isArray(categoryIds)) {
    problems.push("Categories must be a list");
  }
  if (pickedIds.some((id) => !found.some((c) => c.id === id))) {
    problems.push("One of the categories does not exist");
  }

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

  // Every recipe must be complete before it reaches the database.
  if (!cleanName || cleanName.length > 120)
    problems.push("Give the recipe a title of up to 120 characters");
  if (!cleanDescription || cleanDescription.length > 500)
    problems.push("Add a short description of up to 500 characters");
  if (!cuisine) problems.push("Choose a cuisine");
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    problems.push("Time must be a whole number of minutes");
  }
  if (typeof isPublic !== "boolean") problems.push("Choose public or private");
  if (!others.some((c) => c.type === "meal"))
    problems.push("Choose at least one meal type");
  if (!cleanPhotoUrl && !hasPhoto && !problems.some((p) => p.includes("photo")))
    problems.push("Add a photo of the dish");
  if (cleanIngredients.length === 0)
    problems.push("Add at least one ingredient");
  if (cleanSteps.length === 0) problems.push("Add at least one step");

  if (problems.length > 0 || !cuisine) {
    return { error: problems.join(". ") };
  }

  return {
    value: {
      name: cleanName,
      description: cleanDescription,
      cuisineName: cuisine.name,
      minutes: minutes as number,
      isPublic: isPublic as boolean,
      ingredients: cleanIngredients,
      steps: cleanSteps,
      categoryIds: [cuisine, ...others].map((c) => c.id),
      photoUrl: cleanPhotoUrl,
    },
  };
}

// POST /api/recipes -> create a recipe for the signed in user
router.post("/", requireAuth, async (req, res) => {
  const userId = res.locals.userId as number;

  const result = await readRecipe(req.body, userId, false);
  if ("error" in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  const r = result.value;

  const recipe = await prisma.recipe.create({
    data: {
      userId,
      name: r.name,
      description: r.description,
      cuisine: r.cuisineName,
      minutes: r.minutes,
      isPublic: r.isPublic,
      ingredients: { create: r.ingredients },
      steps: { create: r.steps },
      photos: r.photoUrl
        ? { create: { url: r.photoUrl, isThumbnail: true } }
        : undefined,
      categories: {
        create: r.categoryIds.map((categoryId) => ({ categoryId })),
      },
    },
  });

  res.status(201).json({ id: recipe.id });
});

// PUT /api/recipes/:id -> change one of your own recipes
router.put("/:id", requireAuth, async (req, res) => {
  const userId = res.locals.userId as number;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid recipe id" });
    return;
  }

  const existing = await prisma.recipe.findUnique({
    where: { id },
    select: { userId: true },
  });
  if (!existing) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }
  if (existing.userId !== userId) {
    res.status(403).json({ error: "You can only edit your own recipes" });
    return;
  }

  // An edit may keep the photo the recipe already has.
  const photoCount = await prisma.photo.count({ where: { recipeId: id } });

  const result = await readRecipe(req.body, userId, photoCount > 0);
  if ("error" in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  const r = result.value;

  // All or nothing: the old ingredients, steps and categories are replaced together.
  await prisma.$transaction(async (tx) => {
    await tx.ingredient.deleteMany({ where: { recipeId: id } });
    await tx.step.deleteMany({ where: { recipeId: id } });
    await tx.recipeCategory.deleteMany({ where: { recipeId: id } });
    // A new photo replaces the old one. No new photo keeps the old one.
    if (r.photoUrl) await tx.photo.deleteMany({ where: { recipeId: id } });

    await tx.recipe.update({
      where: { id },
      data: {
        name: r.name,
        description: r.description,
        cuisine: r.cuisineName,
        minutes: r.minutes,
        isPublic: r.isPublic,
        ingredients: { create: r.ingredients },
        steps: { create: r.steps },
        photos: r.photoUrl
          ? { create: { url: r.photoUrl, isThumbnail: true } }
          : undefined,
        categories: {
          create: r.categoryIds.map((categoryId) => ({ categoryId })),
        },
      },
    });
  });

  res.json({ id });
});

export default router;
