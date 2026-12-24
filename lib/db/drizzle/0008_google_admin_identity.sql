ALTER TABLE "platform_admins" ALTER COLUMN "password_hash" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "platform_admins" ADD COLUMN "google_sub" text;
--> statement-breakpoint
CREATE UNIQUE INDEX "platform_admins_google_sub_unique" ON "platform_admins" USING btree ("google_sub");
--> statement-breakpoint
UPDATE "platform_admins"
SET "is_active" = false,
    "password_hash" = NULL,
    "updated_at" = now()
WHERE "email" = 'admin@cleantrack.internal';
