import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function hashBearerToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateRawBearerToken(prefix = "tg_live"): string {
  const random = crypto.randomBytes(32).toString("base64url");
  return `${prefix}_${random}`;
}

export function signSessionJwt(userId: string): string {
  return jwt.sign({ sub: userId }, env.jwtSecret, {
    expiresIn: "7d",
    issuer: "twiggy-genie",
  });
}

export function verifySessionJwt(token: string): { userId: string } | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret, {
      issuer: "twiggy-genie",
    }) as jwt.JwtPayload;
    if (!decoded.sub || typeof decoded.sub !== "string") return null;
    return { userId: decoded.sub };
  } catch {
    return null;
  }
}
