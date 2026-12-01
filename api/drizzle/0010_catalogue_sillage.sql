CREATE TABLE "catalogue_sillage" (
	"slug" text PRIMARY KEY NOT NULL,
	"resume" jsonb NOT NULL,
	"fiche" jsonb,
	"recue_le" timestamp with time zone DEFAULT now() NOT NULL
);
