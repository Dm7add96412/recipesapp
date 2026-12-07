import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  NUTRIENTS, customFoodInputSchema, parseAmount, pickText,
  type CustomFoodInput, type LocalizedText, type Nutrient, type Portion,
} from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import { LocalizedTextField } from '../editor/LocalizedTextField';
import { Field } from '../Field';
import { Button } from '../Button';
import { Heading } from '../Typography';
import { colors } from '../../theme';

const REQUIRED: Nutrient[] = ['kcal', 'protein', 'carbs', 'fat'];
const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'portion';

export interface ProductFormProps {
  initialName?: string;
  initial?: Partial<CustomFoodInput>;
  onSubmit(input: CustomFoodInput): Promise<void>;
  submitError?: string | null;
}

interface PortionRow { label: LocalizedText; gramsText: string; key?: string }

export function ProductForm({ initialName, initial, onSubmit, submitError }: ProductFormProps) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [name, setName] = useState<LocalizedText>(initial?.name ?? (initialName ? { [lang]: initialName } : {}));
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [values, setValues] = useState<Record<Nutrient, string>>(
    Object.fromEntries(NUTRIENTS.map((n) => [n, str(initial?.per100g?.[n])])) as Record<Nutrient, string>,
  );
  const [gramsPerDl, setGramsPerDl] = useState(str(initial?.gramsPerDl));
  const [portions, setPortions] = useState<PortionRow[]>(
    (initial?.portions ?? []).map((p) => ({ label: p.label, gramsText: String(p.grams), key: p.key })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const label = (n: Nutrient) => `${t(`nutrients.${n}`)} (per 100 g)`;
  const fieldName = (n: Nutrient) => t(`nutrients.${n}`);

  const submit = async () => {
    const errs: Record<string, string> = {};
    const per100g = {} as Record<Nutrient, number | null>;
    for (const n of NUTRIENTS) {
      const text = values[n].trim();
      if (!text) {
        per100g[n] = null;
        if (REQUIRED.includes(n)) errs[n] = t('product.required', { field: fieldName(n) });
        continue;
      }
      const v = parseAmount(text);
      if (v === null || v < 0) errs[n] = t('product.invalidNumber', { field: fieldName(n) });
      per100g[n] = v;
    }
    if (!name.en?.trim() && !name.fi?.trim()) errs.name = t('product.nameRequired');
    const density = gramsPerDl.trim() ? parseAmount(gramsPerDl) : null;
    if (gramsPerDl.trim() && (density === null || density <= 0)) errs.gramsPerDl = t('product.invalidNumber', { field: t('product.gramsPerDl') });
    const used = new Set<string>();
    const portionList: Portion[] = portions.filter((p) => pickText(p.label, lang) || p.gramsText.trim()).map((p, i) => {
      const grams = parseAmount(p.gramsText);
      if (grams === null || grams <= 0) errs[`portion${i}`] = t('product.invalidNumber', { field: t('product.portionGrams') });
      let key = p.key ?? slug(p.label.en || p.label.fi || '');
      while (used.has(key)) key = `${key}-2`;
      used.add(key);
      return { key, label: p.label, grams: grams ?? 0 };
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const parsed = customFoodInputSchema.safeParse({
      name: { ...(name.en?.trim() ? { en: name.en.trim() } : {}), ...(name.fi?.trim() ? { fi: name.fi.trim() } : {}) },
      ...(brand.trim() ? { brand: brand.trim() } : {}),
      per100g, gramsPerDl: density, portions: portionList, groupIds: initial?.groupIds ?? [],
    });
    if (!parsed.success) { setErrors({ form: parsed.error.issues.map((i) => i.message).join('; ') }); return; }
    setBusy(true);
    try { await onSubmit(parsed.data); } finally { setBusy(false); }
  };

  return (
    <View style={styles.form}>
      <LocalizedTextField label={t('product.name')} value={name} onChange={setName} />
      {errors.name && <Text style={styles.error}>{errors.name}</Text>}
      <Field label={t('product.brand')} value={brand} onChangeText={setBrand} />
      <Heading>{t('product.per100g')}</Heading>
      <View style={styles.grid}>
        {NUTRIENTS.map((n) => (
          <View key={n} style={styles.cell}>
            <Field label={label(n)} value={values[n]} inputMode="decimal" error={errors[n]}
              onChangeText={(v) => setValues((s) => ({ ...s, [n]: v }))} />
          </View>
        ))}
      </View>
      <Field label={t('product.gramsPerDl')} value={gramsPerDl} onChangeText={setGramsPerDl} inputMode="decimal" error={errors.gramsPerDl} />
      <Heading>{t('product.portions')}</Heading>
      {portions.map((p, i) => (
        <View key={i} style={styles.portion}>
          <View style={styles.flex}>
            <Field label={t('product.portionName')} value={p.label[lang] ?? pickText(p.label, lang)?.text ?? ''}
              onChangeText={(v) => setPortions((ps) => ps.map((x, j) => (j === i ? { ...x, label: { ...x.label, [lang]: v } } : x)))} />
          </View>
          <View style={styles.grams}>
            <Field label={t('product.portionGrams')} value={p.gramsText} inputMode="decimal" error={errors[`portion${i}`]}
              onChangeText={(v) => setPortions((ps) => ps.map((x, j) => (j === i ? { ...x, gramsText: v } : x)))} />
          </View>
          <Button label={t('editor.remove')} variant="secondary" onPress={() => setPortions((ps) => ps.filter((_, j) => j !== i))} />
        </View>
      ))}
      <Button label={t('product.addPortion')} variant="secondary" onPress={() => setPortions((ps) => [...ps, { label: {}, gramsText: '' }])} style={{ alignSelf: 'flex-start' }} />
      {(errors.form || submitError) && <Text style={styles.error}>{errors.form ?? submitError}</Text>}
      <Button label={t('app.save')} onPress={submit} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexBasis: 160, flexGrow: 1 },
  portion: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  flex: { flex: 1 },
  grams: { width: 100 },
  error: { color: colors.danger },
});
