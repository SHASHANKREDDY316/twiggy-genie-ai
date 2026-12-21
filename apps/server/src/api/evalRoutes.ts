import crypto from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import {
  CITY_DEFAULT_COORDS,
  EvalTokenRequestSchema,
  rupeesToPaise,
} from "@twiggy/shared";
import { prisma } from "../db/prisma.js";
import { generateRawBearerToken, hashBearerToken } from "../auth/tokens.js";
import { env } from "../config/env.js";

export const evalRouter = Router();

const evalTokenLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "RATE_LIMIT_EXCEEDED",
    message: "Too many evaluation token requests. Please retry shortly.",
  },
});

/**
 * Required challenge evaluation endpoint:
 * POST /api/eval/token
 */
evalRouter.post("/eval/token", evalTokenLimiter, async (req, res, next) => {
  try {
    const parsed = EvalTokenRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid evaluation token request.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const { diet, allergens, city, budget } = parsed.data;
    const cityKey = city.trim().toLowerCase();
    const coords = CITY_DEFAULT_COORDS[cityKey] ?? {
      latitude: 12.9784,
      longitude: 77.6408,
      defaultAddress: `${city}, India`,
    };

    const uniqueSuffix = crypto.randomBytes(8).toString("hex");
    const evalEmail = `eval_${uniqueSuffix}@eval.twiggygenie.local`;
    const randomPass = crypto.randomBytes(24).toString("hex");
    const passwordHash = await bcrypt.hash(randomPass, 6);

    const rawToken = generateRawBearerToken("tg_eval");
    const tokenHash = hashBearerToken(rawToken);
    const expiresAt = new Date(
      Date.now() + env.evalTokenTtlHours * 60 * 60 * 1000,
    );

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: `Eval User ${uniqueSuffix.slice(0, 6)}`,
          email: evalEmail,
          passwordHash,
          isEvalUser: true,
          profile: {
            create: {
              diet,
              allergens: allergens.map((a) => a.toLowerCase()),
              city,
              address: coords.defaultAddress,
              latitude: coords.latitude,
              longitude: coords.longitude,
              defaultBudget: rupeesToPaise(budget),
              preferences: { evalIsolated: true },
            },
          },
        },
      });

      await tx.apiToken.create({
        data: {
          userId: user.id,
          tokenHash,
          label: "eval_token",
          expiresAt,
        },
      });
    });

    res.status(200).json({
      token: rawToken,
    });
  } catch (err) {
    next(err);
  }
});
