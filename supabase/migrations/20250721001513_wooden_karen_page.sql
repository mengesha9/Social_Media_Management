ALTER TABLE "agents"."agents"
DROP CONSTRAINT "agents_credentials_id_credentials_id_fk";

--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_credentials_id_credentials_id_fk" FOREIGN KEY ("credentials_id") REFERENCES "agents"."credentials" ("id") ON DELETE set null ON UPDATE no action;