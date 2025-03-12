create type "public"."block_type" as enum ('heading', 'card', 'block', 'content', 'grid', 'positive-message', 'info-message');

create type "public"."content_block_type" as enum ('text', 'list', 'image', 'video', 'FAQ', 'icon');

create type "public"."content_type" as enum ('header-1', 'header-2', 'header-3', 'header-4', 'paragraph', 'subtitle', 'list', 'image', 'video', 'icon', 'FAQ');

create sequence "public"."scraper_results_id_seq";

drop trigger if exists "ts_insert_blocker" on "public"."agent_metrics";

revoke delete on table "public"."actions" from "anon";

revoke insert on table "public"."actions" from "anon";

revoke references on table "public"."actions" from "anon";

revoke select on table "public"."actions" from "anon";

revoke trigger on table "public"."actions" from "anon";

revoke truncate on table "public"."actions" from "anon";

revoke update on table "public"."actions" from "anon";

revoke delete on table "public"."actions" from "authenticated";

revoke insert on table "public"."actions" from "authenticated";

revoke references on table "public"."actions" from "authenticated";

revoke select on table "public"."actions" from "authenticated";

revoke trigger on table "public"."actions" from "authenticated";

revoke truncate on table "public"."actions" from "authenticated";

revoke update on table "public"."actions" from "authenticated";

revoke delete on table "public"."actions" from "service_role";

revoke insert on table "public"."actions" from "service_role";

revoke references on table "public"."actions" from "service_role";

revoke select on table "public"."actions" from "service_role";

revoke trigger on table "public"."actions" from "service_role";

revoke truncate on table "public"."actions" from "service_role";

revoke update on table "public"."actions" from "service_role";

revoke delete on table "public"."agent_metrics" from "anon";

revoke insert on table "public"."agent_metrics" from "anon";

revoke references on table "public"."agent_metrics" from "anon";

revoke select on table "public"."agent_metrics" from "anon";

revoke trigger on table "public"."agent_metrics" from "anon";

revoke truncate on table "public"."agent_metrics" from "anon";

revoke update on table "public"."agent_metrics" from "anon";

revoke delete on table "public"."agent_metrics" from "authenticated";

revoke insert on table "public"."agent_metrics" from "authenticated";

revoke references on table "public"."agent_metrics" from "authenticated";

revoke select on table "public"."agent_metrics" from "authenticated";

revoke trigger on table "public"."agent_metrics" from "authenticated";

revoke truncate on table "public"."agent_metrics" from "authenticated";

revoke update on table "public"."agent_metrics" from "authenticated";

revoke delete on table "public"."agent_metrics" from "service_role";

revoke insert on table "public"."agent_metrics" from "service_role";

revoke references on table "public"."agent_metrics" from "service_role";

revoke select on table "public"."agent_metrics" from "service_role";

revoke trigger on table "public"."agent_metrics" from "service_role";

revoke truncate on table "public"."agent_metrics" from "service_role";

revoke update on table "public"."agent_metrics" from "service_role";

revoke delete on table "public"."agent_runtime_sessions" from "anon";

revoke insert on table "public"."agent_runtime_sessions" from "anon";

revoke references on table "public"."agent_runtime_sessions" from "anon";

revoke select on table "public"."agent_runtime_sessions" from "anon";

revoke trigger on table "public"."agent_runtime_sessions" from "anon";

revoke truncate on table "public"."agent_runtime_sessions" from "anon";

revoke update on table "public"."agent_runtime_sessions" from "anon";

revoke delete on table "public"."agent_runtime_sessions" from "authenticated";

revoke insert on table "public"."agent_runtime_sessions" from "authenticated";

revoke references on table "public"."agent_runtime_sessions" from "authenticated";

revoke select on table "public"."agent_runtime_sessions" from "authenticated";

revoke trigger on table "public"."agent_runtime_sessions" from "authenticated";

revoke truncate on table "public"."agent_runtime_sessions" from "authenticated";

revoke update on table "public"."agent_runtime_sessions" from "authenticated";

revoke delete on table "public"."agent_runtime_sessions" from "service_role";

revoke insert on table "public"."agent_runtime_sessions" from "service_role";

revoke references on table "public"."agent_runtime_sessions" from "service_role";

revoke select on table "public"."agent_runtime_sessions" from "service_role";

