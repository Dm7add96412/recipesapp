CREATE TABLE "fineli_syncs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	"fineli_version" text,
	"source_filename" text NOT NULL,
	"counts" jsonb,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "food_groups" (
	"food_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	CONSTRAINT "food_groups_food_id_group_id_pk" PRIMARY KEY("food_id","group_id")
);
--> statement-breakpoint
CREATE TABLE "foods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"fineli_id" integer,
	"name_en" text,
	"name_fi" text,
	"brand" text,
	"kcal" double precision,
	"protein" double precision,
	"carbs" double precision,
	"sugar" double precision,
	"fat" double precision,
	"sat_fat" double precision,
	"fibre" double precision,
	"salt" double precision,
	"grams_per_dl" double precision,
	"grams_per_dl_override" double precision,
	"portions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"portions_override" jsonb,
	"groups_locked" boolean DEFAULT false NOT NULL,
	"retired_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "foods_fineli_id_unique" UNIQUE("fineli_id"),
	CONSTRAINT "foods_source_check" CHECK ("foods"."source" in ('fineli','custom'))
);
--> statement-breakpoint
CREATE TABLE "ingredient_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name_en" text,
	"name_fi" text,
	"fineli_class" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ingredient_groups_fineli_class_unique" UNIQUE("fineli_class")
);
--> statement-breakpoint
CREATE TABLE "recipe_ingredients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipe_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"food_id" uuid NOT NULL,
	"amount" double precision NOT NULL,
	"unit" text NOT NULL,
	"portion_key" text,
	"grams" double precision,
	"note" jsonb
);
--> statement-breakpoint
CREATE TABLE "recipe_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipe_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"text" jsonb NOT NULL,
	"timer_minutes" integer
);
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" jsonb NOT NULL,
	"intro" jsonb,
	"notes" jsonb,
	"servings" integer NOT NULL,
	"total_minutes" integer NOT NULL,
	"active_minutes" integer,
	"chill_minutes" integer DEFAULT 0 NOT NULL,
	"equipment" text[] DEFAULT '{}'::text[] NOT NULL,
	"category" text NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"kcal" double precision,
	"protein" double precision,
	"carbs" double precision,
	"sugar" double precision,
	"fat" double precision,
	"sat_fat" double precision,
	"fibre" double precision,
	"salt" double precision,
	"nutrition_incomplete" text[] DEFAULT '{}'::text[] NOT NULL,
	"nutrition_missing" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"missing_langs" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "food_groups" ADD CONSTRAINT "food_groups_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_groups" ADD CONSTRAINT "food_groups_group_id_ingredient_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."ingredient_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_steps" ADD CONSTRAINT "recipe_steps_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "food_groups_group_idx" ON "food_groups" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "recipe_ingredients_recipe_idx" ON "recipe_ingredients" USING btree ("recipe_id");--> statement-breakpoint
CREATE INDEX "recipe_ingredients_food_idx" ON "recipe_ingredients" USING btree ("food_id");--> statement-breakpoint
CREATE INDEX "recipe_steps_recipe_idx" ON "recipe_steps" USING btree ("recipe_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recipes_slug_idx" ON "recipes" USING btree ("slug");