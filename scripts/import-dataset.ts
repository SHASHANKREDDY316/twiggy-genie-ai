import "dotenv/config";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { importDatasetToDatabase } from "../apps/server/src/db/importer.js";

async function main() {
  const datasetDir = path.resolve(process.env.DATASET_DIR || "./datasets");
  const prisma = new PrismaClient();
  try {
    console.log(`Importing dataset from: ${datasetDir}`);
    const report = await importDatasetToDatabase(prisma, datasetDir);
    console.log("Dataset import complete:");
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Dataset import failed:", err.message);
  process.exit(1);
});
