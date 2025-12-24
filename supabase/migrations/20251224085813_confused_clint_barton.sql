CREATE TABLE "agency_team_member_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role" "agency_user_roles_enum" NOT NULL,
	"token" text NOT NULL,
	"status" "agency_invite_status" DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_by" uuid NOT NULL,
	"accepted_at" timestamp,
	"accepted_by" uuid,
	"bucket_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agency_team_member_invites_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "agency_team_member_invites" ADD CONSTRAINT "agency_team_member_invites_agency_id_agency_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agency"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_team_member_invites" ADD CONSTRAINT "agency_team_member_invites_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_team_member_invites" ADD CONSTRAINT "agency_team_member_invites_accepted_by_users_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agency_team_member_invites_token_idx" ON "agency_team_member_invites" USING btree ("token");