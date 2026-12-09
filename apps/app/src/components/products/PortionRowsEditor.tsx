import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { pickText } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import type { PortionRow } from '../../lib/portions';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { colors } from '../../theme';
import { Plus } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';

export function PortionRowsEditor({ rows, onChange, badRows = [] }: { rows: PortionRow[]; onChange(r: PortionRow[]): void; badRows?: number[] }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const update = (i: number, p: Partial<PortionRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <View style={styles.wrap}>
      {rows.map((p, i) => (
        <View key={i}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Field label={t('product.portionName')} value={p.label[lang] ?? pickText(p.label, lang)?.text ?? ''}
                onChangeText={(v) => update(i, { label: { ...p.label, [lang]: v } })} />
            </View>
            <View style={styles.grams}>
              <Field label={t('product.portionGrams')} value={p.gramsText} inputMode="decimal" onChangeText={(v) => update(i, { gramsText: v })} />
            </View>
            <Button variant="outline" onPress={() => onChange(rows.filter((_, j) => j !== i))}><UiText>{t('editor.remove')}</UiText></Button>
          </View>
          {badRows.includes(i) && <Text style={styles.error}>{t('product.invalidNumber', { field: t('product.portionGrams') })}</Text>}
        </View>
      ))}
      <Button variant="outline" onPress={() => onChange([...rows, { label: {}, gramsText: '' }])} style={styles.add}><Icon as={Plus} /><UiText>{t('product.addPortion')}</UiText></Button>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  flex: { flex: 1 },
  grams: { width: 100 },
  add: { alignSelf: 'flex-start' },
  error: { color: colors.danger, fontSize: 13 },
});
