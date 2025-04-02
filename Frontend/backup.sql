

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE EXTENSION IF NOT EXISTS "pgsodium";






COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgjwt" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."block_type" AS ENUM (
    'heading',
    'card',
    'block',
    'content',
    'grid',
    'positive-message',
    'info-message'
);


ALTER TYPE "public"."block_type" OWNER TO "postgres";


CREATE TYPE "public"."content_block_type" AS ENUM (
    'text',
    'list',
    'image',
    'video',
    'FAQ',
    'icon'
);


ALTER TYPE "public"."content_block_type" OWNER TO "postgres";


CREATE TYPE "public"."content_type" AS ENUM (
    'header-1',
    'header-2',
    'header-3',
    'header-4',
    'paragraph',
    'subtitle',
    'list',
    'image',
    'video',
    'icon',
    'FAQ'
);


ALTER TYPE "public"."content_type" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.users (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'email');
  return new;
end;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
    new.updated_at = now();
    return new;
end;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."agent_auth" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "twitter" "jsonb"
);


ALTER TABLE "public"."agent_auth" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_background_data" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "linked_in" "text",
    "website" "text"
);


ALTER TABLE "public"."agent_background_data" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_behavior_limits" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "requires_post_and_reply_approval" boolean DEFAULT true NOT NULL,
    "twitter" "jsonb"
);


ALTER TABLE "public"."agent_behavior_limits" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_data" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "clients" "text"[] NOT NULL,
    "model_provider" "text" NOT NULL,
    "voice_model" "text" NOT NULL,
    "character_id" "uuid" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."agent_data" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blog_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL
);


ALTER TABLE "public"."blog_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blog_related_posts" (
    "blog_id" "uuid" NOT NULL,
    "related_id" "uuid" NOT NULL
);


ALTER TABLE "public"."blog_related_posts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blog_tags" (
    "blog_id" "uuid" NOT NULL,
    "tag_id" "uuid" NOT NULL
);


ALTER TABLE "public"."blog_tags" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blog_users" (
    "blog_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text",
    CONSTRAINT "blog_users_role_check" CHECK (("role" = ANY (ARRAY['author'::"text", 'contributor'::"text"])))
);


ALTER TABLE "public"."blog_users" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blog_users_profiles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "profile_image" "text"
);


ALTER TABLE "public"."blog_users_profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blogs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "meta_title" "text",
    "meta_description" "text",
    "hero_image" "text",
    "hero_alt_text" "text",
    "images" "jsonb" DEFAULT '[]'::"jsonb",
    "category_id" "uuid",
    "content" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "published_at" timestamp without time zone,
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "is_published" boolean DEFAULT false,
    "word_count" integer DEFAULT 0,
    "reading_time" integer DEFAULT 0
);


ALTER TABLE "public"."blogs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."characters" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "adjectives" "text"[] NOT NULL,
    "bio" "text"[] NOT NULL,
    "knowledge" "text"[] NOT NULL,
    "lore" "text"[] NOT NULL,
    "general_style" "text"[] NOT NULL,
    "chat_style" "text"[] NOT NULL,
    "post_style" "text"[] NOT NULL,
    "topics" "text"[] NOT NULL,
    "post_examples" "text"[] NOT NULL,
    "plugins" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "system_prompt" "text" NOT NULL,
    "message_examples" "jsonb"
);


