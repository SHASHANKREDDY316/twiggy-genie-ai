import type { OrderStatus } from "@prisma/client";
import {
  ACTIVE_ORDER_PROGRESSION,
  CANCELLABLE_ORDER_STATUSES,
  VALID_ORDER_TRANSITIONS,
} from "@twiggy/shared";
import { prisma } from "../db/prisma.js";
import { env } from "../config/env.js";
import { orderEventBus } from "../events/eventBus.js";
import { AppError } from "../utils/errors.js";

export function isValidOrderTransition(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return (VALID_ORDER_TRANSITIONS[from] as readonly string[]).includes(to);
}

export function isOrderCancellable(status: OrderStatus): boolean {
  return (CANCELLABLE_ORDER_STATUSES as readonly string[]).includes(status);
}

/**
 * Durable order-status progression based on persisted `placedAt` timestamp.
 * Advances any missed intermediate states inside a transaction so state never depends
 * on an open browser connection or ephemeral in-memory timers.
 */
export async function syncOrderProgress(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      statusEvents: { orderBy: { occurredAt: "asc" } },
      items: { include: { dish: true } },
      restaurant: true,
    },
  });
  if (!order) return null;

  if (order.status === "CANCELLED" || order.status === "DELIVERED") {
    return order;
  }

  const intervalMs = Math.max(20, env.orderStepIntervalMs);
  const elapsedMs = Math.max(0, Date.now() - order.placedAt.getTime());
  const targetStepIndex = Math.min(
    ACTIVE_ORDER_PROGRESSION.length - 1,
    Math.floor(elapsedMs / intervalMs),
  );
  const currentStepIndex = ACTIVE_ORDER_PROGRESSION.indexOf(order.status);

  if (targetStepIndex <= currentStepIndex) {
    return order;
  }

  const emittedEvents: Array<{
    orderId: string;
    userId: string;
    status: string;
    previousStatus: string | null;
    occurredAt: string;
  }> = [];

  const updated = await prisma.$transaction(async (tx) => {
    const fresh = await tx.order.findUnique({
      where: { id: orderId },
    });
    if (
      !fresh ||
      fresh.status === "CANCELLED" ||
      fresh.status === "DELIVERED"
    ) {
      return null;
    }

    let prevStatus: OrderStatus = fresh.status;
    const startIdx = ACTIVE_ORDER_PROGRESSION.indexOf(fresh.status);
    if (targetStepIndex <= startIdx) {
      return null;
    }

    for (let idx = startIdx + 1; idx <= targetStepIndex; idx++) {
      const nextStatus = ACTIVE_ORDER_PROGRESSION[idx] as OrderStatus;
      if (!isValidOrderTransition(prevStatus, nextStatus)) {
        throw new AppError(
          409,
          "INVALID_ORDER_TRANSITION",
          `Invalid order transition from ${prevStatus} to ${nextStatus}`,
        );
      }
      const occurredAt = new Date(order.placedAt.getTime() + idx * intervalMs);
      await tx.orderStatusEvent.create({
        data: {
          orderId,
          previousStatus: prevStatus,
          nextStatus,
          occurredAt,
        },
      });
      emittedEvents.push({
        orderId,
        userId: fresh.userId,
        status: nextStatus,
        previousStatus: prevStatus,
        occurredAt: occurredAt.toISOString(),
      });
      prevStatus = nextStatus;
    }

    return tx.order.update({
      where: { id: orderId },
      data: { status: prevStatus },
      include: {
        statusEvents: { orderBy: { occurredAt: "asc" } },
        items: { include: { dish: true } },
        restaurant: true,
      },
    });
  });

  for (const evt of emittedEvents) {
    orderEventBus.emitOrderUpdate(evt);
  }

  return updated ?? order;
}

/**
 * Periodic background ticker for active orders so live SSE subscribers receive updates
 * even without polling.
 */
export function startOrderSimulationTicker(): () => void {
  const tickMs = Math.max(250, Math.min(3000, env.orderStepIntervalMs / 2));
  const timer = setInterval(async () => {
    try {
      const activeOrders = await prisma.order.findMany({
        where: {
          status: { in: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] },
        },
        select: { id: true },
        take: 100,
      });
      for (const o of activeOrders) {
        await syncOrderProgress(o.id);
      }
    } catch {
      // Ignore transient ticker errors when DB is temporarily unavailable
    }
  }, tickMs);
  timer.unref();
  return () => clearInterval(timer);
}
