CREATE TABLE "linkedin_author_dump" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"title" text NOT NULL,
	"experience" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"education" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linkedin_post_dump" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"posted_at" timestamp NOT NULL,
	"content" text NOT NULL,
	"author_id" uuid NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "linkedin_post_dump" ADD CONSTRAINT "linkedin_post_dump_author_id_linkedin_author_dump_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."linkedin_author_dump"("id") ON DELETE no action ON UPDATE no action;