revoke trigger on table "public"."agent_runtime_sessions" from "service_role";

revoke truncate on table "public"."agent_runtime_sessions" from "service_role";

revoke update on table "public"."agent_runtime_sessions" from "service_role";

revoke delete on table "public"."subscriptions" from "anon";

revoke insert on table "public"."subscriptions" from "anon";

revoke references on table "public"."subscriptions" from "anon";

revoke select on table "public"."subscriptions" from "anon";

revoke trigger on table "public"."subscriptions" from "anon";

revoke truncate on table "public"."subscriptions" from "anon";

revoke update on table "public"."subscriptions" from "anon";

revoke delete on table "public"."subscriptions" from "authenticated";

revoke insert on table "public"."subscriptions" from "authenticated";

revoke references on table "public"."subscriptions" from "authenticated";

revoke select on table "public"."subscriptions" from "authenticated";

revoke trigger on table "public"."subscriptions" from "authenticated";

revoke truncate on table "public"."subscriptions" from "authenticated";

revoke update on table "public"."subscriptions" from "authenticated";

revoke delete on table "public"."subscriptions" from "service_role";

revoke insert on table "public"."subscriptions" from "service_role";

revoke references on table "public"."subscriptions" from "service_role";

revoke select on table "public"."subscriptions" from "service_role";

revoke trigger on table "public"."subscriptions" from "service_role";

revoke truncate on table "public"."subscriptions" from "service_role";

revoke update on table "public"."subscriptions" from "service_role";

revoke delete on table "public"."templates" from "anon";

revoke insert on table "public"."templates" from "anon";

revoke references on table "public"."templates" from "anon";

revoke select on table "public"."templates" from "anon";

revoke trigger on table "public"."templates" from "anon";

revoke truncate on table "public"."templates" from "anon";

revoke update on table "public"."templates" from "anon";

revoke delete on table "public"."templates" from "authenticated";

revoke insert on table "public"."templates" from "authenticated";

revoke references on table "public"."templates" from "authenticated";

revoke select on table "public"."templates" from "authenticated";

revoke trigger on table "public"."templates" from "authenticated";

revoke truncate on table "public"."templates" from "authenticated";

revoke update on table "public"."templates" from "authenticated";

revoke delete on table "public"."templates" from "service_role";

revoke insert on table "public"."templates" from "service_role";

revoke references on table "public"."templates" from "service_role";

revoke select on table "public"."templates" from "service_role";

revoke trigger on table "public"."templates" from "service_role";

revoke truncate on table "public"."templates" from "service_role";

revoke update on table "public"."templates" from "service_role";

alter table "public"."actions" drop constraint "actions_agent_id_agent_data_id_fk";

alter table "public"."agent_metrics" drop constraint "agent_metrics_agent_id_fkey";

alter table "public"."agent_metrics" drop constraint "agent_metrics_time_agent_id_client_key";

alter table "public"."agent_runtime_sessions" drop constraint "agent_runtime_sessions_agent_id_agent_data_id_fk";

alter table "public"."subscriptions" drop constraint "subscriptions_user_id_users_id_fk";

alter table "public"."templates" drop constraint "templates_character_characters_id_fk";

alter table "public"."actions" drop constraint "actions_pkey";

alter table "public"."agent_runtime_sessions" drop constraint "agent_runtime_sessions_pkey";

alter table "public"."subscriptions" drop constraint "subscriptions_pkey";

alter table "public"."templates" drop constraint "templates_pkey";

drop index if exists "public"."actions_pkey";

drop index if exists "public"."agent_metrics_time_agent_id_client_key";

drop index if exists "public"."agent_metrics_time_idx";

drop index if exists "public"."agent_runtime_sessions_pkey";

drop index if exists "public"."subscriptions_pkey";

drop index if exists "public"."templates_pkey";

drop table "public"."actions";

drop table "public"."agent_metrics";

drop table "public"."agent_runtime_sessions";

drop table "public"."subscriptions";

drop table "public"."templates";

create table "public"."blog_categories" (
    "id" uuid not null default gen_random_uuid(),
    "name" text not null,
    "slug" text not null
);


create table "public"."blog_related_posts" (
    "blog_id" uuid not null,
    "related_id" uuid not null
);


create table "public"."blog_tags" (
    "blog_id" uuid not null,
    "tag_id" uuid not null
);


