-- Enable Row Level Security on all public tables so Supabase Data API (anon/authenticated)
-- cannot read or mutate server-managed tables directly. Prisma connects as postgres/service owner.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApiToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Restaurant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Dish" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Cart" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CartItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderConfirmation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderStatusEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConversationSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConversationMessage" ENABLE ROW LEVEL SECURITY;

-- Add explicit index on Cart.restaurantId, Order.restaurantId, OrderItem.dishId, OrderHistory.restaurantId, OrderHistory.dishId for FK join performance
CREATE INDEX IF NOT EXISTS "Cart_restaurantId_idx" ON "Cart"("restaurantId");
CREATE INDEX IF NOT EXISTS "Order_restaurantId_idx" ON "Order"("restaurantId");
CREATE INDEX IF NOT EXISTS "OrderItem_dishId_idx" ON "OrderItem"("dishId");
CREATE INDEX IF NOT EXISTS "OrderHistory_restaurantId_idx" ON "OrderHistory"("restaurantId");
CREATE INDEX IF NOT EXISTS "OrderHistory_dishId_idx" ON "OrderHistory"("dishId");
CREATE INDEX IF NOT EXISTS "CartItem_dishId_idx" ON "CartItem"("dishId");
CREATE INDEX IF NOT EXISTS "OrderConfirmation_cartId_idx" ON "OrderConfirmation"("cartId");
