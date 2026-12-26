-- The shop now sells in Australia. This corrects texts that came with the store and switches off its
-- sample reviews. Every change looks for the exact old text, so whatever the shop has written itself
-- stays as it is, and a new database is not touched. Nothing is deleted: a review can be switched on
-- again under Testimonials in the admin panel.

UPDATE "features"
SET "title" = 'Delivery Across Australia',
    "description" = 'To your door in 2–5 business days in metro areas, 5–10 in regional areas.',
    "updated_at" = now()
WHERE "title" = 'Cash on Delivery' AND "description" = 'Pay when your order arrives, anywhere in Bangladesh.';

-- The number of days is in the return_days setting (below) and on the delivery & returns page.
UPDATE "features"
SET "description" = 'Wrong size? We''ll help you exchange it.',
    "updated_at" = now()
WHERE "title" = 'Easy Exchange' AND "description" = 'Hassle-free size exchange within 7 days.';

UPDATE "testimonials"
SET "is_active" = false,
    "updated_at" = now()
WHERE "is_active" AND "content" IN (
    'The Jamdani I ordered was even more beautiful in person. Delivery was quick and I paid cash at my door.',
    'Perfect fit on my three piece thanks to the size guide. Will definitely order again!',
    'My bridal lehenga was a dream. The team helped me pick the right size over WhatsApp.',
    'Wore the Crimson Bridal Lehenga for my wedding — everyone asked where it was from. The embroidery is even better in person.',
    'Ordered two three pieces for Eid. Delivery took two days and the fabric is so soft. Already planning my next order!',
    'The Jamdani is truly handwoven, you can feel it. Cash on delivery made it easy to trust a new shop.'
);

-- Placeholder contact details that reach nobody. The storefront shows only the ones that are filled in.
UPDATE "site_settings"
SET "value" = '',
    "updated_at" = now()
WHERE ("key", "value") IN (
    ('contact_phone', '+880 1234 567890'),
    ('whatsapp_number', '+880123456789'),
    ('contact_email', 'concierge@noorbanu.com')
);

UPDATE "blogs"
SET "content" = replace(
        "content",
        '<p>Book a fitting at our Gulshan studio or message us on WhatsApp for a video consultation.</p>',
        '<p>Not sure about the size or the style? <a href="/contact">Send us a message</a> and we will help you choose.</p>'
    ),
    "updated_at" = now()
WHERE "content" LIKE '%<p>Book a fitting at our Gulshan studio or message us on WhatsApp for a video consultation.</p>%';

-- How many days customers have to send something back. Change it under Site settings.
INSERT INTO "site_settings" ("key", "value", "type")
SELECT 'return_days', '14', 'number'
WHERE EXISTS (SELECT 1 FROM "site_settings")
ON CONFLICT ("key") DO NOTHING;
