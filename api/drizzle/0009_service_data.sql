CREATE TABLE "copies_sillage" (
	"slug" text PRIMARY KEY NOT NULL,
	"resultat" jsonb NOT NULL,
	"recue_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analyses" ADD COLUMN "etat" text DEFAULT 'recue' NOT NULL;--> statement-breakpoint
ALTER TABLE "analyses" ADD COLUMN "provenance" text DEFAULT 'simulee' NOT NULL;--> statement-breakpoint
ALTER TABLE "analyses" ADD COLUMN "erreur" text;