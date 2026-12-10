import { useMemo, useState } from 'react';
import {
  calculateNutrition, parseAmount, recipeInputSchema, toGrams,
  type Category, type Equipment, type FoodSummary, type ImportDraft, type LocalizedText, type MatchResult,
  type NutritionResult, type RecipeDetail, type RecipeInput, type Unit,
} from '@recipes/shared';
import { i18n } from '../lib/i18n';

export interface DraftLine {
  food: FoodSummary | null;
  amountText: string;
  unit: Unit | null;
  portionKey?: string;
  note?: LocalizedText;
  needsAttention: boolean;
  originalText?: string;
  /** The ingredient name from an import, used to prefill a new product. */
  importedName?: string;
  candidates?: FoodSummary[];
}
export interface DraftStep { text: LocalizedText; timerText: string }
export interface Draft {
  title: LocalizedText;
  intro: LocalizedText;
  notes: LocalizedText;
  servingsText: string;
  totalText: string;
  activeText: string;
  chillText: string;
  equipment: Equipment[];
  category: Category | null;
  tagsText: string;
  lines: DraftLine[];
  steps: DraftStep[];
}
export interface ImportDraftWithMatches { draft: ImportDraft; matches: MatchResult[] }

const emptyLine = (): DraftLine => ({ food: null, amountText: '', unit: null, needsAttention: false });
const emptyStep = (): DraftStep => ({ text: {}, timerText: '' });
const num = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));
/** Editable text for a stored amount: lossless (up to 4 decimals), never the rounded display form. */
const amountText = (n: number, _unit?: Unit) => String(Math.round(n * 10000) / 10000);

/** Drops empty languages; returns undefined when nothing is left. */
export function cleanText(t: LocalizedText | undefined): LocalizedText | undefined {
  const out: LocalizedText = {};
  if (t?.en?.trim()) out.en = t.en.trim();
  if (t?.fi?.trim()) out.fi = t.fi.trim();
  return out.en || out.fi ? out : undefined;
}

function portionKeyFor(food: FoodSummary | null, hint: string | null): string | undefined {
  const portions = food?.conversion.portions ?? [];
  return portions.find((p) => p.key === hint)?.key ?? portions[0]?.key;
}

function fromInitial(initial?: RecipeDetail | ImportDraftWithMatches): Draft {
  const base: Draft = {
    title: {}, intro: {}, notes: {}, servingsText: '2', totalText: '', activeText: '', chillText: '0',
    equipment: [], category: null, tagsText: '', lines: [], steps: [],
  };
  if (!initial) return base;
  if ('draft' in initial) {
    const d = initial.draft;
    return {
      ...base,
      title: d.title, intro: d.intro ?? {}, notes: d.notes ?? {}, servingsText: num(d.servings),
      totalText: num(d.totalMinutes), activeText: num(d.activeMinutes), chillText: num(d.chillMinutes ?? 0),
      equipment: d.equipment ?? [], category: d.category ?? null, tagsText: (d.tags ?? []).join(', '),
      lines: d.ingredients.map((ing, i): DraftLine => {
        const m = initial.matches[i];
        const food = m?.confident ? m.best : null;
        const candidates = m && !m.confident ? [m.best, ...m.alternatives].filter((f): f is FoodSummary => !!f) : undefined;
        const unit = ing.unit ?? (ing.portionHint ? 'portion' : null);
        return {
          food,
          amountText: ing.amount === null ? '' : amountText(ing.amount, unit ?? 'g'),
          unit,
          ...(unit === 'portion' ? { portionKey: portionKeyFor(food, ing.portionHint) } : {}),
          ...(ing.note ? { note: ing.note } : {}),
          // Only a missing product is flagged. A found product with an unreadable amount or unit gets a
          // small note at the amount instead (see IngredientRowEditor).
          needsAttention: !food,
          originalText: ing.originalText,
          importedName: ing.name,
          ...(candidates ? { candidates } : {}),
        };
      }),
      steps: d.steps.map((s) => ({ text: s.text, timerText: num(s.timerMinutes) })),
    };
  }
  const r = initial;
  return {
    title: r.title, intro: r.intro ?? {}, notes: r.notes ?? {}, servingsText: num(r.servings), totalText: num(r.totalMinutes),
    activeText: num(r.activeMinutes), chillText: num(r.chillMinutes), equipment: r.equipment, category: r.category,
    tagsText: r.tags.join(', '),
    lines: r.ingredients.map((ing) => ({
      food: ing.food, amountText: amountText(ing.amount, ing.unit), unit: ing.unit,
      ...(ing.portionKey ? { portionKey: ing.portionKey } : {}), ...(ing.note ? { note: ing.note } : {}), needsAttention: false,
    })),
    steps: r.steps.map((s) => ({ text: s.text, timerText: num(s.timerMinutes) })),
  };
}

const intOrNull = (s: string): number | null => (/^\s*\d+\s*$/.test(s) ? Number(s) : null);
const move = <T,>(arr: T[], i: number, delta: number): T[] => {
  const j = i + delta;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
};

export function lineGrams(l: DraftLine): number | null {
  const amount = parseAmount(l.amountText);
  if (!l.food || amount === null || !l.unit) return null;
  return toGrams({ amount, unit: l.unit, ...(l.portionKey ? { portionKey: l.portionKey } : {}) }, l.food.conversion);
}

