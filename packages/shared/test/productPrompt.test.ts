import { describe, it, expect } from 'vitest';
import { buildProductPrompt, parseProductReply } from '../src/productPrompt';

const reply = `Here you go:
\`\`\`json
{
  "name": { "en": "Protein pudding, vanilla", "fi": "Proteiinivanukas, vanilja" },
  "brand": "Valio Profeel",
  "per100g": { "kcal": 72, "protein": "10,0", "carbs": 5.2, "sugar": 4.1, "fat": 1.2, "satFat": 0.8, "fibre": null, "salt": 0.15 },
  "gramsPerDl": null,
  "portions": [{ "label": { "en": "1 cup", "fi": "1 purkki" }, "grams": 200 }]
}
\`\`\`
Values are per 100 g.`;

describe('parseProductReply', () => {
  it('reads a chat reply with surrounding text and a code fence', () => {
    const r = parseProductReply(reply);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.product.name).toEqual({ en: 'Protein pudding, vanilla', fi: 'Proteiinivanukas, vanilja' });
    expect(r.product.brand).toBe('Valio Profeel');
    expect(r.product.per100g).toMatchObject({ kcal: 72, protein: 10, carbs: 5.2, salt: 0.15 });
    expect(r.product.per100g).not.toHaveProperty('fibre');
    expect(r.product).not.toHaveProperty('gramsPerDl');
    expect(r.product.portions).toEqual([{ label: { en: '1 cup', fi: '1 purkki' }, grams: 200 }]);
  });

  it('leaves missing nutrients out, never 0', () => {
    const r = parseProductReply('{"name":{"en":"Oat drink"},"per100g":{"kcal":45,"protein":1,"carbs":6.5,"fat":1.5,"salt":null}}');
    expect(r.ok && r.product.per100g).toEqual({ kcal: 45, protein: 1, carbs: 6.5, fat: 1.5 });
    expect(r.ok && r.product.brand).toBeUndefined();
    expect(r.ok && r.product.portions).toBeUndefined();
  });

  it('rejects missing JSON, negative values and a missing name with readable errors', () => {
    expect(parseProductReply('sorry, I cannot read that label')).toEqual({ ok: false, errors: ['No JSON found in the text.'] });
    const bad = parseProductReply('{"name":{},"per100g":{"kcal":-5}}');
    expect(bad.ok).toBe(false);
    expect(!bad.ok && bad.errors.join('\n')).toMatch(/name/);
    expect(!bad.ok && bad.errors.join('\n')).toMatch(/kcal/);
  });

  it('treats null or empty gramsPerDl and portions as not given', () => {
    const r = parseProductReply('{"name":{"en":"Bar"},"per100g":{},"gramsPerDl":null,"portions":[]}');
    expect(r.ok).toBe(true);
    expect(r.ok && r.product).not.toHaveProperty('gramsPerDl');
    expect(r.ok && r.product).not.toHaveProperty('portions');
  });

  it('tolerates small slips: empty brand, null language, 0 g/dl', () => {
    const r = parseProductReply('{"name":{"en":"Granola","fi":null},"brand":"","per100g":{"kcal":450},"gramsPerDl":0,'
      + '"portions":[{"label":{"en":"1 bowl","fi":""},"grams":50}]}');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.product.name).toEqual({ en: 'Granola' });
    expect(r.product).not.toHaveProperty('brand');
    expect(r.product).not.toHaveProperty('gramsPerDl');
    expect(r.product.portions).toEqual([{ label: { en: '1 bowl' }, grams: 50 }]);
  });

  it('rejects junk number text instead of saving NaN', () => {
    const r = parseProductReply('{"name":{"en":"X"},"per100g":{"kcal":"lots"}}');
    expect(r.ok).toBe(false);
  });
});

describe('buildProductPrompt', () => {
  it('spells out the rules and its example parses', () => {
    const p = buildProductPrompt();
    expect(p).toMatch(/per 100 g/);
    expect(p).toMatch(/kcal/);
    expect(p).toMatch(/sodium × 2\.5/);
    expect(p).toMatch(/null/);
    expect(p).toMatch(/never 0/i);
    expect(parseProductReply(p).ok).toBe(true);
  });
});
