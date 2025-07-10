CREATE TABLE "user_proxy" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"location_region" text NOT NULL,
	"location_country" text NOT NULL,
	"proxy_pool" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_proxy" ADD CONSTRAINT "user_proxy_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;