/** Lowercase and strip accents (ä → a) for client-side matching. */
export const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
