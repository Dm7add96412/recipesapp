import { parseAmount, pickText, type Lang, type LocalizedText, type Portion } from '@recipes/shared';

export interface PortionRow { label: LocalizedText; gramsText: string; key?: string }

const slug = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'portion';

export const rowsFromPortions = (ps: Portion[]): PortionRow[] => ps.map((p) => ({ label: p.label, gramsText: String(p.grams), key: p.key }));

/** Blank rows are dropped; new rows get a unique key from their label; grams accept a decimal comma. */
export function portionsFromRows(rows: PortionRow[], lang: Lang): { portions: Portion[]; badRows: number[] } {
  const used = new Set<string>();
  const badRows: number[] = [];
  const portions: Portion[] = [];
  rows.forEach((r, i) => {
    const name = pickText(r.label, lang)?.text?.trim();
    if (!name && !r.gramsText.trim()) return;
    const grams = parseAmount(r.gramsText);
    if (!name || grams === null || grams <= 0) { badRows.push(i); return; }
    let key = r.key ?? slug(name);
    while (used.has(key)) key = `${key}-2`;
    used.add(key);
    const label: LocalizedText = {};
    if (r.label.en?.trim()) label.en = r.label.en.trim();
    if (r.label.fi?.trim()) label.fi = r.label.fi.trim();
    portions.push({ key, label, grams });
  });
  return { portions, badRows };
}
