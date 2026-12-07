import { unzipSync } from 'fflate';
import Papa from 'papaparse';
import type { Per100g, Portion } from '@recipes/shared';

export interface FineliFood {
  fineliId: number; nameFi: string; nameEn: string | null; classCode: string | null;
  per100g: Per100g; gramsPerDl: number | null; portions: Portion[];
}
export interface FineliClass { code: string; nameFi: string; nameEn: string | null }
export interface FineliDataset { version: string | null; foods: FineliFood[]; classes: FineliClass[] }

export class FineliFormatError extends Error {}

const REQUIRED = [
  'food.csv', 'foodname_FI.csv', 'foodname_EN.csv', 'component_value.csv', 'foodaddunit.csv',
  'foodunit_FI.csv', 'foodunit_EN.csv', 'igclass_FI.csv', 'igclass_EN.csv',
] as const;

/** EUFDNAME code → our nutrient, with unit conversion. See FORMAT.md. */
const NUTRIENT_CODES: Record<string, { key: keyof Per100g; convert: (v: number) => number }> = {
  ENERC: { key: 'kcal', convert: (kj) => Math.round((kj / 4.184) * 10) / 10 },
  PROT: { key: 'protein', convert: (v) => v },
  CHOAVL: { key: 'carbs', convert: (v) => v },
  SUGAR: { key: 'sugar', convert: (v) => v },
  FAT: { key: 'fat', convert: (v) => v },
  FASAT: { key: 'satFat', convert: (v) => v },
  FIBC: { key: 'fibre', convert: (v) => v },
  NACL: { key: 'salt', convert: (mg) => Math.round(mg) / 1000 },
};
const PORTION_UNITS: Record<string, string> = { KPL_S: 'small', KPL_M: 'medium', KPL_L: 'large', KPL_VALM: 'manufacturer' };
const ML_UNITS: Record<string, number> = { DL: 100, RKL: 15, TL: 5 };

const KEEP_UPPER = new Set(['VL', 'UG', 'UHT', 'ARC', 'AB', 'FX', 'HP', 'HK']);

export function sentenceCase(upper: string): string {
  const lowered = upper.replace(/[A-Za-zÀ-ÿ]+/g, (w, offset: number) => {
    if (KEEP_UPPER.has(w) || (w.length === 1 && upper[offset + 1] === '-')) return w;
    return w.toLowerCase();
  });
  return lowered.charAt(0).toUpperCase() + lowered.slice(1);
}

const num = (s: string | undefined): number | null => {
  if (s === undefined || s.trim() === '') return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export function parseFineliZip(zip: Uint8Array): FineliDataset {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zip);
  } catch {
    throw new FineliFormatError('The file is not a valid zip package.');
  }
  const missing = REQUIRED.filter((f) => !files[f]);
  if (missing.length) throw new FineliFormatError(`The Fineli package is missing: ${missing.join(', ')}`);

  const latin1 = new TextDecoder('latin1');
  const text = (name: string) => latin1.decode(files[name]!);
  const rows = (name: string, columns: string[]): Record<string, string>[] => {
    const parsed = Papa.parse<Record<string, string>>(text(name), { delimiter: ';', header: true, skipEmptyLines: true });
    const fields = parsed.meta.fields ?? [];
    const absent = columns.filter((c) => !fields.includes(c));
    if (absent.length) throw new FineliFormatError(`${name} is missing columns: ${absent.join(', ')}`);
    return parsed.data;
  };
  const labels = (fiFile: string, enFile: string) => {
    const fi = new Map(rows(fiFile, ['THSCODE', 'DESCRIPT']).map((r) => [r.THSCODE!, r.DESCRIPT!]));
    const en = new Map(rows(enFile, ['THSCODE', 'DESCRIPT']).map((r) => [r.THSCODE!, r.DESCRIPT!]));
    return { fi, en };
  };

  const basic = rows('food.csv', ['FOODID', 'FOODNAME', 'FOODTYPE', 'IGCLASS']).filter((r) => r.FOODTYPE === 'FOOD');
  const namesFi = new Map(rows('foodname_FI.csv', ['FOODID', 'FOODNAME']).map((r) => [r.FOODID!, r.FOODNAME!]));
  const namesEn = new Map(rows('foodname_EN.csv', ['FOODID', 'FOODNAME']).map((r) => [r.FOODID!, r.FOODNAME!]));

  const values = new Map<string, Partial<Record<keyof Per100g, number>>>();
  for (const r of rows('component_value.csv', ['FOODID', 'EUFDNAME', 'BESTLOC'])) {
    const def = NUTRIENT_CODES[r.EUFDNAME!];
    const v = num(r.BESTLOC);
    if (!def || v === null) continue;
    const m = values.get(r.FOODID!) ?? {};
    m[def.key] = def.convert(v);
    values.set(r.FOODID!, m);
  }

  const units = labels('foodunit_FI.csv', 'foodunit_EN.csv');
  const addUnits = new Map<string, Array<{ unit: string; grams: number }>>();
  for (const r of rows('foodaddunit.csv', ['FOODID', 'FOODUNIT', 'MASS'])) {
    const g = num(r.MASS);
    if (g === null || g <= 0) continue;
    const list = addUnits.get(r.FOODID!) ?? [];
    list.push({ unit: r.FOODUNIT!, grams: g });
    addUnits.set(r.FOODID!, list);
  }

  const foods: FineliFood[] = basic.map((r) => {
    const id = r.FOODID!;
    const v = values.get(id) ?? {};
    const per100g: Per100g = {
      kcal: v.kcal ?? null, protein: v.protein ?? null, carbs: v.carbs ?? null, sugar: v.sugar ?? null,
      fat: v.fat ?? null, satFat: v.satFat ?? null, fibre: v.fibre ?? null, salt: v.salt ?? null,
    };
    const au = addUnits.get(id) ?? [];
    let gramsPerDl: number | null = null;
    for (const code of ['DL', 'RKL', 'TL']) {
      const u = au.find((x) => x.unit === code);
      if (u) { gramsPerDl = Math.round(((u.grams * 100) / ML_UNITS[code]!) * 100) / 100; break; }
    }
    const portions: Portion[] = Object.entries(PORTION_UNITS).flatMap(([code, key]) => {
      const u = au.find((x) => x.unit === code);
      if (!u) return [];
      const label = { ...(units.en.get(code) ? { en: units.en.get(code)! } : {}), ...(units.fi.get(code) ? { fi: units.fi.get(code)! } : {}) };
      return [{ key, label, grams: u.grams }];
    });
    const nameFi = sentenceCase(namesFi.get(id) ?? r.FOODNAME!);
    const en = namesEn.get(id);
    return {
      fineliId: Number(id), nameFi, nameEn: en ? sentenceCase(en) : null,
      classCode: r.IGCLASS || null, per100g, gramsPerDl, portions,
    };
  });

  const ig = labels('igclass_FI.csv', 'igclass_EN.csv');
  const usedClasses = new Set(foods.map((f) => f.classCode).filter((c): c is string => !!c));
  const classes: FineliClass[] = [...usedClasses].map((code) => ({
    code, nameFi: ig.fi.get(code) ?? code, nameEn: ig.en.get(code) ?? null,
  }));

  const descript = files['descript.txt'] ? text('descript.txt') : '';
  const version = /Release\.?\s*([0-9][0-9.]*)/i.exec(descript)?.[1]?.replace(/\.$/, '') ?? null;
  return { version, foods, classes };
}
