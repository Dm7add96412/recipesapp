import type { Lang, LocalizedText } from './localized';
import { pickText } from './localized';

export type VolumeUnit = 'ml' | 'dl' | 'l' | 'tsp' | 'tbsp';
export type MassUnit = 'g' | 'kg';
export type Unit = MassUnit | VolumeUnit | 'portion';

export const UNITS: readonly Unit[] = ['g', 'kg', 'ml', 'dl', 'l', 'tsp', 'tbsp', 'portion'];
export const ML_PER: Record<VolumeUnit, number> = { ml: 1, dl: 100, l: 1000, tsp: 5, tbsp: 15 };
const G_PER: Record<MassUnit, number> = { g: 1, kg: 1000 };

export interface Portion { key: string; label: LocalizedText; grams: number }
export interface ConversionInfo { gramsPerDl: number | null; portions: Portion[] }
export interface Quantity { amount: number; unit: Unit; portionKey?: string }
export type UnitTarget = { unit: Unit; portionKey?: string };

const isVolume = (u: Unit): u is VolumeUnit => u in ML_PER;
const isMass = (u: Unit): u is MassUnit => u in G_PER;
const clean = (n: number) => Math.round(n * 1e9) / 1e9;

function findPortion(info: ConversionInfo, key: string | undefined): Portion | undefined {
  return key === undefined ? undefined : info.portions.find((p) => p.key === key);
}

export function toGrams(q: Quantity, info: ConversionInfo): number | null {
  if (isMass(q.unit)) return clean(q.amount * G_PER[q.unit]);
  if (isVolume(q.unit)) {
    if (info.gramsPerDl == null) return null;
    return clean((q.amount * ML_PER[q.unit] * info.gramsPerDl) / 100);
  }
  const p = findPortion(info, q.portionKey);
  return p ? clean(q.amount * p.grams) : null;
}

function fromGrams(grams: number, target: UnitTarget, info: ConversionInfo): Quantity | null {
  const { unit } = target;
  if (isMass(unit)) return { amount: clean(grams / G_PER[unit]), unit };
  if (isVolume(unit)) {
    if (info.gramsPerDl == null || info.gramsPerDl <= 0) return null;
    const ml = (grams * 100) / info.gramsPerDl;
    return { amount: clean(ml / ML_PER[unit]), unit };
  }
  const p = findPortion(info, target.portionKey);
  if (!p || p.grams <= 0) return null;
  return { amount: clean(grams / p.grams), unit: 'portion', portionKey: p.key };
}

export function convertQuantity(q: Quantity, target: UnitTarget, info: ConversionInfo): Quantity | null {
  if (q.unit === target.unit && (q.unit !== 'portion' || q.portionKey === target.portionKey)) {
    if (q.unit === 'portion' && !findPortion(info, q.portionKey)) return null;
    return { ...q };
  }
  if (isVolume(q.unit) && isVolume(target.unit)) {
    return { amount: clean((q.amount * ML_PER[q.unit]) / ML_PER[target.unit]), unit: target.unit };
  }
  const grams = toGrams(q, info);
  return grams == null ? null : fromGrams(grams, target, info);
}

export function availableUnits(q: Quantity, info: ConversionInfo): UnitTarget[] {
  const candidates: UnitTarget[] = [
    ...(['g', 'kg', 'ml', 'dl', 'l', 'tsp', 'tbsp'] as const).map((unit) => ({ unit })),
    ...info.portions.map((p) => ({ unit: 'portion' as const, portionKey: p.key })),
  ];
  return candidates.filter((t) => convertQuantity(q, t, info) !== null);
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

export function parseAmount(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!s) return null;
  let m = /^(\d+(?:\.\d+)?)?\s*([½¼¾⅓⅔])$/.exec(s);
  if (m) return clean((m[1] ? Number(m[1]) : 0) + FRACTIONS[m[2]!]!);
  m = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (m) {
    const den = Number(m[3]);
    if (den === 0) return null;
    return clean((m[1] ? Number(m[1]) : 0) + Number(m[2]) / den);
  }
  if (/^\d+(?:\.\d+)?$/.test(s)) return Number(s);
  return null;
}

export function formatAmount(amount: number, unit: Unit, lang: Lang): string {
  const digits = (unit === 'g' || unit === 'ml') && amount >= 10 ? 0 : 1;
  return new Intl.NumberFormat(lang === 'fi' ? 'fi-FI' : 'en-GB', {
    maximumFractionDigits: digits,
    useGrouping: false,
  }).format(amount);
}

const LABELS: Record<Exclude<Unit, 'portion'>, Record<Lang, string>> = {
  g: { en: 'g', fi: 'g' }, kg: { en: 'kg', fi: 'kg' }, ml: { en: 'ml', fi: 'ml' }, dl: { en: 'dl', fi: 'dl' },
  l: { en: 'l', fi: 'l' }, tsp: { en: 'tsp', fi: 'tl' }, tbsp: { en: 'tbsp', fi: 'rkl' },
};

export function unitLabel(unit: Unit, lang: Lang, portion?: Portion): string {
  if (unit === 'portion') return pickText(portion?.label, lang)?.text ?? (lang === 'fi' ? 'kpl' : 'pcs');
  return LABELS[unit][lang];
}

const ALIASES: Record<string, Exclude<Unit, 'portion'>> = {
  g: 'g', gramma: 'g', grammaa: 'g', gram: 'g', grams: 'g', gr: 'g',
  kg: 'kg', kilo: 'kg', kiloa: 'kg',
  ml: 'ml', dl: 'dl', l: 'l', litra: 'l', litraa: 'l', litre: 'l', liter: 'l',
  tl: 'tsp', tsp: 'tsp', teelusikka: 'tsp', teelusikallinen: 'tsp',
  rkl: 'tbsp', tbsp: 'tbsp', ruokalusikka: 'tbsp', ruokalusikallinen: 'tbsp',
};
const PORTION_ALIASES = new Set(['kpl', 'pcs', 'pc', 'piece', 'pieces', 'kappale', 'kappaletta']);

export function normalizeUnit(
  raw: string | null | undefined,
): { unit: Exclude<Unit, 'portion'> } | { unit: 'portion'; hint: string } | null {
  if (!raw) return null;
  const k = raw.trim().toLowerCase().replace(/\.$/, '');
  if (ALIASES[k]) return { unit: ALIASES[k] };
  if (PORTION_ALIASES.has(k)) return { unit: 'portion', hint: k };
  return null;
}
