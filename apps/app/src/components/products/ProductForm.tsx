import { useState, type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { NUTRIENTS, customFoodInputSchema, parseAmount, type CustomFoodInput, type LocalizedText, type Nutrient, type ProductDraft } from '@recipes/shared';
import { ProductAiPanel } from './ProductAiPanel';
import { portionsFromRows, rowsFromPortions, type PortionRow } from '../../lib/portions';
import { PortionRowsEditor } from './PortionRowsEditor';
import { useLang } from '../../lib/i18n';
import { LocalizedTextField } from '../editor/LocalizedTextField';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { ScreenFooter } from '../ScreenFooter';
import { Text as UiText } from '@/components/ui/text';
import { Heading } from '../Typography';
import { colors } from '../../theme';

const REQUIRED: Nutrient[] = ['kcal', 'protein', 'carbs', 'fat'];
/** A number as form text, never in exponent form (1e-7), which parseAmount would reject. */
export const numText = (n: number) => {
  const s = String(n);
  return /e/i.test(s) ? n.toFixed(20).replace(/\.?0+$/, '') : s;
};
const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : numText(n));

export interface ProductFormProps {
  initialName?: string;
  initial?: Partial<CustomFoodInput>;
  onSubmit(input: CustomFoodInput): Promise<void>;
  submitError?: string | null;
  /** New products only: offer the copy-prompt "Fill from AI" panel. */
  aiFill?: boolean;
  /** Extra buttons shown beside Save, on the same row (e.g. Delete on the edit view). */
  actions?: ReactNode;
  /** Shows a Back button next to Save that calls this. */
  onBack?: () => void;
  /** Places the form's fields and its action bar; by default the bar goes to the screen footer. */
  layout?: (fields: ReactNode, actionBar: ReactNode) => ReactNode;
  /** Shown at the start of the button row, e.g. a "Saved" badge. */
  status?: ReactNode;
}

export function ProductForm({ initialName, initial, onSubmit, submitError, aiFill, actions, status, onBack, layout }: ProductFormProps) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [name, setName] = useState<LocalizedText>(initial?.name ?? (initialName ? { [lang]: initialName } : {}));
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [values, setValues] = useState<Record<Nutrient, string>>(
    Object.fromEntries(NUTRIENTS.map((n) => [n, str(initial?.per100g?.[n])])) as Record<Nutrient, string>,
  );
  const [gramsPerDl, setGramsPerDl] = useState(str(initial?.gramsPerDl));
  const [portions, setPortions] = useState<PortionRow[]>(rowsFromPortions(initial?.portions ?? []));
  const [badRows, setBadRows] = useState<number[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  /** Fill from a parsed AI reply. Parts the reply leaves out keep what was typed. */
  const fillFrom = (p: ProductDraft) => {
    setName((s) => ({ ...s, ...p.name }));
    if (p.brand !== undefined) setBrand(p.brand);
    setValues((s) => {
      const next = { ...s };
      for (const n of NUTRIENTS) { const v = p.per100g[n]; if (v !== undefined) next[n] = numText(v); }
      return next;
    });
    if (p.gramsPerDl !== undefined) setGramsPerDl(numText(p.gramsPerDl));
    if (p.portions !== undefined) setPortions(p.portions.map((x) => ({ label: x.label, gramsText: numText(x.grams) })));
    setErrors({});
    setBadRows([]);
  };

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
    const { portions: portionList, badRows: bad } = portionsFromRows(portions, lang);
    setBadRows(bad);
    setErrors(errs);
    if (Object.keys(errs).length || bad.length) return;
    const parsed = customFoodInputSchema.safeParse({
      name: { ...(name.en?.trim() ? { en: name.en.trim() } : {}), ...(name.fi?.trim() ? { fi: name.fi.trim() } : {}) },
      ...(brand.trim() ? { brand: brand.trim() } : {}),
      per100g, gramsPerDl: density, portions: portionList, groupIds: initial?.groupIds ?? [],
    });
    if (!parsed.success) { setErrors({ form: parsed.error.issues.map((i) => i.message).join('; ') }); return; }
    setBusy(true);
    try { await onSubmit(parsed.data); } finally { setBusy(false); }
  };

  const fields = (
    <View style={styles.form}>
      {aiFill && <ProductAiPanel onFill={fillFrom} />}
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
      <PortionRowsEditor rows={portions} onChange={setPortions} badRows={badRows} />
    </View>
  );
  const actionBar = (
    <>
      {(errors.form || submitError) && <Text style={styles.error}>{errors.form ?? submitError}</Text>}
      <View testID="product-form-actions" style={styles.actions}>
        <Button onPress={submit} busy={busy}><UiText>{t('app.save')}</UiText></Button>
        {onBack && <Button variant="outline" onPress={onBack} disabled={busy}><UiText>{t('app.back')}</UiText></Button>}
        {actions}
        {status}
      </View>
    </>
  );
  return layout ? layout(fields, actionBar) : <>{fields}<ScreenFooter>{actionBar}</ScreenFooter></>;
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexBasis: 160, flexGrow: 1 },
  error: { color: colors.danger },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', alignItems: 'center', gap: 10 },
});
