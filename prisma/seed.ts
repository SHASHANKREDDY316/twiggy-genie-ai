import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { importDatasetToDatabase } from "../apps/server/src/db/importer.js";

const prisma = new PrismaClient();

async function main() {
  const datasetDir = path.resolve(process.env.DATASET_DIR || "./datasets");
  const hasOfficialFiles =
    fs.existsSync(datasetDir) &&
    fs
      .readdirSync(datasetDir, { withFileTypes: true })
      .some((e) => e.isFile() && /\.(json|csv)$/i.test(e.name));

  if (hasOfficialFiles) {
    console.log(`Importing dataset files from ${datasetDir}...`);
    const report = await importDatasetToDatabase(prisma, datasetDir);
    console.log(
      `Imported ${report.restaurantsImported} restaurants and ${report.dishesImported} dishes.`,
    );
  } else if (process.argv.includes("--fixtures")) {
    const fixtureDir = path.resolve("./datasets/fixtures");
    console.log(`--fixtures flag set; importing test fixtures from ${fixtureDir}...`);
    const report = await importDatasetToDatabase(prisma, fixtureDir);
    console.log(
      `Imported ${report.restaurantsImported} fixture restaurants and ${report.dishesImported} fixture dishes.`,
    );
  } else {
    console.warn(
      `No official dataset files found in ${datasetDir}. Skipping catalogue seed (pass --fixtures for synthetic test fixtures only).`,
    );
  }

  // Create disposable demo user account
  const demoEmail = "demo@twiggygenie.dev";
  const passwordHash = await bcrypt.hash("DemoPass123!", 10);
  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      name: "Aarav Demo",
      email: demoEmail,
      passwordHash,
      profile: {
        create: {
          diet: "veg",
          allergens: ["peanuts"],
          city: "Bengaluru",
          address: "100 Feet Road, Indiranagar, Bengaluru",
          latitude: 12.9784,
          longitude: 77.6408,
          defaultBudget: 50_000, // ₹500
          preferences: { spicePreference: "spicy" },
        },
      },
    },
  });

  console.log(`Demo user ready: ${user.email} (${user.id})`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
