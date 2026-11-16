import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";

export interface AuthedRequest extends Request {
  userId?: number;
}

export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = (req.headers.authorization ?? "").replace("Bearer ", "");
  if (!token) {
    res.status(401).json({ error: "Please sign in" });
    return;
  }

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET as string,
    ) as jwt.JwtPayload;

    if (payload.jti) {
      const revoked = await prisma.revokedToken.findUnique({
        where: { tokenId: payload.jti },
      });
      if (revoked) {
        res.status(401).json({ error: "Session ended, please sign in again" });
        return;
      }
    }

    req.userId = payload.userId as number;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
