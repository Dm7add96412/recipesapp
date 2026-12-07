import { it, expect, beforeAll, afterAll } from 'vitest';
import { recipeInputSchema, type RecipeFilter, toFilterQuery } from '@recipes/shared';
import { createTestContext, makeFood, client, type TestContext } from './helpers';
import { saveRecipe } from '../src/services/recipes';
import { createGroup } from '../src/services/groups';
import { setFoodGroups } from '../src/services/foods';

let ctx: TestContext; let anon: ReturnType<typeof client>;
let milk: string; let egg: string; let flour: string; let dairy: string; let eggGroup: string;

const save = (over: Record<string, unknown>) => saveRecipe(ctx.db, recipeInputSchema.parse({
  servings: 1, totalMinutes: 10, equipment: [], category: 'snack', steps: [{ text: { en: 'Go.' } }], ...over,
}));

beforeAll(async () => {
  ctx = await createTestContext(); anon = client(ctx.app);
  milk = (await makeFood(ctx.db, { nameFi: 'Maito', kcal: 250, protein: 3, carbs: 5 })).id;
  egg = (await makeFood(ctx.db, { nameFi: 'Kananmuna', kcal: 300, protein: 12, carbs: 1 })).id;
  flour = (await makeFood(ctx.db, { nameFi: 'Jauho', gramsPerDl: null })).id;
  dairy = (await createGroup(ctx.db, { name: { en: 'Dairy' } })).id;
  eggGroup = (await createGroup(ctx.db, { name: { en: 'Egg' } })).id;
  await setFoodGroups(ctx.db, milk, [dairy]);
  await setFoodGroups(ctx.db, egg, [eggGroup]);
  await save({ title: { en: 'Overnight oats' }, chillMinutes: 480, totalMinutes: 5, ingredients: [{ foodId: milk, amount: 100, unit: 'g' }] });
  await save({ title: { en: 'Omelette' }, equipment: ['stovetop'], ingredients: [{ foodId: egg, amount: 100, unit: 'g' }] });
  await save({ title: { en: 'Mystery bake' }, equipment: ['oven'], totalMinutes: 60,
    ingredients: [{ foodId: flour, amount: 2, unit: 'dl' }, { foodId: egg, amount: 50, unit: 'g' }] });
});
afterAll(async () => { await ctx.close(); });

const list = async (f: RecipeFilter) => (await anon.getJson(`/api/recipes?${toFilterQuery(f)}`)).recipes as any[];
const titles = (rs: any[]) => rs.map((r) => r.title.en);

it('lists all recipes ordered by title with summaries', async () => {
  const all = await list({});
  expect(titles(all)).toEqual(['Mystery bake', 'Omelette', 'Overnight oats']);
  expect(all[1]).toMatchObject({ slug: 'omelette', perServing: { kcal: 300, protein: 12, carbs: 1 }, incomplete: [], equipment: ['stovetop'] });
  expect(all[0].incomplete).toContain('kcal');
});
it('filters by max kcal and skips incomplete recipes', async () => {
  expect(titles(await list({ kcalMax: 400 }))).toEqual(['Omelette', 'Overnight oats']);
  expect(titles(await list({ kcalMin: 260 }))).toEqual(['Omelette']);
});
it('filters by protein range', async () => {
  expect(titles(await list({ proteinMin: 10 }))).toEqual(['Omelette']);
});
it('no cooking means empty equipment', async () => { expect(titles(await list({ noCooking: true }))).toEqual(['Overnight oats']); });
it('equipment is any-of, and combines with noCooking as OR', async () => {
  expect(titles(await list({ equipment: ['oven', 'stovetop'] }))).toEqual(['Mystery bake', 'Omelette']);
  expect(titles(await list({ equipment: ['stovetop'], noCooking: true }))).toEqual(['Omelette', 'Overnight oats']);
});
it('excludes by group (no egg)', async () => {
  expect(titles(await list({ excludeGroups: [eggGroup] }))).toEqual(['Overnight oats']);
});
it('excludes by food', async () => {
  expect(titles(await list({ excludeFoods: [milk] }))).toEqual(['Mystery bake', 'Omelette']);
});
it('includes require all listed foods', async () => {
  expect(await list({ includeFoods: [milk, egg] })).toEqual([]);
  expect(titles(await list({ includeFoods: [milk] }))).toEqual(['Overnight oats']);
  expect(titles(await list({ includeGroups: [eggGroup] }))).toEqual(['Mystery bake', 'Omelette']);
});
it('max chill time and max total time', async () => {
  expect(titles(await list({ maxChillMinutes: 60 }))).not.toContain('Overnight oats');
  expect(titles(await list({ maxTotalMinutes: 10 }))).toEqual(['Omelette', 'Overnight oats']);
});
it('title search ignores ä/ö and case', async () => {
  await save({ title: { fi: 'Mustikkapiirakka' }, ingredients: [{ foodId: milk, amount: 10, unit: 'g' }] });
  expect((await list({ q: 'MUSTIKKAPIIRAKKA' })).map((r) => r.title.fi)).toEqual(['Mustikkapiirakka']);
  expect((await list({ q: 'piirakka' })).length).toBe(1);
  expect(await list({ q: 'pïirakka' })).toHaveLength(1);
});
