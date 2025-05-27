ALTER TABLE "characters" ADD COLUMN "style" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "general_style";--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "chat_style";--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "post_style";