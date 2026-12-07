ALTER TABLE "Lab" ADD COLUMN "order_index" integer DEFAULT 0 NOT NULL;
UPDATE "Lab"
SET "order_index" = ordered.position
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "lesson_id" ORDER BY "id") AS position
  FROM "Lab"
) AS ordered
WHERE "Lab"."id" = ordered."id";
