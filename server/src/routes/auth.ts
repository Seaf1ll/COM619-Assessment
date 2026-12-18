import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";
import { verifyGoogleToken } from "../lib/google";
import { randomUUID } from "crypto";

const router = Router();

function makeToken(userId: number) {
  return jwt.sign({ userId }, process.env.JWT_SECRET as string, {
    expiresIn: "1h",
    jwtid: randomUUID(),
  });
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { fullName, email, password } = req.body;

  if (!fullName || !email || !password) {
    res.status(400).json({ error: "All fields are required" });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const cleanEmail = String(email).toLowerCase().trim();
  const existing = await prisma.user.findUnique({
    where: { email: cleanEmail },
  });
  if (existing) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await prisma.user.create({
      data: {
        email: cleanEmail,
        passwordHash,
        displayName: String(fullName).trim().slice(0, 50),
      },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      res.status(409).json({ error: "Email already in use" });
      return;
    }
    throw error;
  }

  res.status(201).json({
    token: makeToken(user.id),
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      theme: user.theme,
      units: user.units,
    },
  });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { email: String(email).toLowerCase().trim() },
  });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!user || !ok) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  res.json({
    token: makeToken(user.id),
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      theme: user.theme,
      units: user.units,
    },
  });
});

// POST /api/auth/google
// The browser sends the token Google gave it. We check it with Google, then find or create the user.
router.post("/google", async (req, res) => {
  const { credential } = req.body;
  if (!credential || typeof credential !== "string") {
    res.status(400).json({ error: "Google token is required" });
    return;
  }

  const google = await verifyGoogleToken(credential);
  if (!google) {
    res.status(401).json({ error: "Could not sign in with Google" });
    return;
  }

  let user = await prisma.user.findUnique({ where: { email: google.email } });
  if (!user) {
    // Google users never use a password, so we store a random one nobody knows.
    const passwordHash = await bcrypt.hash(randomUUID(), 10);
    try {
      user = await prisma.user.create({
        data: {
          email: google.email,
          passwordHash,
          displayName: String(google.name).trim().slice(0, 50),
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      user = await prisma.user.findUnique({ where: { email: google.email } });
    }
  }
  if (!user) {
    res.status(401).json({ error: "Could not sign in with Google" });
    return;
  }

  res.json({
    token: makeToken(user.id),
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      theme: user.theme,
      units: user.units,
    },
  });
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  const token = (req.headers.authorization ?? "").replace("Bearer ", "");
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as jwt.JwtPayload;
    if (payload.jti && payload.exp) {
      await prisma.revokedToken.create({
        data: { tokenId: payload.jti, expiresAt: new Date(payload.exp * 1000) },
      });
    }
  } catch {
    // token already invalid, nothing to do
  }
  res.status(204).end();
});

// GET /api/auth/me
router.get("/me", requireAuth, async (_req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: res.locals.userId },
    select: { id: true, email: true, displayName: true, avatarUrl: true },
  });
  res.json(user);
});

export default router;
