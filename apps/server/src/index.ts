import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { startOrderSimulationTicker } from "./simulation/orderLifecycle.js";

const app = createApp();
const stopTicker = startOrderSimulationTicker();

const server = app.listen(env.port, env.host, () => {
  console.log(
    `Twiggy Genie server listening on http://${env.host}:${env.port} (MCP at /mcp)`,
  );
});

function shutdown() {
  stopTicker();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
