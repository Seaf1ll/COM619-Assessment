import express, { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/requireAuth";

const router = Router();

// Only these image types are accepted, and only up to 1 MB.
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

// POST /api/photos -> the request body is the image file itself.
// Returns the address the image can be loaded from.
router.post(
  "/",
  requireAuth,
  express.raw({ type: allowedTypes, limit: "1mb" }),
  async (req, res) => {
    const userId = res.locals.userId as number;

    // express.raw only fills req.body when the type was allowed.
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ error: "Upload a JPEG, PNG or WebP image" });
      return;
    }

    const upload = await prisma.upload.create({
      data: {
        userId,
        contentType: req.headers["content-type"] as string,
        data: new Uint8Array(req.body),
      },
    });

    res.status(201).json({ url: `/api/photos/${upload.id}` });
  },
);

// GET /api/photos/:id -> sends the image back so <img> tags can show it.
router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid photo id" });
    return;
  }

  const upload = await prisma.upload.findUnique({
    where: { id },
    select: { contentType: true, data: true },
  });
  if (!upload) {
    res.status(404).json({ error: "Photo not found" });
    return;
  }

  res.set("Content-Type", upload.contentType);
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Cache-Control", "public, max-age=86400");
  res.send(Buffer.from(upload.data));
});

// A file over 1 MB makes express.raw throw. Turn that into a clear JSON message.
router.use((err: any, _req: Request, res: Response, next: NextFunction) => {
  if (err?.type === "entity.too.large") {
    res.status(413).json({ error: "That image is over 1 MB" });
    return;
  }
  next(err);
});

export default router;
