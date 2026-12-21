import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load both workspace-local .env and monorepo-root .env regardless of cwd
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export const env = {
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || "0.0.0.0",
  nodeEnv: process.env.NODE_ENV || "development",
  jwtSecret:
    process.env.JWT_SECRET ||
    "dev-only-twiggy-genie-jwt-secret-change-in-production-32chars",
  cookieSecret:
    process.env.COOKIE_SECRET ||
    "dev-only-twiggy-genie-cookie-secret-change-in-production",
  evalTokenTtlHours: Number(process.env.EVAL_TOKEN_TTL_HOURS || 24),
  orderConfirmationTtlSeconds: Number(
    process.env.ORDER_CONFIRMATION_TTL_SECONDS || 300,
  ),
  highValueThresholdPaise: Number(
    process.env.HIGH_VALUE_THRESHOLD_PAISE || 200_000,
  ),
  orderStepIntervalMs: Number(process.env.ORDER_STEP_INTERVAL_MS || 15_000),
  geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-4-hydrogen",
  frontendOrigin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  datasetDir: process.env.DATASET_DIR || "./datasets",
};
