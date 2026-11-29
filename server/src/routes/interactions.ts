import { Router } from "express";
import type { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/requireAuth";

const router = Router();

const person = { select: { id: true, displayName: true, avatarUrl: true } };

// Checks the recipe exists and the person may see it (public, or their own).
async function checkRecipe(req: Request, res: Response) {
  const recipeId = Number(req.params.id);
  const userId = res.locals.userId as number;
  const recipe = Number.isInteger(recipeId)
    ? await prisma.recipe.findUnique({ where: { id: recipeId } })
    : null;

  if (!recipe || (!recipe.isPublic && recipe.userId !== userId)) {
    res.status(404).json({ error: "Recipe not found" });
    return null;
  }
  return { recipeId, userId };
}

// POST /api/recipes/:id/like
router.post("/recipes/:id/like", requireAuth, async (req, res) => {
  const found = await checkRecipe(req, res);
  if (!found) return;
  const { recipeId, userId } = found;

  await prisma.like.upsert({
    where: { userId_recipeId: { userId, recipeId } },
    create: { userId, recipeId },
    update: {},
  });
  const likes = await prisma.like.count({ where: { recipeId } });
  res.json({ liked: true, likes });
});

// DELETE /api/recipes/:id/like
router.delete("/recipes/:id/like", requireAuth, async (req, res) => {
  const found = await checkRecipe(req, res);
  if (!found) return;
  const { recipeId, userId } = found;

  await prisma.like.deleteMany({ where: { userId, recipeId } });
  const likes = await prisma.like.count({ where: { recipeId } });
  res.json({ liked: false, likes });
});

// POST /api/recipes/:id/favourite
router.post("/recipes/:id/favourite", requireAuth, async (req, res) => {
  const found = await checkRecipe(req, res);
  if (!found) return;
  const { recipeId, userId } = found;

  await prisma.favourite.upsert({
    where: { userId_recipeId: { userId, recipeId } },
    create: { userId, recipeId },
    update: {},
  });
  res.json({ favourited: true });
});

// DELETE /api/recipes/:id/favourite
router.delete("/recipes/:id/favourite", requireAuth, async (req, res) => {
  const found = await checkRecipe(req, res);
  if (!found) return;
  const { recipeId, userId } = found;

  await prisma.favourite.deleteMany({ where: { userId, recipeId } });
  res.json({ favourited: false });
});

// POST /api/recipes/:id/comments
router.post("/recipes/:id/comments", requireAuth, async (req, res) => {
  const found = await checkRecipe(req, res);
  if (!found) return;

  const text = typeof req.body?.body === "string" ? req.body.body.trim() : "";
  if (!text || text.length > 1000) {
    res.status(400).json({ error: "Write a comment of up to 1000 characters" });
    return;
  }

  const comment = await prisma.comment.create({
    data: { userId: found.userId, recipeId: found.recipeId, body: text },
    include: { user: person },
  });
  res.status(201).json({
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt,
    author: comment.user,
  });
});

// PUT /api/comments/:commentId (your own comment only)
router.put("/comments/:commentId", requireAuth, async (req, res) => {
  const commentId = Number(req.params.commentId);
  const userId = res.locals.userId as number;
  const comment = Number.isInteger(commentId)
    ? await prisma.comment.findUnique({ where: { id: commentId } })
    : null;

  if (!comment) {
    res.status(404).json({ error: "Comment not found" });
    return;
  }
  if (comment.userId !== userId) {
    res.status(403).json({ error: "You can only change your own comments" });
    return;
  }

  const text = typeof req.body?.body === "string" ? req.body.body.trim() : "";
  if (!text || text.length > 1000) {
    res.status(400).json({ error: "Write a comment of up to 1000 characters" });
    return;
  }

  const updated = await prisma.comment.update({
    where: { id: commentId },
    data: { body: text },
    include: { user: person },
  });
  res.json({
    id: updated.id,
    body: updated.body,
    createdAt: updated.createdAt,
    author: updated.user,
  });
});

// DELETE /api/comments/:commentId (your own comment only)
router.delete("/comments/:commentId", requireAuth, async (req, res) => {
  const commentId = Number(req.params.commentId);
  const userId = res.locals.userId as number;
  const comment = Number.isInteger(commentId)
    ? await prisma.comment.findUnique({ where: { id: commentId } })
    : null;

  if (!comment) {
    res.status(404).json({ error: "Comment not found" });
    return;
  }
  if (comment.userId !== userId) {
    res.status(403).json({ error: "You can only delete your own comments" });
    return;
  }

  await prisma.comment.delete({ where: { id: commentId } });
  res.status(204).end();
});

// DELETE /api/recipes/:id (your own recipe only)
router.delete("/recipes/:id", requireAuth, async (req, res) => {
  const recipeId = Number(req.params.id);
  const userId = res.locals.userId as number;
  const recipe = Number.isInteger(recipeId)
    ? await prisma.recipe.findUnique({ where: { id: recipeId } })
    : null;

  if (!recipe) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }
  if (recipe.userId !== userId) {
    res.status(403).json({ error: "You can only delete your own recipes" });
    return;
  }

  await prisma.recipe.delete({ where: { id: recipeId } });
  res.status(204).end();
});

export default router;
