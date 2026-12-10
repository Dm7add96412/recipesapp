import { it, expect } from 'vitest';
import { buildImportPrompt, buildTranslationPrompt, parseTranslationResponse, applyRecipeTexts, extractRecipeTexts } from '../src/prompts';

it('import prompt asks for both languages and metric units only', () => {
  const p = buildImportPrompt();
  expect(p).toMatch(/"en"/); expect(p).toMatch(/"fi"/);
  for (const u of ['g', 'dl', 'tsp', 'tbsp']) expect(p).toContain(u);
  expect(p).toMatch(/do not include nutrition/i);
  expect(p).toMatch(/cups, ounces and other non-metric units are not allowed/i);
  const example = p.slice(p.indexOf('{'), p.lastIndexOf('}') + 1);
  expect(example).not.toMatch(/\b(cups?|oz|ounces?|lbs?|pounds?)\b/i);
  expect(() => JSON.parse(example)).not.toThrow();
});
it('import prompt asks for the number of an approximate amount, with the wording in the note', () => {
  expect(buildImportPrompt()).toMatch(/approximate amount \("alle 0,5 tl"/i);
});
it('import prompt asks for a JSON array when there are several recipes', () => {
  const p = buildImportPrompt();
  expect(p).toMatch(/several recipes/i);
  expect(p).toMatch(/JSON array/);
});
it('translation prompt embeds the texts', () => {
  const p = buildTranslationPrompt({ title: { en: 'Pancakes' }, steps: [{ fi: 'Sekoita.' }], ingredientNotes: [null] });
  expect(p).toContain('Pancakes'); expect(p).toContain('Sekoita.');
});
it('extractRecipeTexts collects all texts', () => {
  const t = extractRecipeTexts({ title: { en: 'A' }, intro: undefined, notes: { fi: 'N' }, steps: [{ text: { en: 'S' } }],
    ingredients: [{ note: { en: 'cold' } }, {}] } as never);
  expect(t).toEqual({ title: { en: 'A' }, notes: { fi: 'N' }, steps: [{ en: 'S' }], ingredientNotes: [{ en: 'cold' }, null] });
});
it('applyRecipeTexts fills only empty languages unless overwrite', () => {
  const r = { title: { en: 'Pancakes' }, steps: [{ text: { fi: 'Sekoita.' } }], ingredients: [], intro: undefined, notes: undefined };
  const t = { title: { en: 'X', fi: 'Lätyt' }, steps: [{ en: 'Mix.', fi: 'Y' }], ingredientNotes: [] };
  const out = applyRecipeTexts(r, t, { overwrite: false });
  expect(out.title).toEqual({ en: 'Pancakes', fi: 'Lätyt' });
  expect(out.steps[0]!.text).toEqual({ en: 'Mix.', fi: 'Sekoita.' });
  expect(applyRecipeTexts(r, t, { overwrite: true }).title).toEqual({ en: 'X', fi: 'Lätyt' });
});
it('rejects a translation with the wrong number of steps', () => {
  const r = parseTranslationResponse('{"title":{"en":"a","fi":"b"},"steps":[],"ingredientNotes":[]}', { steps: 2, ingredients: 0 });
  expect(r.ok).toBe(false);
});
it('accepts a well-formed translation', () => {
  const r = parseTranslationResponse('```json\n{"title":{"en":"a","fi":"b"},"steps":[{"en":"x","fi":"y"}],"ingredientNotes":[null]}\n```', { steps: 1, ingredients: 1 });
  expect(r.ok).toBe(true);
});
