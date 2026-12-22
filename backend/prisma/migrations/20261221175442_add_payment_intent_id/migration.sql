-- Add Stripe PaymentIntent id for card orders (null for Cash on Delivery)
ALTER TABLE "orders" ADD COLUMN "payment_intent_id" TEXT;
CREATE UNIQUE INDEX "orders_payment_intent_id_key" ON "orders"("payment_intent_id");
