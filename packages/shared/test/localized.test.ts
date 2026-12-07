import { describe, it, expect } from 'vitest';
import { localizedTextSchema, optionalLocalizedTextSchema, pickText, missingLangs } from '../src/localized';

describe('localizedTextSchema', () => {
  it('trims and drops empty languages', () => {
    expect(localizedTextSchema.parse({ en: '  Pancakes ', fi: '  ' })).toEqual({ en: 'Pancakes' });
  });
  it('rejects when both languages are empty', () => {
    expect(localizedTextSchema.safeParse({ en: '', fi: ' ' }).success).toBe(false);
  });
});

describe('optionalLocalizedTextSchema', () => {
  it('turns an all-empty value into undefined', () => {
    expect(optionalLocalizedTextSchema.parse({ en: ' ', fi: '' })).toBeUndefined();
    expect(optionalLocalizedTextSchema.parse(undefined)).toBeUndefined();
  });
  it('keeps a filled language', () => {
    expect(optionalLocalizedTextSchema.parse({ fi: 'Hei' })).toEqual({ fi: 'Hei' });
  });
});

describe('pickText', () => {
  it('returns the requested language', () => {
    expect(pickText({ en: 'Egg', fi: 'Kananmuna' }, 'fi')).toEqual({ text: 'Kananmuna', lang: 'fi', isFallback: false });
  });
  it('falls back to the other language and says so', () => {
    expect(pickText({ fi: 'Kananmuna' }, 'en')).toEqual({ text: 'Kananmuna', lang: 'fi', isFallback: true });
  });
  it('returns null for undefined', () => {
    expect(pickText(undefined, 'en')).toBeNull();
  });
});

describe('missingLangs', () => {
  it('lists languages without text', () => {
    expect(missingLangs({ en: 'Egg' })).toEqual(['fi']);
    expect(missingLangs({ en: 'Egg', fi: 'Muna' })).toEqual([]);
  });
});
