-- We are going to try to get as much of clean slate as possible here
-- So basically dropping everything we wont need so we can recreate it later



-- firt dropping tables in a specific order (30 mins fml)
DROP TABLE "public"."agent_behavior_limits";
DROP TABLE "public"."agent_background_data";
DROP TABLE "public"."agent_auth";
DROP TABLE "public"."agent_top_tweets";
DROP TABLE "public"."agent_metrics";
DROP TABLE "public"."agent_runtime_sessions";
DROP TABLE "public"."ongoing_agent_runtime_sessions";
DROP TABLE "public"."actions";
DROP TABLE "public"."agent_shutdown_events";
DROP TABLE "public"."agent_data" CASCADE;
DROP TABLE "public"."templates";
DROP TABLE "public"."characters";
DROP TABLE "public"."user_onboarding";
DROP TABLE "public"."business_metrics";
DROP TABLE "public"."subscriptions";
-- DROP TABLE "public"."users";
DROP TABLE "public"."landing_contact";
DROP TABLE "public"."user_email_footer";

DROP VIEW "public"."page_content";

DROP TABLE "public"."blog_related_posts";
DROP TABLE "public"."content_blocks";
DROP TABLE "public"."sections";
DROP TABLE "public"."blog_tags";
DROP TABLE "public"."blog_users";
DROP TABLE "public"."blog_user_profiles";
DROP TABLE "public"."blogs";
DROP TABLE "public"."tags_library";
DROP TABLE "public"."pages";
DROP TABLE "public"."blog_categories";


-- then drop types
DROP TYPE "public"."block_type";
DROP TYPE "public"."content_block_type";
DROP TYPE "public"."content_type";
DROP TYPE "public"."status";
DROP TYPE "public"."action_type";
DROP TYPE "public"."payment_status";
DROP TYPE "public"."subscription_status";
-- DROP TYPE "public"."user_plans";
DROP TYPE "public"."agent_clients";
DROP TYPE "public"."agent_model_providers";

-- now we remove the triggers and stuff
-- DROP TRIGGER IF EXISTS update_sections_updated_at ON public.sections;
-- DROP TRIGGER IF EXISTS update_pages_updated_at ON public.pages;
-- DROP TRIGGER IF EXISTS update_content_blocks_updated_at ON public.content_blocks;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP FUNCTION IF EXISTS public.update_updated_at_column();
DROP FUNCTION IF EXISTS public.handle_new_user();

-- ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS public.actions;

DROP EXTENSION IF EXISTS timescaledb;
DROP EXTENSION IF EXISTS vector;
DROP EXTENSION IF EXISTS fuzzystrmatch;


-- not sure if we should do this below
REVOKE USAGE ON SCHEMA public FROM authenticated;
-- but we should now be at a clean slate
