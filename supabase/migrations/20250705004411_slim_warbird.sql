CREATE TABLE "brigs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"result" text NOT NULL,
	"extroversion" integer,
	"introversion" integer,
	"sensing" integer,
	"intuition" integer,
	"thinking" integer,
	"feeling" integer,
	"judging" integer,
	"perceiving" integer,
	"responses" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "brigs" ADD CONSTRAINT "brigs_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;