create table "public"."blog_users" (
    "blog_id" uuid not null,
    "user_id" uuid not null,
    "role" text
);


create table "public"."blog_users_profiles" (
    "id" uuid not null default gen_random_uuid(),
    "name" text not null,
    "slug" text not null,
    "profile_image" text
);


create table "public"."blogs" (
    "id" uuid not null default gen_random_uuid(),
    "title" text not null,
    "slug" text not null,
    "meta_title" text,
    "meta_description" text,
    "hero_image" text,
    "hero_alt_text" text,
    "images" jsonb default '[]'::jsonb,
    "category_id" uuid,
    "content" jsonb not null default '{}'::jsonb,
    "created_at" timestamp without time zone default now(),
    "published_at" timestamp without time zone,
    "updated_at" timestamp without time zone default now(),
    "is_published" boolean default false,
    "word_count" integer default 0,
    "reading_time" integer default 0
);


create table "public"."content_blocks" (
    "id" bigint generated always as identity not null,
    "section_id" bigint,
    "type" content_block_type not null,
    "content_type" content_type not null,
    "content" jsonb not null,
    "position" integer not null,
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now()
);


alter table "public"."content_blocks" enable row level security;

create table "public"."pages" (
    "id" bigint generated always as identity not null,
    "title" text not null,
    "slug" text not null,
    "position" integer not null,
    "published" boolean default false,
    "category" text,
    "icon" text,
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now()
);


alter table "public"."pages" enable row level security;

create table "public"."scraper_results" (
    "id" bigint not null default nextval('scraper_results_id_seq'::regclass),
    "job_id" text not null,
    "user_id" text not null,
    "job_type" text not null,
    "status" text not null default 'pending'::text,
    "raw_data" text,
    "parsed_data" jsonb,
    "error" text,
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now()
);


alter table "public"."scraper_results" enable row level security;

create table "public"."sections" (
    "id" bigint generated always as identity not null,
    "page_id" bigint,
    "type" block_type not null,
    "slug" text,
    "position" integer not null,
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now()
);


alter table "public"."sections" enable row level security;

create table "public"."tags_library" (
    "id" uuid not null default gen_random_uuid(),
    "name" text not null
);


alter table "public"."users" drop column "agent_limit";

alter table "public"."users" drop column "email_verified";

alter table "public"."users" drop column "plan";

alter table "public"."users" drop column "stripe_subscription_id";

alter sequence "public"."scraper_results_id_seq" owned by "public"."scraper_results"."id";

drop extension if exists "timescaledb";

CREATE UNIQUE INDEX blog_related_posts_pkey ON public.blog_related_posts USING btree (blog_id, related_id);

CREATE UNIQUE INDEX blog_tags_pkey ON public.blog_tags USING btree (blog_id, tag_id);

CREATE UNIQUE INDEX blog_users_pkey ON public.blog_users USING btree (blog_id, user_id);

CREATE UNIQUE INDEX blog_users_profiles_pkey ON public.blog_users_profiles USING btree (id);

CREATE UNIQUE INDEX blog_users_profiles_slug_key ON public.blog_users_profiles USING btree (slug);

CREATE UNIQUE INDEX blogs_pkey ON public.blogs USING btree (id);

CREATE UNIQUE INDEX blogs_slug_key ON public.blogs USING btree (slug);

CREATE UNIQUE INDEX categories_name_key ON public.blog_categories USING btree (name);

CREATE UNIQUE INDEX categories_pkey ON public.blog_categories USING btree (id);

CREATE UNIQUE INDEX categories_slug_key ON public.blog_categories USING btree (slug);

CREATE UNIQUE INDEX content_blocks_pkey ON public.content_blocks USING btree (id);

CREATE INDEX idx_blog_tags_blog_id ON public.blog_tags USING btree (blog_id);

CREATE INDEX idx_blog_users_blog_id ON public.blog_users USING btree (blog_id);

CREATE INDEX idx_blog_users_profiles_slug ON public.blog_users_profiles USING btree (slug);

CREATE INDEX idx_blogs_slug ON public.blogs USING btree (slug);

CREATE INDEX idx_categories_slug ON public.blog_categories USING btree (slug);

CREATE INDEX idx_content_blocks_position ON public.content_blocks USING btree ("position");

