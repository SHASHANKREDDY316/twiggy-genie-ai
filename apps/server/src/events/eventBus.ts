import { EventEmitter } from "node:events";

export interface OrderUpdateEvent {
  orderId: string;
  userId: string;
  status: string;
  previousStatus: string | null;
  occurredAt: string;
}

class OrderEventBus extends EventEmitter {
  emitOrderUpdate(event: OrderUpdateEvent): void {
    this.emit(`order:${event.orderId}`, event);
    this.emit(`user:${event.userId}`, event);
  }
}

export const orderEventBus = new OrderEventBus();
orderEventBus.setMaxListeners(200);
