import { Router } from "express";
import { prisma } from "../lib/prisma";
import { toRecipeSummary } from "../lib/recipeSummary";

const router = Router();

// GET /api/recipes            -> all public recipes
// GET /api/recipes?category=X -> only that cuisine
router.get("/", async (req, res) => {
  const category =
    typeof req.query.category === "string" ? req.query.category : undefined;

  const rows = await prisma.recipe.findMany({
    where: category ? { isPublic: true, cuisine: category } : { isPublic: true },
    include: {
      photos: { where: { isThumbnail: true }, take: 1 },
      _count: { select: { likes: true } },
    },
    orderBy: { createdAt: "asc" },
  });

res.json(rows.map(toRecipeSummary));
});

export default router;