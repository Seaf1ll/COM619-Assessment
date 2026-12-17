import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/requireAuth";
import { parsePreferences } from "../lib/preferences";

const router = Router();

// Every route in this file needs a logged-in user.
router.use(requireAuth);

// GET /api/users/me/preferences
router.get("/me/preferences", async (_req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: res.locals.userId },
    select: { theme: true, units: true },
  });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(user);
});

// PUT /api/users/me/preferences   body: { "theme": "dark" } and/or { "units": "imperial" }
router.put("/me/preferences", async (req, res) => {
  const parsed = parsePreferences(req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  try {
    const user = await prisma.user.update({
      where: { id: res.locals.userId },
      data: parsed.value,
      select: { theme: true, units: true },
    });
    res.json(user);
  } catch (error) {
    // P2025 = the user in the token no longer exists
    if ((error as { code?: string }).code === "P2025") {
      res.status(404).json({ error: "User not found" });
      return;
    }
    throw error;
  }
});

export default router;
