import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../auth/middleware.js";
import { runGenieTurn } from "../agent/genieAgent.js";
import { prisma } from "../db/prisma.js";

export const agentRouter = Router();
agentRouter.use(requireAuth);

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  sessionId: z.string().trim().min(1).optional(),
});

agentRouter.post("/agent/chat", async (req, res, next) => {
  try {
    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Message is required.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const result = await runGenieTurn({
      userId: req.user!.id,
      userBearerToken: req.user!.bearerToken,
      sessionId: parsed.data.sessionId,
      message: parsed.data.message,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

agentRouter.post("/agent/chat/stream", async (req, res, next) => {
  try {
    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Message is required.",
        details: parsed.error.flatten(),
      });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const writeEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const result = await runGenieTurn({
        userId: req.user!.id,
        userBearerToken: req.user!.bearerToken,
        sessionId: parsed.data.sessionId,
        message: parsed.data.message,
        callbacks: {
          onSession: (sessionId) => writeEvent("session", { sessionId }),
          onToolStart: (info) => writeEvent("tool_start", info),
          onToolResult: (trace) => writeEvent("tool_result", trace),
          onTextDelta: (delta) => writeEvent("text_delta", { delta }),
        },
      });
      writeEvent("done", result);
      res.end();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Agent execution failed.";
      writeEvent("error", { message });
      res.end();
    }
  } catch (err) {
    next(err);
  }
});

agentRouter.get("/agent/sessions/:id", async (req, res, next) => {
  try {
    const session = await prisma.conversationSession.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!session) {
      res.status(404).json({ error: "SESSION_NOT_FOUND", message: "Session not found." });
      return;
    }
    res.json({ session });
  } catch (err) {
    next(err);
  }
});
