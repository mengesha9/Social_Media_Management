-- since we are dealing with live data, here we transfer it
-- to our new schema. This is bascially just user stuff I think

-- thankfully, we only have to transfer users table, so this should be easy

-- first, ima create a temp table with the same shape as the new table

-- and to make sure this works, we are going to insert some rows

-- temporarily remove constraint for auth stuff for testing:
ALTER TABLE "users" DROP CONSTRAINT "users_id_users_id_fk";

CREATE TABLE "public"."TEMP_users" (
    "id" uuid PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"plan" "user_plans" DEFAULT 'free' NOT NULL,
	"timezone" text DEFAULT 'America/New_York' NOT NULL,
	"agent_limit" integer DEFAULT 1 NOT NULL
);

-- now insert all rows from the old users table

INSERT INTO "public"."TEMP_users" (
    "id",
    "full_name",
    "email",
    "created_at",
    "email_verified",
    "plan",
    "timezone",
    "agent_limit"
)
SELECT
    id,
    full_name,
    email,
    created_at::timestamp, -- Cast from 'timestamp with time zone' to 'timestamp'
    email_verified,
    plan,
    timezone,
    agent_limit
FROM "public"."users";

-- Now we do the swap inside of a transaction
BEGIN;

DROP TABLE "public"."users";
ALTER TABLE "public"."TEMP_users" RENAME TO users;

ALTER TABLE "users" ADD CONSTRAINT "users_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;

COMMIT;