ALTER TABLE "user_proxy" ADD COLUMN "country" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_proxy" ADD COLUMN "state" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_proxy" ADD COLUMN "city" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_proxy" ADD COLUMN "asn" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_proxy" ADD COLUMN "zip" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_proxy" DROP COLUMN "location_region";--> statement-breakpoint
ALTER TABLE "user_proxy" DROP COLUMN "location_country";--> statement-breakpoint
ALTER TABLE "user_proxy" DROP COLUMN "proxy_pool";--> statement-breakpoint