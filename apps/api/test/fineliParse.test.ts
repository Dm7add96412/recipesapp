import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { unzipSync, zipSync } from 'fflate';
import { parseFineliZip, sentenceCase } from '../src/fineli/parse';

const fixturePath = fileURLToPath(new URL('./fixtures/fineli/fineli-fixture.zip', import.meta.url));
const fixture = readFileSync(fixturePath);
const ds = parseFineliZip(fixture);
const byId = (id: number) => ds.foods.find((f) => f.fineliId === id)!;

it('reads the release version', () => { expect(ds.version).toBe('20.0'); });
it('imports only basic foods (FOODTYPE = FOOD), never dishes', () => {
  expect(ds.foods.map((f) => f.fineliId).sort((a, b) => a - b)).toEqual([1, 69, 379, 442, 858, 11155]);
});
it('converts upper-case names to sentence case', () => {
  expect(byId(442).nameFi).toBe('Mustikka, metsämustikka');
  expect(byId(11155).nameFi).toBe('Raejuusto, rasvaa 2-5 %, VL');
  expect(byId(858).nameEn).toBe('Egg without shell');
  expect(sentenceCase('MAITO, LISÄTTY D-VITAMIINI, UHT')).toBe('Maito, lisätty D-vitamiini, UHT');
});
it('keeps ä/ö intact and parses decimal commas (Review Focus 1)', () => {
  expect(ds.foods.some((f) => /[äö]/.test(f.nameFi))).toBe(true);
  expect(ds.foods.every((f) => !/�|Ã/.test(f.nameFi))).toBe(true);
  expect(byId(442).per100g.fat).toBe(1.059);
  expect(byId(379).per100g.satFat).toBe(4.0753);
});
it('converts energy to kcal and sodium chloride to grams', () => {
  expect(byId(858).per100g.kcal).toBe(134.2); // 561,35 kJ / 4.184
  expect(byId(858).per100g.salt).toBe(0.281); // 281,35 mg
  expect(byId(858).per100g.protein).toBe(12.61);
});
it('missing values are null, not 0', () => {
  expect(byId(69).per100g.satFat).toBeNull();
  expect(byId(1).per100g.fat).toBe(0);
});
it('maps portions and gramsPerDl', () => {
  expect(byId(858).portions).toEqual([{ key: 'medium', label: { en: 'medium-sized piece', fi: 'keskikokoinen (kpl)' }, grams: 55 }]);
  expect(byId(858).gramsPerDl).toBeNull();
  expect(byId(442).gramsPerDl).toBe(60);
  expect(byId(1).portions.map((p) => p.key)).toEqual(['small', 'medium', 'large']);
});
it('uses the ingredient class and lists classes with names', () => {
  expect(byId(858).classCode).toBe('EGG');
  expect(ds.classes.find((c) => c.code === 'EGG')).toEqual({ code: 'EGG', nameFi: 'Kananmunat', nameEn: 'Chicken eggs' });
});
it('reports a missing file clearly', () => {
  const files = unzipSync(fixture);
  delete files['food.csv'];
  expect(() => parseFineliZip(zipSync(files))).toThrow(/food\.csv/);
});
it('rejects something that is not a zip', () => {
  expect(() => parseFineliZip(new Uint8Array([1, 2, 3]))).toThrow(/zip/i);
});
