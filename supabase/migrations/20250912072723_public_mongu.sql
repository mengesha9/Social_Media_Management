ALTER TABLE "linkedin_author_dump" ADD COLUMN "embedding" vector(1024);--> statement-breakpoint
ALTER TABLE "linkedin_post_dump" ADD COLUMN "embedding" vector(1024);--> statement-breakpoint
ALTER TABLE "linkedin_post_dump" ADD COLUMN "post_id" text NOT NULL;