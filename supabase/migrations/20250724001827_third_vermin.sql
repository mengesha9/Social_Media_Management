CREATE TYPE "public"."invitation_status" AS ENUM('pending', 'sent', 'failed');--> statement-breakpoint
CREATE TYPE "public"."invitation_type" AS ENUM('email', 'slack_id');--> statement-breakpoint
CREATE TABLE "slack_connect_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"email" text,
	"slack_user_id" text,
	"invitation_type" "invitation_type" NOT NULL,
	"status" "invitation_status" DEFAULT 'pending' NOT NULL,
	"error_message" text,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"sent_at" timestamp
);
