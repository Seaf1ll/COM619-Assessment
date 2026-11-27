import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";

// Runs before protected routes: only lets the request through with a valid,
// unexpired, not-logged-out token. Puts the user's id in res.locals.userId.
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization ?? "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Please sign in" });
    return;
  }
  const token = header.slice("Bearer ".length);

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(
      token,
      process.env.JWT_SECRET as string,
    ) as jwt.JwtPayload;
  } catch {
    res.status(401).json({ error: "Your session has expired. Please sign in again" });
    return;
  }

  if (typeof payload.userId !== "number") {
    res.status(401).json({ error: "Please sign in" });
    return;
  }

  if (payload.jti) {
    const revoked = await prisma.revokedToken.findUnique({
      where: { tokenId: payload.jti },
    });
    if (revoked) {
      res.status(401).json({ error: "You have signed out. Please sign in again" });
      return;
    }
  }

  res.locals.userId = payload.userId;
  next();
}