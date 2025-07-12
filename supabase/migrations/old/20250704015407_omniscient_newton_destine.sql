ALTER TABLE "inbound_contact" RENAME COLUMN "first_name" TO "name";--> statement-breakpoint
ALTER TABLE "inbound_contact" RENAME COLUMN "note" TO "message";--> statement-breakpoint
ALTER TABLE "inbound_contact" DROP COLUMN "location";--> statement-breakpoint
ALTER TABLE "inbound_contact" DROP COLUMN "last_name";--> statement-breakpoint
ALTER TABLE "inbound_contact" DROP COLUMN "company_name";--> statement-breakpoint
ALTER TABLE "inbound_contact" DROP COLUMN "job_title";--> statement-breakpoint
DROP TYPE "public"."inbound_location";