import fs from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const dataDir = path.resolve(process.cwd(), ".pgdata");
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  port: 5432,
  user: "postgres",
  password: "postgres",
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: (msg) => console.log(`[pg] ${msg}`),
  onError: (err) => console.error(`[pg:err]`, err),
});

async function main() {
  const initialized = fs.existsSync(path.join(dataDir, "PG_VERSION"));
  if (!initialized) {
    console.log("Initializing local PostgreSQL cluster in .pgdata/...");
    await pg.initialise();
  }

  await pg.start();
  console.log("Local PostgreSQL started on 127.0.0.1:5432");

  try {
    await pg.createDatabase("twiggy_genie");
    console.log("Created database: twiggy_genie");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.toLowerCase().includes("already exists")) {
      console.warn("createDatabase notice:", msg);
    }
  }

  console.log("POSTGRES_READY=true");

  const shutdown = async () => {
    console.log("Stopping local PostgreSQL...");
    await pg.stop().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  // Keep daemon alive
  setInterval(() => {}, 60_000);
}

main().catch((err) => {
  console.error("Failed to start local PostgreSQL:", err);
  process.exit(1);
});
