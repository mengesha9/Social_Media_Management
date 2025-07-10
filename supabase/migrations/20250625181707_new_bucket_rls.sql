
-- drop all old rls policies for storage
DROP POLICY IF EXISTS "Authenticated users can upload files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update files" ON storage.objects;

	BEGIN;
	
	-- 1) If the old bucket exists, drop it
	DO $$
	BEGIN
	  IF EXISTS (
	    SELECT 1
	      FROM storage.buckets
	     WHERE id = 'onboarding-context'
	  ) THEN
	  DELETE FROM storage.objects 
	WHERE bucket_id = 'onboarding-context';

	DELETE FROM storage.buckets 
	WHERE id = 'onboarding-context';
	  END IF;
	END;
	$$;
	
	-- 2) Create the new bucket
	DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM storage.buckets
     WHERE id = 'onboarding-research-files'
  ) THEN
    INSERT INTO storage.buckets
      (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      (
        'onboarding-research-files',
        'Onboarding Research Files',
        false,
        262144000,
        ARRAY[
          'application/pdf',
          'text/plain',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ]::text[]
      );
  END IF;
END;
$$;
	
	

-- INSERT (upload) policy

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can upload to own folder" ON storage.objects;

-- ! this is the actual policy
	CREATE POLICY "Users can upload to own folder"
	  ON storage.objects
	  FOR INSERT TO authenticated
	  WITH CHECK (
	    bucket_id = 'onboarding-research-files' AND
	    (storage.foldername(name))[1] = (select auth.uid()::text) AND
    	lower(storage.extension(name)) IN ('pdf', 'docx', 'txt')
	    -- app is controlling file size !!! PRAY IT WORKS !!!
	  );

-- SELECT (download/list) policy

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can view their own files" ON storage.objects;

-- ! this is the actual policy
CREATE POLICY "Users can view their own files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
(select auth.uid()) = owner_id::uuid
  );

-- DELETE policy

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can delete their own files" ON storage.objects;

-- ! this is the actual policy
CREATE POLICY "Users can delete their own files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
	    bucket_id = 'onboarding-research-files' AND
	    (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- UPDATE policy (if you really need it)

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can update their own files" ON storage.objects;

-- ! this is the actual policy
CREATE POLICY "Users can update their own files" ON storage.objects
  FOR UPDATE TO authenticated
  WITH CHECK (
	    bucket_id = 'onboarding-research-files' AND
	    (storage.foldername(name))[1] = (select auth.uid()::text)
  );

  COMMIT;

--   GONNA SQUASH ALL THESE BELOW

CREATE TABLE IF NOT EXISTS "notified_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" text NOT NULL,
	"notified_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "notified_tasks_task_id_unique" UNIQUE("task_id")
);


ALTER TABLE "onboarding" ALTER COLUMN "notify_user_on_complete" SET DEFAULT false;
ALTER TABLE "temp_post_feedback_display" ADD COLUMN "character_id" uuid NOT NULL;
ALTER TABLE "temp_post_feedback_display" ADD CONSTRAINT "temp_post_feedback_display_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE no action ON UPDATE no action;


ALTER TABLE "temp_post_feedback_display" DROP COLUMN "display";
ALTER TABLE "temp_post_feedback_display" DROP COLUMN "adjective_examples";

ALTER TABLE "onboarding" ADD COLUMN "refinement_count" integer DEFAULT 0 NOT NULL;

CREATE TYPE "public"."agent_feedback_category" AS ENUM('style', 'topics', 'tone', 'content', 'knowledge', 'personality');--> statement-breakpoint
CREATE TYPE "public"."agent_feedback_severity" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TABLE "agent_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"character_id" uuid NOT NULL,
	"user_feedback" text NOT NULL,
	"refined_instructions" text NOT NULL,
	"category" "agent_feedback_category" NOT NULL,
	"severity" "agent_feedback_severity" NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_feedback" ADD CONSTRAINT "agent_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_feedback" ADD CONSTRAINT "agent_feedback_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE no action ON UPDATE no action;

ALTER TABLE "onboarding" ADD COLUMN "post_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "like_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "reply_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "quote_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "repost_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "post_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "like_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "reply_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "quote_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "repost_frequency" integer DEFAULT 12 NOT NULL;

ALTER TABLE "eliza"."agents" ADD COLUMN "lore" jsonb DEFAULT '[]'::jsonb NOT NULL;