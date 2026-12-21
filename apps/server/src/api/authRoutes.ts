import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  CITY_DEFAULT_COORDS,
  LoginRequestSchema,
  paiseToRupees,
  rupeesToPaise,
  SignupRequestSchema,
  UpdateProfileSchema,
} from "@twiggy/shared";
import { prisma } from "../db/prisma.js";
import {
  generateRawBearerToken,
  hashBearerToken,
  signSessionJwt,
} from "../auth/tokens.js";
import { requireAuth, SESSION_COOKIE_NAME } from "../auth/middleware.js";

export const authRouter = Router();

function setSessionCookie(
  req: import("express").Request,
  res: import("express").Response,
  token: string,
) {
  const isHttps =
    req.secure || req.headers["x-forwarded-proto"] === "https";
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

function getCityDefaults(city: string) {
  const key = city.trim().toLowerCase();
  return (
    CITY_DEFAULT_COORDS[key] ?? {
      latitude: 12.9784,
      longitude: 77.6408,
      defaultAddress: `${city}, India`,
    }
  );
}

authRouter.post("/auth/signup", async (req, res, next) => {
  try {
    const parsed = SignupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid signup payload.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const { name, email, password, diet, allergens, city, address, budgetRupees } =
      parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({
        error: "EMAIL_IN_USE",
        message: "An account with this email already exists.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const cityDefaults = getCityDefaults(city);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        profile: {
          create: {
            diet,
            allergens: allergens.map((a) => a.toLowerCase()),
            city,
            address: address ?? cityDefaults.defaultAddress,
            latitude: cityDefaults.latitude,
            longitude: cityDefaults.longitude,
            defaultBudget: rupeesToPaise(budgetRupees),
          },
        },
      },
      include: { profile: true },
    });

    const jwtToken = signSessionJwt(user.id);
    setSessionCookie(req, res, jwtToken);

    res.status(201).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profile: formatProfile(user.profile!),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/auth/login", async (req, res, next) => {
  try {
    const parsed = LoginRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid login payload.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      include: { profile: true },
    });

    if (!user) {
      res.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
      return;
    }

    const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!ok) {
      res.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
      return;
    }

    const jwtToken = signSessionJwt(user.id);
    setSessionCookie(req, res, jwtToken);

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profile: user.profile ? formatProfile(user.profile) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/auth/logout", (req, res) => {
  const isHttps =
    req.secure || req.headers["x-forwarded-proto"] === "https";
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    path: "/",
  });
  res.json({ ok: true });
});

authRouter.get("/auth/me", requireAuth, (req, res) => {
  const user = req.user!;
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      profile: {
        diet: user.profile.diet,
        allergens: user.profile.allergens,
        city: user.profile.city,
        address: user.profile.address,
        latitude: user.profile.latitude,
        longitude: user.profile.longitude,
        defaultBudgetPaise: user.profile.defaultBudget,
        defaultBudgetRupees: paiseToRupees(user.profile.defaultBudget),
        preferences: user.profile.preferences,
      },
    },
  });
});

authRouter.put("/profile", requireAuth, async (req, res, next) => {
  try {
    const parsed = UpdateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid profile update payload.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const userId = req.user!.id;
    const data = parsed.data;

    if (data.name) {
      await prisma.user.update({
        where: { id: userId },
        data: { name: data.name },
      });
    }

    const cityDefaults = data.city ? getCityDefaults(data.city) : null;
    const updatedProfile = await prisma.userProfile.update({
      where: { userId },
      data: {
        ...(data.diet !== undefined ? { diet: data.diet } : {}),
        ...(data.allergens !== undefined
          ? { allergens: data.allergens.map((a) => a.toLowerCase()) }
          : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.address !== undefined
          ? { address: data.address }
          : cityDefaults && data.address === undefined
            ? { address: cityDefaults.defaultAddress }
            : {}),
        ...(data.latitude !== undefined
          ? { latitude: data.latitude }
          : cityDefaults
            ? { latitude: cityDefaults.latitude }
            : {}),
        ...(data.longitude !== undefined
          ? { longitude: data.longitude }
          : cityDefaults
            ? { longitude: cityDefaults.longitude }
            : {}),
        ...(data.budgetRupees !== undefined
          ? { defaultBudget: rupeesToPaise(data.budgetRupees) }
          : {}),
        ...(data.preferences !== undefined
          ? { preferences: data.preferences as object }
          : {}),
      },
    });

    res.json({
      profile: formatProfile(updatedProfile),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/auth/mcp-token", requireAuth, async (req, res, next) => {
  try {
    const rawToken = generateRawBearerToken("tg_user");
    const tokenHash = hashBearerToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.apiToken.create({
      data: {
        userId: req.user!.id,
        tokenHash,
        label: "user_mcp_token",
        expiresAt,
      },
    });

    res.status(201).json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

function formatProfile(p: {
  diet: string;
  allergens: string[];
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  defaultBudget: number;
  preferences: unknown;
}) {
  return {
    diet: p.diet,
    allergens: p.allergens,
    city: p.city,
    address: p.address,
    latitude: p.latitude,
    longitude: p.longitude,
    defaultBudgetPaise: p.defaultBudget,
    defaultBudgetRupees: paiseToRupees(p.defaultBudget),
    preferences: (p.preferences as Record<string, unknown>) ?? {},
  };
}
