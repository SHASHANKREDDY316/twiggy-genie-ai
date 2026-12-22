import type { NextFunction, Request, Response } from "express";
import type { DietType } from "@twiggy/shared";
import { prisma } from "../db/prisma.js";
import { hashBearerToken, verifySessionJwt } from "./tokens.js";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  isEvalUser: boolean;
  bearerToken?: string;
  profile: {
    diet: DietType;
    allergens: string[];
    city: string;
    address: string;
    latitude: number;
    longitude: number;
    defaultBudget: number;
    preferences: Record<string, unknown>;
  };
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthenticatedUser;
  }
}

export const SESSION_COOKIE_NAME = "tg_session";

export async function loadAuthenticatedUserById(
  userId: string,
): Promise<AuthenticatedUser | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isEvalUser: user.isEvalUser,
    profile: {
      diet: (user.profile?.diet ?? "veg") as DietType,
      allergens: user.profile?.allergens ?? [],
      city: user.profile?.city ?? "Bengaluru",
      address: user.profile?.address ?? "Indiranagar, Bengaluru",
      latitude: user.profile?.latitude ?? 12.9784,
      longitude: user.profile?.longitude ?? 77.6408,
      defaultBudget: user.profile?.defaultBudget ?? 50_000,
      preferences: (user.profile?.preferences as Record<string, unknown>) ?? {},
    },
  };
}

export async function resolveBearerTokenUser(
  authHeader: string | undefined,
): Promise<AuthenticatedUser | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const rawToken = authHeader.slice("Bearer ".length).trim();
  if (!rawToken) return null;

  const tokenHash = hashBearerToken(rawToken);
  const record = await prisma.apiToken.findUnique({
    where: { tokenHash },
    include: { user: { include: { profile: true } } },
  });

  if (!record) return null;
  if (record.expiresAt && record.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  // Fire-and-forget update of lastUsedAt
  prisma.apiToken
    .update({
      where: { id: record.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});

  const user = record.user;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isEvalUser: user.isEvalUser,
    bearerToken: rawToken,
    profile: {
      diet: (user.profile?.diet ?? "veg") as DietType,
      allergens: user.profile?.allergens ?? [],
      city: user.profile?.city ?? "Bengaluru",
      address: user.profile?.address ?? "Indiranagar, Bengaluru",
      latitude: user.profile?.latitude ?? 12.9784,
      longitude: user.profile?.longitude ?? 77.6408,
      defaultBudget: user.profile?.defaultBudget ?? 50_000,
      preferences: (user.profile?.preferences as Record<string, unknown>) ?? {},
    },
  };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const streamQueryToken =
      req.path.endsWith("/stream") && typeof req.query.token === "string"
        ? `Bearer ${req.query.token}`
        : undefined;
    const bearerHeader = authHeader?.startsWith("Bearer ")
      ? authHeader
      : streamQueryToken;

    if (bearerHeader) {
      const user = await resolveBearerTokenUser(bearerHeader);
      if (!user) {
        res.status(401).json({
          error: "UNAUTHORIZED",
          message: "Invalid or expired bearer token.",
        });
        return;
      }
      req.user = user;
      next();
      return;
    }

    const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as
      | string
      | undefined;
    if (cookieToken) {
      const verified = verifySessionJwt(cookieToken);
      if (verified) {
        const user = await loadAuthenticatedUserById(verified.userId);
        if (user) {
          req.user = user;
          next();
          return;
        }
      }
    }

    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Authentication required.",
    });
  } catch (err) {
    next(err);
  }
}