ALTER TABLE "public"."characters" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."content_blocks" (
    "id" bigint NOT NULL,
    "section_id" bigint,
    "type" "public"."content_block_type" NOT NULL,
    "content_type" "public"."content_type" NOT NULL,
    "content" "jsonb" NOT NULL,
    "position" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."content_blocks" OWNER TO "postgres";


ALTER TABLE "public"."content_blocks" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."content_blocks_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."pages" (
    "id" bigint NOT NULL,
    "title" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "position" integer NOT NULL,
    "published" boolean DEFAULT false,
    "category" "text",
    "icon" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."pages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sections" (
    "id" bigint NOT NULL,
    "page_id" bigint,
    "type" "public"."block_type" NOT NULL,
    "slug" "text",
    "position" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."sections" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."page_content" AS
 SELECT "p"."id" AS "page_id",
    "p"."title" AS "page_title",
    "p"."slug" AS "page_slug",
    "p"."category",
    "p"."icon",
    "p"."published",
    "s"."id" AS "section_id",
    "s"."type" AS "section_type",
    "s"."slug" AS "section_slug",
    "s"."position" AS "section_position",
    "cb"."id" AS "content_block_id",
    "cb"."type" AS "content_type",
    "cb"."content_type" AS "content_subtype",
    "cb"."content",
    "cb"."position" AS "content_position"
   FROM (("public"."pages" "p"
     LEFT JOIN "public"."sections" "s" ON (("s"."page_id" = "p"."id")))
     LEFT JOIN "public"."content_blocks" "cb" ON (("cb"."section_id" = "s"."id")))
  ORDER BY "p"."position", "s"."position", "cb"."position";


ALTER TABLE "public"."page_content" OWNER TO "postgres";


ALTER TABLE "public"."pages" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."pages_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."scraper_results" (
    "id" bigint NOT NULL,
    "job_id" "text" NOT NULL,
    "user_id" "text" NOT NULL,
    "job_type" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "raw_data" "text",
    "parsed_data" "jsonb",
    "error" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."scraper_results" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."scraper_results_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "public"."scraper_results_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."scraper_results_id_seq" OWNED BY "public"."scraper_results"."id";



ALTER TABLE "public"."sections" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."sections_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."tags_library" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."tags_library" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_onboarding" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "industry" "text"[] NOT NULL,
    "hours" "text" NOT NULL,
    "social_channels" "text"[] NOT NULL,
    "priorities" "text"[] NOT NULL,
    "has_viewed_templates" boolean DEFAULT false NOT NULL,
    "has_monitored_agent" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."user_onboarding" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."users" (
    "id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "full_name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."users" OWNER TO "postgres";


ALTER TABLE ONLY "public"."scraper_results" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."scraper_results_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."agent_auth"
    ADD CONSTRAINT "agent_auth_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_background_data"
    ADD CONSTRAINT "agent_background_data_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_behavior_limits"
    ADD CONSTRAINT "agent_behavior_limits_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_data"
    ADD CONSTRAINT "agent_data_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blog_related_posts"
    ADD CONSTRAINT "blog_related_posts_pkey" PRIMARY KEY ("blog_id", "related_id");



ALTER TABLE ONLY "public"."blog_tags"
    ADD CONSTRAINT "blog_tags_pkey" PRIMARY KEY ("blog_id", "tag_id");



ALTER TABLE ONLY "public"."blog_users"
    ADD CONSTRAINT "blog_users_pkey" PRIMARY KEY ("blog_id", "user_id");



ALTER TABLE ONLY "public"."blog_users_profiles"
    ADD CONSTRAINT "blog_users_profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blog_users_profiles"
    ADD CONSTRAINT "blog_users_profiles_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."blogs"
    ADD CONSTRAINT "blogs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blogs"
    ADD CONSTRAINT "blogs_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."blog_categories"
    ADD CONSTRAINT "categories_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."blog_categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blog_categories"
    ADD CONSTRAINT "categories_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."characters"
    ADD CONSTRAINT "characters_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."content_blocks"
    ADD CONSTRAINT "content_blocks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pages"
    ADD CONSTRAINT "pages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pages"
    ADD CONSTRAINT "pages_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."scraper_results"
    ADD CONSTRAINT "scraper_results_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tags_library"
    ADD CONSTRAINT "tags_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."tags_library"
    ADD CONSTRAINT "tags_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_onboarding"
    ADD CONSTRAINT "user_onboarding_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_blog_tags_blog_id" ON "public"."blog_tags" USING "btree" ("blog_id");



CREATE INDEX "idx_blog_users_blog_id" ON "public"."blog_users" USING "btree" ("blog_id");



CREATE INDEX "idx_blog_users_profiles_slug" ON "public"."blog_users_profiles" USING "btree" ("slug");



CREATE INDEX "idx_blogs_slug" ON "public"."blogs" USING "btree" ("slug");



CREATE INDEX "idx_categories_slug" ON "public"."blog_categories" USING "btree" ("slug");



CREATE INDEX "idx_content_blocks_position" ON "public"."content_blocks" USING "btree" ("position");



CREATE INDEX "idx_content_blocks_section_id" ON "public"."content_blocks" USING "btree" ("section_id");



CREATE INDEX "idx_pages_position" ON "public"."pages" USING "btree" ("position");



CREATE INDEX "idx_pages_slug" ON "public"."pages" USING "btree" ("slug");



CREATE INDEX "idx_related_posts_blog_id" ON "public"."blog_related_posts" USING "btree" ("blog_id");



CREATE INDEX "idx_sections_page_id" ON "public"."sections" USING "btree" ("page_id");



CREATE INDEX "idx_sections_position" ON "public"."sections" USING "btree" ("position");



CREATE INDEX "idx_tags_name" ON "public"."tags_library" USING "btree" ("name");



CREATE OR REPLACE TRIGGER "update_content_blocks_updated_at" BEFORE UPDATE ON "public"."content_blocks" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_pages_updated_at" BEFORE UPDATE ON "public"."pages" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_sections_updated_at" BEFORE UPDATE ON "public"."sections" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



ALTER TABLE ONLY "public"."agent_auth"
    ADD CONSTRAINT "agent_auth_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_background_data"
    ADD CONSTRAINT "agent_background_data_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_behavior_limits"
    ADD CONSTRAINT "agent_behavior_limits_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_data"
    ADD CONSTRAINT "agent_data_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_data"
    ADD CONSTRAINT "agent_data_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_tags"
    ADD CONSTRAINT "blog_tags_blog_id_fkey" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_tags"
    ADD CONSTRAINT "blog_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "public"."tags_library"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_users"
    ADD CONSTRAINT "blog_users_blog_id_fkey" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_users"
    ADD CONSTRAINT "blog_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."blog_users_profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blogs"
    ADD CONSTRAINT "blogs_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."blog_categories"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."content_blocks"
    ADD CONSTRAINT "content_blocks_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_tags"
    ADD CONSTRAINT "fk_blog_tags_blog" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_tags"
    ADD CONSTRAINT "fk_blog_tags_tag" FOREIGN KEY ("tag_id") REFERENCES "public"."tags_library"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_users"
    ADD CONSTRAINT "fk_blog_users_blog" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_users"
    ADD CONSTRAINT "fk_blog_users_user" FOREIGN KEY ("user_id") REFERENCES "public"."blog_users_profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_related_posts"
    ADD CONSTRAINT "fk_related_posts_blog" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_related_posts"
    ADD CONSTRAINT "fk_related_posts_related" FOREIGN KEY ("related_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_related_posts"
    ADD CONSTRAINT "related_posts_blog_id_fkey" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blog_related_posts"
    ADD CONSTRAINT "related_posts_related_id_fkey" FOREIGN KEY ("related_id") REFERENCES "public"."blogs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_onboarding"
    ADD CONSTRAINT "user_onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Allow full access to service role for content_blocks" ON "public"."content_blocks" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "Allow full access to service role for pages" ON "public"."pages" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "Allow full access to service role for sections" ON "public"."sections" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "Allow read access to all users for content_blocks" ON "public"."content_blocks" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow read access to all users for pages" ON "public"."pages" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow read access to all users for sections" ON "public"."sections" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Enable all access for all users" ON "public"."scraper_results" TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Enable delete for users based on the users id" ON "public"."users" AS RESTRICTIVE FOR DELETE USING ((( SELECT "auth"."uid"() AS "uid") = "id"));



CREATE POLICY "Public users are viewable by everyone." ON "public"."users" FOR SELECT USING (true);



CREATE POLICY "Users can insert their own profile." ON "public"."users" FOR INSERT WITH CHECK ((( SELECT "auth"."uid"() AS "uid") = "id"));



CREATE POLICY "Users can update own profile." ON "public"."users" FOR UPDATE USING ((( SELECT "auth"."uid"() AS "uid") = "id"));



ALTER TABLE "public"."content_blocks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."scraper_results" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sections" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";




















































































































































































GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";


















GRANT ALL ON TABLE "public"."agent_auth" TO "anon";
GRANT ALL ON TABLE "public"."agent_auth" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_auth" TO "service_role";



GRANT ALL ON TABLE "public"."agent_background_data" TO "anon";
GRANT ALL ON TABLE "public"."agent_background_data" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_background_data" TO "service_role";



GRANT ALL ON TABLE "public"."agent_behavior_limits" TO "anon";
GRANT ALL ON TABLE "public"."agent_behavior_limits" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_behavior_limits" TO "service_role";



GRANT ALL ON TABLE "public"."agent_data" TO "anon";
GRANT ALL ON TABLE "public"."agent_data" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_data" TO "service_role";



GRANT ALL ON TABLE "public"."blog_categories" TO "anon";
GRANT ALL ON TABLE "public"."blog_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."blog_categories" TO "service_role";



GRANT ALL ON TABLE "public"."blog_related_posts" TO "anon";
GRANT ALL ON TABLE "public"."blog_related_posts" TO "authenticated";
GRANT ALL ON TABLE "public"."blog_related_posts" TO "service_role";



GRANT ALL ON TABLE "public"."blog_tags" TO "anon";
GRANT ALL ON TABLE "public"."blog_tags" TO "authenticated";
GRANT ALL ON TABLE "public"."blog_tags" TO "service_role";



GRANT ALL ON TABLE "public"."blog_users" TO "anon";
GRANT ALL ON TABLE "public"."blog_users" TO "authenticated";
GRANT ALL ON TABLE "public"."blog_users" TO "service_role";



GRANT ALL ON TABLE "public"."blog_users_profiles" TO "anon";
GRANT ALL ON TABLE "public"."blog_users_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."blog_users_profiles" TO "service_role";



GRANT ALL ON TABLE "public"."blogs" TO "anon";
GRANT ALL ON TABLE "public"."blogs" TO "authenticated";
GRANT ALL ON TABLE "public"."blogs" TO "service_role";



GRANT ALL ON TABLE "public"."characters" TO "anon";
GRANT ALL ON TABLE "public"."characters" TO "authenticated";
GRANT ALL ON TABLE "public"."characters" TO "service_role";



GRANT ALL ON TABLE "public"."content_blocks" TO "anon";
GRANT ALL ON TABLE "public"."content_blocks" TO "authenticated";
GRANT ALL ON TABLE "public"."content_blocks" TO "service_role";



GRANT ALL ON SEQUENCE "public"."content_blocks_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."content_blocks_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."content_blocks_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."pages" TO "anon";
GRANT ALL ON TABLE "public"."pages" TO "authenticated";
GRANT ALL ON TABLE "public"."pages" TO "service_role";



GRANT ALL ON TABLE "public"."sections" TO "anon";
GRANT ALL ON TABLE "public"."sections" TO "authenticated";
GRANT ALL ON TABLE "public"."sections" TO "service_role";



GRANT ALL ON TABLE "public"."page_content" TO "anon";
GRANT ALL ON TABLE "public"."page_content" TO "authenticated";
GRANT ALL ON TABLE "public"."page_content" TO "service_role";



GRANT ALL ON SEQUENCE "public"."pages_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."pages_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."pages_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."scraper_results" TO "anon";
GRANT ALL ON TABLE "public"."scraper_results" TO "authenticated";
GRANT ALL ON TABLE "public"."scraper_results" TO "service_role";



GRANT ALL ON SEQUENCE "public"."scraper_results_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."scraper_results_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."scraper_results_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "public"."sections_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."sections_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."sections_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."tags_library" TO "anon";
GRANT ALL ON TABLE "public"."tags_library" TO "authenticated";
GRANT ALL ON TABLE "public"."tags_library" TO "service_role";



GRANT ALL ON TABLE "public"."user_onboarding" TO "anon";
GRANT ALL ON TABLE "public"."user_onboarding" TO "authenticated";
GRANT ALL ON TABLE "public"."user_onboarding" TO "service_role";



GRANT ALL ON TABLE "public"."users" TO "anon";
GRANT ALL ON TABLE "public"."users" TO "authenticated";
GRANT ALL ON TABLE "public"."users" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "service_role";






























RESET ALL;