CREATE INDEX idx_content_blocks_section_id ON public.content_blocks USING btree (section_id);

CREATE INDEX idx_pages_position ON public.pages USING btree ("position");

CREATE INDEX idx_pages_slug ON public.pages USING btree (slug);

CREATE INDEX idx_related_posts_blog_id ON public.blog_related_posts USING btree (blog_id);

CREATE INDEX idx_sections_page_id ON public.sections USING btree (page_id);

CREATE INDEX idx_sections_position ON public.sections USING btree ("position");

CREATE INDEX idx_tags_name ON public.tags_library USING btree (name);

CREATE UNIQUE INDEX pages_pkey ON public.pages USING btree (id);

CREATE UNIQUE INDEX pages_slug_key ON public.pages USING btree (slug);

CREATE UNIQUE INDEX scraper_results_pkey ON public.scraper_results USING btree (id);

CREATE UNIQUE INDEX sections_pkey ON public.sections USING btree (id);

CREATE UNIQUE INDEX tags_name_key ON public.tags_library USING btree (name);

CREATE UNIQUE INDEX tags_pkey ON public.tags_library USING btree (id);

alter table "public"."blog_categories" add constraint "categories_pkey" PRIMARY KEY using index "categories_pkey";

alter table "public"."blog_related_posts" add constraint "blog_related_posts_pkey" PRIMARY KEY using index "blog_related_posts_pkey";

alter table "public"."blog_tags" add constraint "blog_tags_pkey" PRIMARY KEY using index "blog_tags_pkey";

alter table "public"."blog_users" add constraint "blog_users_pkey" PRIMARY KEY using index "blog_users_pkey";

alter table "public"."blog_users_profiles" add constraint "blog_users_profiles_pkey" PRIMARY KEY using index "blog_users_profiles_pkey";

alter table "public"."blogs" add constraint "blogs_pkey" PRIMARY KEY using index "blogs_pkey";

alter table "public"."content_blocks" add constraint "content_blocks_pkey" PRIMARY KEY using index "content_blocks_pkey";

alter table "public"."pages" add constraint "pages_pkey" PRIMARY KEY using index "pages_pkey";

alter table "public"."scraper_results" add constraint "scraper_results_pkey" PRIMARY KEY using index "scraper_results_pkey";

alter table "public"."sections" add constraint "sections_pkey" PRIMARY KEY using index "sections_pkey";

alter table "public"."tags_library" add constraint "tags_pkey" PRIMARY KEY using index "tags_pkey";

alter table "public"."blog_categories" add constraint "categories_name_key" UNIQUE using index "categories_name_key";

alter table "public"."blog_categories" add constraint "categories_slug_key" UNIQUE using index "categories_slug_key";

alter table "public"."blog_related_posts" add constraint "fk_related_posts_blog" FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_related_posts" validate constraint "fk_related_posts_blog";

