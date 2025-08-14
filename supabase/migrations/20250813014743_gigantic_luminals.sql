CREATE TABLE "community_engagements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"engaging_agent_id" uuid NOT NULL,
	"engagement_type" text DEFAULT 'like' NOT NULL,
	"scheduled" boolean DEFAULT false NOT NULL,
	"scheduled_for" timestamp,
	"completed" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp,
	"error" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "community_engagements_unique" UNIQUE("post_id","engaging_agent_id","engagement_type")
);
--> statement-breakpoint
CREATE TABLE "community_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"platform_post_id" text NOT NULL,
	"post_content" text,
	"post_created_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "community_posts_unique" UNIQUE("platform","platform_post_id")
);
--> statement-breakpoint
ALTER TABLE "community_engagements" ADD CONSTRAINT "community_engagements_post_id_community_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_engagements" ADD CONSTRAINT "community_engagements_engaging_agent_id_agents_id_fk" FOREIGN KEY ("engaging_agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "community_engagements_post_id_idx" ON "community_engagements" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "community_engagements_agent_id_idx" ON "community_engagements" USING btree ("engaging_agent_id");--> statement-breakpoint
CREATE INDEX "community_engagements_scheduled_idx" ON "community_engagements" USING btree ("scheduled","scheduled_for");--> statement-breakpoint
CREATE INDEX "community_engagements_completed_idx" ON "community_engagements" USING btree ("completed");--> statement-breakpoint
CREATE INDEX "community_posts_agent_id_idx" ON "community_posts" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "community_posts_user_id_idx" ON "community_posts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "community_posts_platform_idx" ON "community_posts" USING btree ("platform");--> statement-breakpoint
CREATE INDEX "community_posts_created_at_idx" ON "community_posts" USING btree ("created_at");