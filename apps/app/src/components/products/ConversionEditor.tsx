import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { foodSummarySchema, parseAmount, type FoodSummary } from '@recipes/shared';
import { apiSend } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { portionsFromRows, rowsFromPortions, type PortionRow } from '../../lib/portions';
import { PortionRowsEditor } from './PortionRowsEditor';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { Heading } from '../Typography';
import { colors } from '../../theme';

/** Grams per dl and portions for a Fineli food (stored as overrides on the server). */
export function ConversionEditor({ food, onSaved }: { food: FoodSummary; onSaved(f: FoodSummary): void }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [density, setDensity] = useState(food.conversion.gramsPerDl === null ? '' : String(food.conversion.gramsPerDl));
  const [rows, setRows] = useState<PortionRow[]>(rowsFromPortions(food.conversion.portions));
  const [badRows, setBadRows] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setStatus(null);
    const gramsPerDl = density.trim() ? parseAmount(density) : null;
    if (density.trim() && (gramsPerDl === null || gramsPerDl <= 0)) { setError(t('product.invalidNumber', { field: t('product.gramsPerDl') })); return; }
    const { portions, badRows: bad } = portionsFromRows(rows, lang);
    setBadRows(bad);
    if (bad.length) return;
    setError(null); setBusy(true);
    try {
      onSaved(await apiSend('PATCH', `/api/admin/foods/${food.id}/conversion`, { gramsPerDl, portions }, foodSummarySchema));
      setStatus(t('editor.saved'));
    } catch {
      setError(t('product.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Field label={t('product.gramsPerDl')} value={density} onChangeText={setDensity} inputMode="decimal" error={error ?? undefined} />
      <Heading>{t('product.portions')}</Heading>
      <PortionRowsEditor rows={rows} onChange={setRows} badRows={badRows} />
      <Button onPress={save} busy={busy} style={styles.save}><UiText>{t('app.save')}</UiText></Button>
      {status && <Text style={styles.ok}>{status}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  save: { alignSelf: 'flex-start' },
  ok: { color: colors.ok },
});
