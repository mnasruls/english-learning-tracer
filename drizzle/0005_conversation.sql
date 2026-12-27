CREATE TABLE "conversations" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "conversations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"level" text NOT NULL,
	"title" text NOT NULL,
	"correction_mode" text NOT NULL,
	"system" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"error" text,
	"check_started_at" timestamp with time zone,
	"reply_started_at" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "messages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"conversation_id" integer NOT NULL,
	"role" text NOT NULL,
	"text" text NOT NULL,
	"content" jsonb,
	"input_mode" text DEFAULT 'text' NOT NULL,
	"pronunciation" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "conversation_id" integer;--> statement-breakpoint
ALTER TABLE "pronunciation_results" ADD COLUMN "conversation_id" integer;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_user_idx" ON "conversations" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "messages" USING btree ("conversation_id","id");--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pronunciation_results" ADD CONSTRAINT "pronunciation_results_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_conversation_id_unique" UNIQUE("conversation_id");--> statement-breakpoint
ALTER TABLE "pronunciation_results" ADD CONSTRAINT "pronunciation_results_conversation_id_unique" UNIQUE("conversation_id");--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_one_source" CHECK (num_nonnulls("assessments"."attempt_id", "assessments"."conversation_id") = 1);--> statement-breakpoint
ALTER TABLE "pronunciation_results" ADD CONSTRAINT "pronunciation_results_one_source" CHECK (num_nonnulls("pronunciation_results"."attempt_id", "pronunciation_results"."conversation_id") = 1);