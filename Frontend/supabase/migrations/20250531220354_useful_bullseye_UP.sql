CREATE TYPE "public"."newsletter_source" AS ENUM('footer', 'landing-page', 'contact-page', 'manual');
CREATE TYPE "public"."newsletter_status" AS ENUM('subscribed', 'unsubscribed', 'bounced', 'pending');
CREATE TABLE "newsletter" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"status" "newsletter_status" DEFAULT 'subscribed' NOT NULL,
	"source" "newsletter_source" DEFAULT 'footer' NOT NULL,
	"subscribed_at" timestamp DEFAULT now() NOT NULL,
	"unsubscribed_at" timestamp,
	"last_email_sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "newsletter_email_unique" UNIQUE("email")
);