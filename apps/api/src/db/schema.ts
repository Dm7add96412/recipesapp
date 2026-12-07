import { sql } from 'drizzle-orm';
import {
  pgTable, uuid, text, integer, doublePrecision, jsonb, boolean, timestamp, primaryKey, index, check, uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { LocalizedText, Portion, MissingLine, SyncCounts } from '@recipes/shared';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};
const nutrients = (suffix = '') => ({
  kcal: doublePrecision(`kcal${suffix}`),
  protein: doublePrecision(`protein${suffix}`),
  carbs: doublePrecision(`carbs${suffix}`),
  sugar: doublePrecision(`sugar${suffix}`),
  fat: doublePrecision(`fat${suffix}`),
  satFat: doublePrecision(`sat_fat${suffix}`),
  fibre: doublePrecision(`fibre${suffix}`),
  salt: doublePrecision(`salt${suffix}`),
});

export const foods = pgTable('foods', {
  id: uuid('id').primaryKey().defaultRandom(),
  source: text('source', { enum: ['fineli', 'custom'] }).notNull(),
  fineliId: integer('fineli_id').unique(),
  nameEn: text('name_en'),
  nameFi: text('name_fi'),
  brand: text('brand'),
  ...nutrients(),
  gramsPerDl: doublePrecision('grams_per_dl'),
  gramsPerDlOverride: doublePrecision('grams_per_dl_override'),
  portions: jsonb('portions').$type<Portion[]>().notNull().default([]),
  portionsOverride: jsonb('portions_override').$type<Portion[] | null>(),
  groupsLocked: boolean('groups_locked').notNull().default(false),
  retiredAt: timestamp('retired_at', { withTimezone: true }),
  ...timestamps,
}, (t) => [check('foods_source_check', sql`${t.source} in ('fineli','custom')`)]);

export const ingredientGroups = pgTable('ingredient_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  nameEn: text('name_en'),
  nameFi: text('name_fi'),
  fineliClass: text('fineli_class').unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const foodGroups = pgTable('food_groups', {
  foodId: uuid('food_id').notNull().references(() => foods.id, { onDelete: 'cascade' }),
  groupId: uuid('group_id').notNull().references(() => ingredientGroups.id, { onDelete: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.foodId, t.groupId] }), index('food_groups_group_idx').on(t.groupId)]);

export const recipes = pgTable('recipes', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull(),
  title: jsonb('title').$type<LocalizedText>().notNull(),
  intro: jsonb('intro').$type<LocalizedText | null>(),
  notes: jsonb('notes').$type<LocalizedText | null>(),
  servings: integer('servings').notNull(),
  totalMinutes: integer('total_minutes').notNull(),
  activeMinutes: integer('active_minutes'),
  chillMinutes: integer('chill_minutes').notNull().default(0),
  equipment: text('equipment').array().notNull().default(sql`'{}'::text[]`),
  category: text('category').notNull(),
  tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
  ...nutrients(),
  nutritionIncomplete: text('nutrition_incomplete').array().notNull().default(sql`'{}'::text[]`),
  nutritionMissing: jsonb('nutrition_missing').$type<MissingLine[]>().notNull().default([]),
  missingLangs: text('missing_langs').array().notNull().default(sql`'{}'::text[]`),
  ...timestamps,
}, (t) => [uniqueIndex('recipes_slug_idx').on(t.slug)]);

export const recipeIngredients = pgTable('recipe_ingredients', {
  id: uuid('id').primaryKey().defaultRandom(),
  recipeId: uuid('recipe_id').notNull().references(() => recipes.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  foodId: uuid('food_id').notNull().references(() => foods.id, { onDelete: 'restrict' }),
  amount: doublePrecision('amount').notNull(),
  unit: text('unit').notNull(),
  portionKey: text('portion_key'),
  grams: doublePrecision('grams'),
  note: jsonb('note').$type<LocalizedText | null>(),
}, (t) => [index('recipe_ingredients_recipe_idx').on(t.recipeId), index('recipe_ingredients_food_idx').on(t.foodId)]);

export const recipeSteps = pgTable('recipe_steps', {
  id: uuid('id').primaryKey().defaultRandom(),
  recipeId: uuid('recipe_id').notNull().references(() => recipes.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  text: jsonb('text').$type<LocalizedText>().notNull(),
  timerMinutes: integer('timer_minutes'),
}, (t) => [index('recipe_steps_recipe_idx').on(t.recipeId)]);

export const fineliSyncs = pgTable('fineli_syncs', {
  id: uuid('id').primaryKey().defaultRandom(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  status: text('status', { enum: ['running', 'succeeded', 'failed'] }).notNull(),
  fineliVersion: text('fineli_version'),
  sourceFilename: text('source_filename').notNull(),
  counts: jsonb('counts').$type<SyncCounts | null>(),
  error: text('error'),
});
export * from './auth-schema';
