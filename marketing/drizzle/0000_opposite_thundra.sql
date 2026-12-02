CREATE TYPE "public"."change_source" AS ENUM('coding_agent', 'manual');--> statement-breakpoint
CREATE TYPE "public"."change_type" AS ENUM('title', 'meta_description', 'headings', 'content', 'internal_links', 'schema_markup', 'images_alt', 'page_speed', 'canonical', 'redirect', 'sitemap', 'cta', 'layout', 'form', 'other');--> statement-breakpoint
CREATE TYPE "public"."linkedin_file_kind" AS ENUM('content', 'followers', 'visitors');--> statement-breakpoint
CREATE TYPE "public"."opportunity_category" AS ENUM('seo', 'cro', 'content', 'technical');--> statement-breakpoint
CREATE TYPE "public"."opportunity_source" AS ENUM('rule', 'skill', 'manual');--> statement-breakpoint
CREATE TYPE "public"."opportunity_status" AS ENUM('idea', 'planned', 'in_progress', 'shipped', 'measured', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."skill_run_status" AS ENUM('running', 'completed', 'failed', 'stopped', 'interrupted');--> statement-breakpoint
CREATE TYPE "public"."target_metric" AS ENUM('clicks', 'ctr', 'position', 'conversion_rate', 'other');--> statement-breakpoint
CREATE TABLE "linkedin_audience" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "linkedin_file_kind" NOT NULL,
	"dimension" text NOT NULL,
	"name" text NOT NULL,
	"value" integer NOT NULL,
	"upload_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linkedin_daily" (
	"day" date PRIMARY KEY NOT NULL,
	"impressions" integer,
	"unique_impressions" integer,
	"clicks" integer,
	"reactions" integer,
	"comments" integer,
	"reposts" integer,
	"content_upload_id" uuid,
	"new_followers" integer,
	"followers_upload_id" uuid,
	"page_views" integer,
	"unique_visitors" integer,
	"visitors_upload_id" uuid
);
--> statement-breakpoint
CREATE TABLE "linkedin_follower_totals" (
	"day" date PRIMARY KEY NOT NULL,
	"total" integer NOT NULL,
	"entered_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linkedin_posts" (
	"link" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"posted_by" text,
	"created_day" date NOT NULL,
	"content_type" text,
	"impressions" integer,
	"views" integer,
	"clicks" integer,
	"likes" integer,
	"comments" integer,
	"reposts" integer,
	"follows" integer,
	"as_of" date NOT NULL,
	"upload_id" uuid
);
--> statement-breakpoint
CREATE TABLE "linkedin_uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" "linkedin_file_kind" NOT NULL,
	"file_name" text NOT NULL,
	"coverage_start" date NOT NULL,
	"coverage_end" date NOT NULL,
	"days_imported" integer NOT NULL,
	"days_replaced" integer NOT NULL,
	"posts_imported" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opportunities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"page_path" text,
	"category" "opportunity_category" NOT NULL,
	"title" text NOT NULL,
	"hypothesis" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"source" "opportunity_source" NOT NULL,
	"impact" integer NOT NULL,
	"confidence" integer NOT NULL,
	"ease" integer NOT NULL,
	"score" integer NOT NULL,
	"status" "opportunity_status" DEFAULT 'idea' NOT NULL,
	"status_reason" text,
	"seo_change_ids" uuid[] DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seo_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shipped_at" timestamp with time zone NOT NULL,
	"page_path" text NOT NULL,
	"change_type" "change_type" NOT NULL,
	"summary" text NOT NULL,
	"before" text,
	"after" text,
	"hypothesis" text,
	"target_metric" "target_metric" NOT NULL,
	"commit_sha" text,
	"pr_url" text,
	"source" "change_source" DEFAULT 'coding_agent' NOT NULL,
	"opportunity_id" uuid
);
--> statement-breakpoint
CREATE TABLE "skill_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"skill_id" text NOT NULL,
	"requested_by" text DEFAULT 'anonymous' NOT NULL,
	"inputs" jsonb NOT NULL,
	"status" "skill_run_status" DEFAULT 'running' NOT NULL,
	"error" text,
	"transcript" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"output" text,
	"stats" jsonb,
	"session_path" text,
	"cover" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
