import { z } from 'zod';

export type Lang = 'en' | 'fi';
export const LANGS: readonly Lang[] = ['en', 'fi'] as const;
export const DEFAULT_LANG: Lang = 'en';

export type LocalizedText = { en?: string; fi?: string };

const part = z
  .string()
  .optional()
  .transform((s) => {
    const t = s?.trim();
    return t ? t : undefined;
  });

const raw = z.object({ en: part, fi: part }).transform((v): LocalizedText => {
  const out: LocalizedText = {};
  if (v.en) out.en = v.en;
  if (v.fi) out.fi = v.fi;
  return out;
});

export const localizedTextSchema = raw.refine((v) => Boolean(v.en || v.fi), {
  message: 'At least one language is required',
});

export const optionalLocalizedTextSchema = raw
  .optional()
  .transform((v) => (v && (v.en || v.fi) ? v : undefined));

export function pickText(
  t: LocalizedText | undefined | null,
  lang: Lang,
): { text: string; lang: Lang; isFallback: boolean } | null {
  if (!t) return null;
  const own = t[lang];
  if (own) return { text: own, lang, isFallback: false };
  const other: Lang = lang === 'en' ? 'fi' : 'en';
  const alt = t[other];
  if (alt) return { text: alt, lang: other, isFallback: true };
  return null;
}

export function missingLangs(t: LocalizedText | undefined | null): Lang[] {
  return LANGS.filter((l) => !t?.[l]);
}
