CREATE TYPE "public"."support_type" AS ENUM('Bug', 'Question', 'Complaint', 'Feature Request', 'Other');--> statement-breakpoint
ALTER TABLE "support" ADD COLUMN "support_type" "support_type";