CREATE TABLE "copies_donnees" (
	"cle" text PRIMARY KEY NOT NULL,
	"valeur" jsonb NOT NULL,
	"recue_le" timestamp with time zone DEFAULT now() NOT NULL
);