export function useRecipeDraft(initial?: RecipeDetail | ImportDraftWithMatches) {
  const [draft, setDraft] = useState<Draft>(() => fromInitial(initial));
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));

  const nutrition: NutritionResult = useMemo(() => {
    const lines = draft.lines.filter((l) => l.food).map((l) => ({ grams: lineGrams(l), per100g: l.food!.per100g }));
    const servings = intOrNull(draft.servingsText);
    return calculateNutrition(lines, servings && servings >= 1 ? servings : 1);
  }, [draft.lines, draft.servingsText]);

  function toInput(): { ok: true; input: RecipeInput } | { ok: false; errors: string[] } {
    const t = i18n.t.bind(i18n);
    const errors: string[] = [];
    const title = cleanText(draft.title);
    if (!title) errors.push(t('editor.err.titleRequired'));
    const servings = intOrNull(draft.servingsText);
    if (servings === null || servings < 1 || servings > 100) errors.push(t('editor.err.servings'));
    const total = intOrNull(draft.totalText);
    if (total === null) errors.push(t('editor.err.totalMinutes'));
    const active = draft.activeText.trim() === '' ? undefined : intOrNull(draft.activeText);
    if (active === null) errors.push(t('editor.err.activeMinutes'));
    const chill = draft.chillText.trim() === '' ? 0 : intOrNull(draft.chillText);
    if (chill === null) errors.push(t('editor.err.chillMinutes'));
    if (!draft.category) errors.push(t('editor.err.category'));
    if (!draft.lines.length) errors.push(t('editor.err.noIngredients'));
    const ingredients = draft.lines.map((l, i) => {
      const n = i + 1;
      const amount = parseAmount(l.amountText);
      if (!l.food) errors.push(t('editor.err.lineFood', { n }));
      if (amount === null || amount <= 0) errors.push(t('editor.err.lineAmount', { n }));
      if (!l.unit || (l.unit === 'portion' && !l.portionKey)) errors.push(t('editor.err.lineUnit', { n }));
      const note = cleanText(l.note);
      return {
        foodId: l.food?.id ?? '', amount: amount ?? 0, unit: l.unit ?? 'g',
        ...(l.unit === 'portion' && l.portionKey ? { portionKey: l.portionKey } : {}),
        ...(note ? { note } : {}),
      };
    });
    if (!draft.steps.length) errors.push(t('editor.err.noSteps'));
    const steps = draft.steps.map((s, i) => {
      const text = cleanText(s.text);
      if (!text) errors.push(t('editor.err.stepText', { n: i + 1 }));
      const timer = s.timerText.trim() === '' ? undefined : intOrNull(s.timerText);
      if (timer === null || timer === 0) errors.push(t('editor.err.stepTimer', { n: i + 1 }));
      return { text: text ?? {}, ...(timer ? { timerMinutes: timer } : {}) };
    });
    if (errors.length) return { ok: false, errors };
    const intro = cleanText(draft.intro);
    const notes = cleanText(draft.notes);
    const parsed = recipeInputSchema.safeParse({
      title, ...(intro ? { intro } : {}), ...(notes ? { notes } : {}),
      servings, totalMinutes: total, ...(active !== undefined ? { activeMinutes: active } : {}), chillMinutes: chill,
      equipment: draft.equipment, category: draft.category,
      tags: draft.tagsText.split(',').map((s) => s.trim()).filter(Boolean),
      ingredients, steps,
    });
    if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
    return { ok: true, input: parsed.data };
  }

  return {
    draft,
    nutrition,
    toInput,
    setTitle: (title: LocalizedText) => patch({ title }),
    setIntro: (intro: LocalizedText) => patch({ intro }),
    setNotes: (notes: LocalizedText) => patch({ notes }),
    setServingsText: (servingsText: string) => patch({ servingsText }),
    setTotalText: (totalText: string) => patch({ totalText }),
    setActiveText: (activeText: string) => patch({ activeText }),
    setChillText: (chillText: string) => patch({ chillText }),
    setEquipment: (equipment: Equipment[]) => patch({ equipment }),
    setCategory: (category: Category) => patch({ category }),
    setTagsText: (tagsText: string) => patch({ tagsText }),
    setTexts: (p: Pick<Draft, 'title' | 'intro' | 'notes' | 'lines' | 'steps'>) => patch(p),
    addLine: () => setDraft((d) => ({ ...d, lines: [...d.lines, emptyLine()] })),
    updateLine: (i: number, p: Partial<DraftLine>) =>
      setDraft((d) => ({ ...d, lines: d.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) })),
    removeLine: (i: number) => setDraft((d) => ({ ...d, lines: d.lines.filter((_, j) => j !== i) })),
    moveLine: (i: number, delta: number) => setDraft((d) => ({ ...d, lines: move(d.lines, i, delta) })),
    addStep: () => setDraft((d) => ({ ...d, steps: [...d.steps, emptyStep()] })),
    updateStep: (i: number, p: Partial<DraftStep>) =>
      setDraft((d) => ({ ...d, steps: d.steps.map((s, j) => (j === i ? { ...s, ...p } : s)) })),
    removeStep: (i: number) => setDraft((d) => ({ ...d, steps: d.steps.filter((_, j) => j !== i) })),
    moveStep: (i: number, delta: number) => setDraft((d) => ({ ...d, steps: move(d.steps, i, delta) })),
  };
}
export type RecipeDraftApi = ReturnType<typeof useRecipeDraft>;