alter table "public"."blog_related_posts" add constraint "fk_related_posts_related" FOREIGN KEY (related_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_related_posts" validate constraint "fk_related_posts_related";

alter table "public"."blog_related_posts" add constraint "related_posts_blog_id_fkey" FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_related_posts" validate constraint "related_posts_blog_id_fkey";

alter table "public"."blog_related_posts" add constraint "related_posts_related_id_fkey" FOREIGN KEY (related_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_related_posts" validate constraint "related_posts_related_id_fkey";

alter table "public"."blog_tags" add constraint "blog_tags_blog_id_fkey" FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_tags" validate constraint "blog_tags_blog_id_fkey";

alter table "public"."blog_tags" add constraint "blog_tags_tag_id_fkey" FOREIGN KEY (tag_id) REFERENCES tags_library(id) ON DELETE CASCADE not valid;

alter table "public"."blog_tags" validate constraint "blog_tags_tag_id_fkey";

alter table "public"."blog_tags" add constraint "fk_blog_tags_blog" FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_tags" validate constraint "fk_blog_tags_blog";

alter table "public"."blog_tags" add constraint "fk_blog_tags_tag" FOREIGN KEY (tag_id) REFERENCES tags_library(id) ON DELETE CASCADE not valid;

alter table "public"."blog_tags" validate constraint "fk_blog_tags_tag";

alter table "public"."blog_users" add constraint "blog_users_blog_id_fkey" FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_users" validate constraint "blog_users_blog_id_fkey";

alter table "public"."blog_users" add constraint "blog_users_role_check" CHECK ((role = ANY (ARRAY['author'::text, 'contributor'::text]))) not valid;

alter table "public"."blog_users" validate constraint "blog_users_role_check";

alter table "public"."blog_users" add constraint "blog_users_user_id_fkey" FOREIGN KEY (user_id) REFERENCES blog_users_profiles(id) ON DELETE CASCADE not valid;

alter table "public"."blog_users" validate constraint "blog_users_user_id_fkey";

alter table "public"."blog_users" add constraint "fk_blog_users_blog" FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE CASCADE not valid;

alter table "public"."blog_users" validate constraint "fk_blog_users_blog";

alter table "public"."blog_users" add constraint "fk_blog_users_user" FOREIGN KEY (user_id) REFERENCES blog_users_profiles(id) ON DELETE CASCADE not valid;

alter table "public"."blog_users" validate constraint "fk_blog_users_user";

alter table "public"."blog_users_profiles" add constraint "blog_users_profiles_slug_key" UNIQUE using index "blog_users_profiles_slug_key";

alter table "public"."blogs" add constraint "blogs_category_id_fkey" FOREIGN KEY (category_id) REFERENCES blog_categories(id) ON DELETE SET NULL not valid;

alter table "public"."blogs" validate constraint "blogs_category_id_fkey";

alter table "public"."blogs" add constraint "blogs_slug_key" UNIQUE using index "blogs_slug_key";

alter table "public"."content_blocks" add constraint "content_blocks_section_id_fkey" FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE not valid;

alter table "public"."content_blocks" validate constraint "content_blocks_section_id_fkey";

alter table "public"."pages" add constraint "pages_slug_key" UNIQUE using index "pages_slug_key";

alter table "public"."sections" add constraint "sections_page_id_fkey" FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE not valid;

alter table "public"."sections" validate constraint "sections_page_id_fkey";

alter table "public"."tags_library" add constraint "tags_name_key" UNIQUE using index "tags_name_key";

set check_function_bodies = off;

create or replace view "public"."page_content" as  SELECT p.id AS page_id,
    p.title AS page_title,
    p.slug AS page_slug,
    p.category,
    p.icon,
    p.published,
    s.id AS section_id,
    s.type AS section_type,
    s.slug AS section_slug,
    s."position" AS section_position,
    cb.id AS content_block_id,
    cb.type AS content_type,
    cb.content_type AS content_subtype,
    cb.content,
    cb."position" AS content_position
   FROM ((pages p
     LEFT JOIN sections s ON ((s.page_id = p.id)))
     LEFT JOIN content_blocks cb ON ((cb.section_id = s.id)))
  ORDER BY p."position", s."position", cb."position";


CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
    new.updated_at = now();
    return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.users (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'email');
  return new;
end;
$function$
;

grant delete on table "public"."blog_categories" to "anon";

grant insert on table "public"."blog_categories" to "anon";

grant references on table "public"."blog_categories" to "anon";

grant select on table "public"."blog_categories" to "anon";

grant trigger on table "public"."blog_categories" to "anon";

grant truncate on table "public"."blog_categories" to "anon";

grant update on table "public"."blog_categories" to "anon";

grant delete on table "public"."blog_categories" to "authenticated";

grant insert on table "public"."blog_categories" to "authenticated";

grant references on table "public"."blog_categories" to "authenticated";

grant select on table "public"."blog_categories" to "authenticated";

grant trigger on table "public"."blog_categories" to "authenticated";

grant truncate on table "public"."blog_categories" to "authenticated";

grant update on table "public"."blog_categories" to "authenticated";

grant delete on table "public"."blog_categories" to "service_role";

grant insert on table "public"."blog_categories" to "service_role";

grant references on table "public"."blog_categories" to "service_role";

grant select on table "public"."blog_categories" to "service_role";

grant trigger on table "public"."blog_categories" to "service_role";

grant truncate on table "public"."blog_categories" to "service_role";

grant update on table "public"."blog_categories" to "service_role";

grant delete on table "public"."blog_related_posts" to "anon";

grant insert on table "public"."blog_related_posts" to "anon";

grant references on table "public"."blog_related_posts" to "anon";

grant select on table "public"."blog_related_posts" to "anon";

grant trigger on table "public"."blog_related_posts" to "anon";

grant truncate on table "public"."blog_related_posts" to "anon";

grant update on table "public"."blog_related_posts" to "anon";

grant delete on table "public"."blog_related_posts" to "authenticated";

grant insert on table "public"."blog_related_posts" to "authenticated";

grant references on table "public"."blog_related_posts" to "authenticated";

grant select on table "public"."blog_related_posts" to "authenticated";

grant trigger on table "public"."blog_related_posts" to "authenticated";

grant truncate on table "public"."blog_related_posts" to "authenticated";

grant update on table "public"."blog_related_posts" to "authenticated";

grant delete on table "public"."blog_related_posts" to "service_role";

grant insert on table "public"."blog_related_posts" to "service_role";

grant references on table "public"."blog_related_posts" to "service_role";

grant select on table "public"."blog_related_posts" to "service_role";

grant trigger on table "public"."blog_related_posts" to "service_role";

grant truncate on table "public"."blog_related_posts" to "service_role";

grant update on table "public"."blog_related_posts" to "service_role";

grant delete on table "public"."blog_tags" to "anon";

grant insert on table "public"."blog_tags" to "anon";

grant references on table "public"."blog_tags" to "anon";

grant select on table "public"."blog_tags" to "anon";

grant trigger on table "public"."blog_tags" to "anon";

grant truncate on table "public"."blog_tags" to "anon";

grant update on table "public"."blog_tags" to "anon";

grant delete on table "public"."blog_tags" to "authenticated";

grant insert on table "public"."blog_tags" to "authenticated";

grant references on table "public"."blog_tags" to "authenticated";

grant select on table "public"."blog_tags" to "authenticated";

grant trigger on table "public"."blog_tags" to "authenticated";

grant truncate on table "public"."blog_tags" to "authenticated";

grant update on table "public"."blog_tags" to "authenticated";

grant delete on table "public"."blog_tags" to "service_role";

grant insert on table "public"."blog_tags" to "service_role";

grant references on table "public"."blog_tags" to "service_role";

grant select on table "public"."blog_tags" to "service_role";

grant trigger on table "public"."blog_tags" to "service_role";

grant truncate on table "public"."blog_tags" to "service_role";

grant update on table "public"."blog_tags" to "service_role";

grant delete on table "public"."blog_users" to "anon";

grant insert on table "public"."blog_users" to "anon";

grant references on table "public"."blog_users" to "anon";

grant select on table "public"."blog_users" to "anon";

grant trigger on table "public"."blog_users" to "anon";

grant truncate on table "public"."blog_users" to "anon";

grant update on table "public"."blog_users" to "anon";

grant delete on table "public"."blog_users" to "authenticated";

grant insert on table "public"."blog_users" to "authenticated";

grant references on table "public"."blog_users" to "authenticated";

grant select on table "public"."blog_users" to "authenticated";

grant trigger on table "public"."blog_users" to "authenticated";

grant truncate on table "public"."blog_users" to "authenticated";

grant update on table "public"."blog_users" to "authenticated";

grant delete on table "public"."blog_users" to "service_role";

grant insert on table "public"."blog_users" to "service_role";

grant references on table "public"."blog_users" to "service_role";

grant select on table "public"."blog_users" to "service_role";

grant trigger on table "public"."blog_users" to "service_role";

grant truncate on table "public"."blog_users" to "service_role";

grant update on table "public"."blog_users" to "service_role";

grant delete on table "public"."blog_users_profiles" to "anon";

grant insert on table "public"."blog_users_profiles" to "anon";

grant references on table "public"."blog_users_profiles" to "anon";

grant select on table "public"."blog_users_profiles" to "anon";

grant trigger on table "public"."blog_users_profiles" to "anon";

grant truncate on table "public"."blog_users_profiles" to "anon";

grant update on table "public"."blog_users_profiles" to "anon";

grant delete on table "public"."blog_users_profiles" to "authenticated";

grant insert on table "public"."blog_users_profiles" to "authenticated";

grant references on table "public"."blog_users_profiles" to "authenticated";

grant select on table "public"."blog_users_profiles" to "authenticated";

grant trigger on table "public"."blog_users_profiles" to "authenticated";

grant truncate on table "public"."blog_users_profiles" to "authenticated";

grant update on table "public"."blog_users_profiles" to "authenticated";

grant delete on table "public"."blog_users_profiles" to "service_role";

grant insert on table "public"."blog_users_profiles" to "service_role";

grant references on table "public"."blog_users_profiles" to "service_role";

grant select on table "public"."blog_users_profiles" to "service_role";

grant trigger on table "public"."blog_users_profiles" to "service_role";

grant truncate on table "public"."blog_users_profiles" to "service_role";

grant update on table "public"."blog_users_profiles" to "service_role";

grant delete on table "public"."blogs" to "anon";

grant insert on table "public"."blogs" to "anon";

grant references on table "public"."blogs" to "anon";

grant select on table "public"."blogs" to "anon";

grant trigger on table "public"."blogs" to "anon";

grant truncate on table "public"."blogs" to "anon";

grant update on table "public"."blogs" to "anon";

grant delete on table "public"."blogs" to "authenticated";

grant insert on table "public"."blogs" to "authenticated";

grant references on table "public"."blogs" to "authenticated";

grant select on table "public"."blogs" to "authenticated";

grant trigger on table "public"."blogs" to "authenticated";

grant truncate on table "public"."blogs" to "authenticated";

grant update on table "public"."blogs" to "authenticated";

grant delete on table "public"."blogs" to "service_role";

grant insert on table "public"."blogs" to "service_role";

grant references on table "public"."blogs" to "service_role";

grant select on table "public"."blogs" to "service_role";

grant trigger on table "public"."blogs" to "service_role";

grant truncate on table "public"."blogs" to "service_role";

grant update on table "public"."blogs" to "service_role";

grant delete on table "public"."content_blocks" to "anon";

grant insert on table "public"."content_blocks" to "anon";

grant references on table "public"."content_blocks" to "anon";

grant select on table "public"."content_blocks" to "anon";

grant trigger on table "public"."content_blocks" to "anon";

grant truncate on table "public"."content_blocks" to "anon";

grant update on table "public"."content_blocks" to "anon";

grant delete on table "public"."content_blocks" to "authenticated";

grant insert on table "public"."content_blocks" to "authenticated";

grant references on table "public"."content_blocks" to "authenticated";

grant select on table "public"."content_blocks" to "authenticated";

grant trigger on table "public"."content_blocks" to "authenticated";

grant truncate on table "public"."content_blocks" to "authenticated";

grant update on table "public"."content_blocks" to "authenticated";

grant delete on table "public"."content_blocks" to "service_role";

grant insert on table "public"."content_blocks" to "service_role";

grant references on table "public"."content_blocks" to "service_role";

grant select on table "public"."content_blocks" to "service_role";

grant trigger on table "public"."content_blocks" to "service_role";

grant truncate on table "public"."content_blocks" to "service_role";

grant update on table "public"."content_blocks" to "service_role";

grant delete on table "public"."pages" to "anon";

grant insert on table "public"."pages" to "anon";

grant references on table "public"."pages" to "anon";

grant select on table "public"."pages" to "anon";

grant trigger on table "public"."pages" to "anon";

grant truncate on table "public"."pages" to "anon";

grant update on table "public"."pages" to "anon";

grant delete on table "public"."pages" to "authenticated";

grant insert on table "public"."pages" to "authenticated";

grant references on table "public"."pages" to "authenticated";

grant select on table "public"."pages" to "authenticated";

grant trigger on table "public"."pages" to "authenticated";

grant truncate on table "public"."pages" to "authenticated";

grant update on table "public"."pages" to "authenticated";

grant delete on table "public"."pages" to "service_role";

grant insert on table "public"."pages" to "service_role";

grant references on table "public"."pages" to "service_role";

grant select on table "public"."pages" to "service_role";

grant trigger on table "public"."pages" to "service_role";

grant truncate on table "public"."pages" to "service_role";

grant update on table "public"."pages" to "service_role";

grant delete on table "public"."scraper_results" to "anon";

grant insert on table "public"."scraper_results" to "anon";

grant references on table "public"."scraper_results" to "anon";

grant select on table "public"."scraper_results" to "anon";

grant trigger on table "public"."scraper_results" to "anon";

grant truncate on table "public"."scraper_results" to "anon";

grant update on table "public"."scraper_results" to "anon";

grant delete on table "public"."scraper_results" to "authenticated";

grant insert on table "public"."scraper_results" to "authenticated";

grant references on table "public"."scraper_results" to "authenticated";

grant select on table "public"."scraper_results" to "authenticated";

grant trigger on table "public"."scraper_results" to "authenticated";

grant truncate on table "public"."scraper_results" to "authenticated";

grant update on table "public"."scraper_results" to "authenticated";

grant delete on table "public"."scraper_results" to "service_role";

grant insert on table "public"."scraper_results" to "service_role";

grant references on table "public"."scraper_results" to "service_role";

grant select on table "public"."scraper_results" to "service_role";

grant trigger on table "public"."scraper_results" to "service_role";

grant truncate on table "public"."scraper_results" to "service_role";

grant update on table "public"."scraper_results" to "service_role";

grant delete on table "public"."sections" to "anon";

grant insert on table "public"."sections" to "anon";

grant references on table "public"."sections" to "anon";

grant select on table "public"."sections" to "anon";

grant trigger on table "public"."sections" to "anon";

grant truncate on table "public"."sections" to "anon";

grant update on table "public"."sections" to "anon";

grant delete on table "public"."sections" to "authenticated";

grant insert on table "public"."sections" to "authenticated";

grant references on table "public"."sections" to "authenticated";

grant select on table "public"."sections" to "authenticated";

grant trigger on table "public"."sections" to "authenticated";

grant truncate on table "public"."sections" to "authenticated";

grant update on table "public"."sections" to "authenticated";

grant delete on table "public"."sections" to "service_role";

grant insert on table "public"."sections" to "service_role";

grant references on table "public"."sections" to "service_role";

grant select on table "public"."sections" to "service_role";

grant trigger on table "public"."sections" to "service_role";

grant truncate on table "public"."sections" to "service_role";

grant update on table "public"."sections" to "service_role";

grant delete on table "public"."tags_library" to "anon";

grant insert on table "public"."tags_library" to "anon";

grant references on table "public"."tags_library" to "anon";

grant select on table "public"."tags_library" to "anon";

grant trigger on table "public"."tags_library" to "anon";

grant truncate on table "public"."tags_library" to "anon";

grant update on table "public"."tags_library" to "anon";

grant delete on table "public"."tags_library" to "authenticated";

grant insert on table "public"."tags_library" to "authenticated";

grant references on table "public"."tags_library" to "authenticated";

grant select on table "public"."tags_library" to "authenticated";

grant trigger on table "public"."tags_library" to "authenticated";

grant truncate on table "public"."tags_library" to "authenticated";

grant update on table "public"."tags_library" to "authenticated";

grant delete on table "public"."tags_library" to "service_role";

grant insert on table "public"."tags_library" to "service_role";

grant references on table "public"."tags_library" to "service_role";

grant select on table "public"."tags_library" to "service_role";

grant trigger on table "public"."tags_library" to "service_role";

grant truncate on table "public"."tags_library" to "service_role";

grant update on table "public"."tags_library" to "service_role";

create policy "Allow full access to service role for content_blocks"
on "public"."content_blocks"
as permissive
for all
to service_role
using (true)
with check (true);


create policy "Allow read access to all users for content_blocks"
on "public"."content_blocks"
as permissive
for select
to authenticated
using (true);


create policy "Allow full access to service role for pages"
on "public"."pages"
as permissive
for all
to service_role
using (true)
with check (true);


create policy "Allow read access to all users for pages"
on "public"."pages"
as permissive
for select
to authenticated
using (true);


create policy "Enable all access for all users"
on "public"."scraper_results"
as permissive
for all
to authenticated
using (true)
with check (true);


create policy "Allow full access to service role for sections"
on "public"."sections"
as permissive
for all
to service_role
using (true)
with check (true);


create policy "Allow read access to all users for sections"
on "public"."sections"
as permissive
for select
to authenticated
using (true);


create policy "Enable delete for users based on the users id"
on "public"."users"
as restrictive
for delete
to public
using ((( SELECT auth.uid() AS uid) = id));


CREATE TRIGGER update_content_blocks_updated_at BEFORE UPDATE ON public.content_blocks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pages_updated_at BEFORE UPDATE ON public.pages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sections_updated_at BEFORE UPDATE ON public.sections FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


