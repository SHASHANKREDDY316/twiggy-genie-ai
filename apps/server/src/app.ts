import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { prisma } from "./db/prisma.js";
import { AppError } from "./utils/errors.js";
import { authRouter } from "./api/authRoutes.js";
import { evalRouter } from "./api/evalRoutes.js";
import { commerceRouter } from "./api/commerceRoutes.js";
import { agentRouter } from "./api/agentRoutes.js";
import { mcpExpressAuth, mcpNodeHandler } from "./mcp/mcpServer.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );

  const allowedOrigins = env.frontendOrigin
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      const forwardedHost = req.headers["x-forwarded-host"];
      const hostHeader =
        (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) ||
        req.headers.host;
      const protoHeader = req.headers["x-forwarded-proto"];
      const proto =
        (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader) || "https";

      const vercelHosts = [
        process.env.VERCEL_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
      ].filter((v): v is string => Boolean(v));

      const sameOrigin =
        Boolean(
          hostHeader &&
            (origin === `${proto}://${hostHeader}` ||
              origin === `https://${hostHeader}` ||
              origin === `http://${hostHeader}`),
        ) || vercelHosts.some((h) => origin === `https://${h}`);

      if (
        sameOrigin ||
        allowedOrigins.includes(origin) ||
        allowedOrigins.includes("*") ||
        env.nodeEnv === "test"
      ) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }),
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser(env.cookieSecret));

  app.get("/health", async (_req, res) => {
    let dbOk = false;
    let restaurantCount = 0;
    let dishCount = 0;
    let dbError: string | undefined;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbOk = true;
      restaurantCount = await prisma.restaurant.count();
      dishCount = await prisma.dish.count();
    } catch (err) {
      dbOk = false;
      console.error("[health] Database check failed:", err);
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : undefined;
      const rawMsg = err instanceof Error ? err.message : String(err);
      const sanitizedMsg = rawMsg
        .replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_DB_URL]")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200);
      dbError = code ? `${code}: ${sanitizedMsg}` : sanitizedMsg;
    }

    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? "ok" : "degraded",
      service: "twiggy-genie-server",
      database: dbOk ? "connected" : "disconnected",
      ...(dbError ? { dbError } : {}),
      catalogue: {
        restaurants: restaurantCount,
        dishes: dishCount,
      },
      mcpEndpoint: "/mcp",
      timestamp: new Date().toISOString(),
    });
  });

  // Public evaluation token endpoint (M1)
  app.use("/api", evalRouter);

  // Auth & profile routes (M1)
  app.use("/api", authRouter);

  // Commerce API routes (M2)
  app.use("/api", commerceRouter);

  // Genie AI agent routes (M4)
  app.use("/api", agentRouter);

  // Authenticated Streamable HTTP MCP Server endpoint (M3)
  app.all("/mcp", mcpExpressAuth, (req, res) => {
    void mcpNodeHandler(req, res, req.body);
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
        details: err.details,
      });
      return;
    }
    console.error("[server] Unhandled error:", err);
    const message =
      env.nodeEnv === "production"
        ? "Internal server error."
        : err instanceof Error
          ? err.message
          : "Internal server error.";
    res.status(500).json({
      error: "INTERNAL_ERROR",
      message,
    });
  });

  return app;
}
