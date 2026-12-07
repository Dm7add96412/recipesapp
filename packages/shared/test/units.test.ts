import { it, expect } from 'vitest';
import {
  type ConversionInfo, toGrams, convertQuantity, availableUnits, parseAmount, formatAmount, unitLabel, normalizeUnit,
} from '../src/units';

const egg: ConversionInfo = { gramsPerDl: null, portions: [{ key: 'medium', label: { en: 'medium egg', fi: 'keskikokoinen muna' }, grams: 55 }] };
const flour: ConversionInfo = { gramsPerDl: 60, portions: [] };
const none: ConversionInfo = { gramsPerDl: null, portions: [] };

it('converts volume to volume without density', () => {
  expect(convertQuantity({ amount: 2, unit: 'tbsp' }, { unit: 'ml' }, none)).toEqual({ amount: 30, unit: 'ml' });
  expect(convertQuantity({ amount: 1.5, unit: 'dl' }, { unit: 'tsp' }, none)).toEqual({ amount: 30, unit: 'tsp' });
});
it('converts volume to grams only with gramsPerDl', () => {
  expect(toGrams({ amount: 2, unit: 'tbsp' }, flour)).toBe(18);
  expect(toGrams({ amount: 2, unit: 'tbsp' }, none)).toBeNull();
});
it('converts portions to grams', () => {
  expect(toGrams({ amount: 2, unit: 'portion', portionKey: 'medium' }, egg)).toBe(110);
  expect(toGrams({ amount: 1, unit: 'portion', portionKey: 'missing' }, egg)).toBeNull();
});
it('converts kg to g', () => { expect(toGrams({ amount: 0.2, unit: 'kg' }, none)).toBe(200); });
it('converts grams back to a portion and volume', () => {
  expect(convertQuantity({ amount: 110, unit: 'g' }, { unit: 'portion', portionKey: 'medium' }, egg)).toEqual({ amount: 2, unit: 'portion', portionKey: 'medium' });
  expect(convertQuantity({ amount: 30, unit: 'g' }, { unit: 'dl' }, flour)).toEqual({ amount: 0.5, unit: 'dl' });
  expect(convertQuantity({ amount: 30, unit: 'g' }, { unit: 'dl' }, none)).toBeNull();
});
it('offers only reachable units', () => {
  const units = availableUnits({ amount: 2, unit: 'tbsp' }, none).map(u => u.unit);
  expect(units).toEqual(expect.arrayContaining(['tbsp', 'tsp', 'ml', 'dl', 'l']));
  expect(units).not.toContain('g');
  expect(availableUnits({ amount: 2, unit: 'tbsp' }, flour).map(u => u.unit)).toContain('g');
  expect(availableUnits({ amount: 1, unit: 'portion', portionKey: 'medium' }, egg)).toEqual(
    expect.arrayContaining([{ unit: 'portion', portionKey: 'medium' }, { unit: 'g' }, { unit: 'kg' }]));
});
it('parses Finnish and fraction amounts (Review Focus 2)', () => {
  expect(parseAmount('1,5')).toBe(1.5);
  expect(parseAmount('1.5')).toBe(1.5);
  expect(parseAmount('½')).toBe(0.5);
  expect(parseAmount('1/2')).toBe(0.5);
  expect(parseAmount('1 1/2')).toBe(1.5);
  expect(parseAmount('1½')).toBe(1.5);
  expect(parseAmount(' 2 ')).toBe(2);
  expect(parseAmount('abc')).toBeNull();
  expect(parseAmount('')).toBeNull();
  expect(parseAmount('-1')).toBeNull();
  expect(parseAmount('1/0')).toBeNull();
});
it('formats tidily per locale (Review Focus 3)', () => {
  expect(formatAmount(166.666, 'g', 'en')).toBe('167');
  expect(formatAmount(2.25, 'g', 'en')).toBe('2.3');
  expect(formatAmount(0.3333, 'tsp', 'fi')).toBe('0,3');
  expect(formatAmount(1.5, 'dl', 'fi')).toBe('1,5');
  expect(formatAmount(2, 'tbsp', 'en')).toBe('2');
  expect(formatAmount(1250, 'g', 'fi')).toBe('1250');
});
it('labels units per language', () => {
  expect(unitLabel('tsp', 'fi')).toBe('tl');
  expect(unitLabel('tbsp', 'fi')).toBe('rkl');
  expect(unitLabel('tbsp', 'en')).toBe('tbsp');
  expect(unitLabel('portion', 'fi', egg.portions[0])).toBe('keskikokoinen muna');
});
it('normalizes unit aliases and rejects non-metric units', () => {
  expect(normalizeUnit('rkl')).toEqual({ unit: 'tbsp' });
  expect(normalizeUnit('TL')).toEqual({ unit: 'tsp' });
  expect(normalizeUnit('tl.')).toEqual({ unit: 'tsp' });
  expect(normalizeUnit('grammaa')).toEqual({ unit: 'g' });
  expect(normalizeUnit('kpl')).toEqual({ unit: 'portion', hint: 'kpl' });
  expect(normalizeUnit('cup')).toBeNull();
  expect(normalizeUnit('ripaus')).toBeNull();
  expect(normalizeUnit(null)).toBeNull();
});
