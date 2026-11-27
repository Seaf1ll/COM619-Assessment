import type { Request } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "./prisma";

// Works out who is asking, if anyone. Guests get null. It never blocks a request.
export async function getViewerId(req: Request): Promise<number | null> {
  const header = req.headers.authorization ?? "";
  if (!header.startsWith("Bearer ")) return null;

  try {
    const payload = jwt.verify(
      header.slice("Bearer ".length),
      process.env.JWT_SECRET as string,
    ) as jwt.JwtPayload;

    if (typeof payload.userId !== "number") return null;

    if (payload.jti) {
      const revoked = await prisma.revokedToken.findUnique({
        where: { tokenId: payload.jti },
      });
      if (revoked) return null;
    }
    return payload.userId;
  } catch {
    return null;
  }
}
