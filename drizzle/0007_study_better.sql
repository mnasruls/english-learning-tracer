CREATE TABLE "explanations" (
	"key" text PRIMARY KEY NOT NULL,
	"explanation" jsonb NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "revises" integer;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_revises_attempts_id_fk" FOREIGN KEY ("revises") REFERENCES "public"."attempts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempts_revises_idx" ON "attempts" USING btree ("revises");