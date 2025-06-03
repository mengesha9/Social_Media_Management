CREATE TABLE "blog_redirects" (
	"old_slug" text PRIMARY KEY NOT NULL,
	"new_slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blogs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"content" text NOT NULL,
	"excerpt" text,
	"meta_title" text,
	"meta_description" text,
	"keywords" text,
	"featured_image" text,
	"featured_image_alt" text,
	"author_id" uuid,
	"published_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	"is_published" boolean DEFAULT false,
	"category" text,
	"tags" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blogs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "blogs" ADD CONSTRAINT "blogs_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_blogs_published" ON "blogs" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "idx_blogs_slug" ON "blogs" USING btree ("slug");