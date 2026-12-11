import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/requireAuth";
import { toRecipeSummary } from "../lib/recipeSummary";

const router = Router();

const summaryInclude = {
  photos: { where: { isThumbnail: true }, take: 1 },
  _count: { select: { likes: true } },
};

// GET /api/users/me/profile -> your details and your numbers
router.get("/me/profile", requireAuth, async (_req, res) => {
  const userId = res.locals.userId as number;

  const [user, recipes, likes, saved] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        displayName: true,
        email: true,
        bio: true,
        avatarUrl: true,
        createdAt: true,
      },
    }),
    prisma.recipe.count({ where: { userId } }),
    prisma.like.count({ where: { recipe: { userId } } }),
    prisma.favourite.count({ where: { userId } }),
  ]);

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ ...user, stats: { recipes, likes, saved } });
});

// GET /api/users/me/recipes -> your own recipes, public and private
router.get("/me/recipes", requireAuth, async (_req, res) => {
  const userId = res.locals.userId as number;

  const rows = await prisma.recipe.findMany({
    where: { userId },
    include: summaryInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json(rows.map((r) => ({ ...toRecipeSummary(r), isPublic: r.isPublic })));
});

// GET /api/users/me/favourites -> recipes you saved
router.get("/me/favourites", requireAuth, async (_req, res) => {
  const userId = res.locals.userId as number;

  const rows = await prisma.recipe.findMany({
    where: {
      favourites: { some: { userId } },
      OR: [{ isPublic: true }, { userId }],
    },
    include: summaryInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json(rows.map(toRecipeSummary));
});

// PUT /api/users/me -> change your name and bio
router.put("/me", requireAuth, async (req, res) => {
  const userId = res.locals.userId as number;
  const displayName =
    typeof req.body?.displayName === "string"
      ? req.body.displayName.trim()
      : "";
  const bio = req.body?.bio;
  const avatarUrl = req.body?.avatarUrl;

  if (!displayName || displayName.length > 50) {
    res.status(400).json({ error: "Your name must be 1 to 50 characters" });
    return;
  }
  if (
    bio !== undefined &&
    bio !== null &&
    (typeof bio !== "string" || bio.length > 500)
  ) {
    res.status(400).json({ error: "Your bio can be up to 500 characters" });
    return;
  }

  // A new profile photo must be one this user uploaded through /api/photos.
  let cleanAvatarUrl: string | undefined;
  if (avatarUrl !== undefined && avatarUrl !== null) {
    const match =
      typeof avatarUrl === "string"
        ? /^\/api\/photos\/(\d+)$/.exec(avatarUrl)
        : null;
    const upload = match
      ? await prisma.upload.findFirst({
          where: { id: Number(match[1]), userId },
          select: { id: true },
        })
      : null;
    if (!upload) {
      res.status(400).json({ error: "That photo was not uploaded by you" });
      return;
    }
    cleanAvatarUrl = avatarUrl;
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      displayName,
      bio: typeof bio === "string" && bio.trim() ? bio.trim() : null,
      ...(cleanAvatarUrl ? { avatarUrl: cleanAvatarUrl } : {}),
    },
    select: {
      id: true,
      email: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
    },
  });
  res.json(user);
});

export default router;
