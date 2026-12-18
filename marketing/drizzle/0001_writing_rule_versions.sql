CREATE TABLE "writing_rule_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"doc_id" text NOT NULL,
	"body" text NOT NULL,
	"note" text,
	"saved_by" text NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "writing_rule_versions_doc_idx" ON "writing_rule_versions" USING btree ("doc_id","saved_at" DESC NULLS LAST);