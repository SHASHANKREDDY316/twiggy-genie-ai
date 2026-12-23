import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { startOrderSimulationTicker } from "./simulation/orderLifecycle.js";

const app = createApp();
export default app;

if (!process.env.VERCEL) {
  const stopTicker = startOrderSimulationTicker();

  const server = app.listen(env.port, env.host, () => {
    console.log(
      `Twiggy Genie server listening on http://${env.host}:${env.port} (MCP at /mcp)`,
    );
  });

  const shutdown = () => {
    stopTicker();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
