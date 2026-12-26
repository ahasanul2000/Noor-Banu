-- Australian addresses need a state and a postcode. Orders and customers from before stay without them.
ALTER TABLE "orders" ADD COLUMN "state" TEXT,
                     ADD COLUMN "postcode" TEXT;

ALTER TABLE "users" ADD COLUMN "state" TEXT,
                    ADD COLUMN "postcode" TEXT;

-- Messages sent with the form on the contact page
CREATE TABLE "contact_messages" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "topic" TEXT,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "contact_messages_is_read_idx" ON "contact_messages"("is_read");
