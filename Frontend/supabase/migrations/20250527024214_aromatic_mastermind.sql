ALTER TABLE "characters" ADD COLUMN "name" text NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "username" text NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "websites" text NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "error" text;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "finished_at" timestamp;