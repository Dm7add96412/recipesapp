import { it, expect } from 'vitest';
import { toFilterQuery, fromFilterQuery } from '../src/schemas/filter';

const uuidA = crypto.randomUUID();
const uuidB = crypto.randomUUID();

it('round-trips filters through the query string', () => {
  const f = { kcalMax: 300, noCooking: true, excludeGroups: [uuidA, uuidB], q: 'mustikka' };
  expect(fromFilterQuery(toFilterQuery(f))).toEqual(f);
});
it('omits empty values', () => {
  expect(toFilterQuery({ q: '', equipment: [] }).toString()).toBe('');
});
it('drops invalid filter values', () => {
  expect(fromFilterQuery({ kcalMax: 'lots', equipment: 'oven,spaceship' })).toEqual({ equipment: ['oven'] });
});
it('parses booleans and numbers from strings', () => {
  expect(fromFilterQuery({ noCooking: '1', maxChillMinutes: '60', proteinMin: '12.5' })).toEqual({ noCooking: true, maxChillMinutes: 60, proteinMin: 12.5 });
});
