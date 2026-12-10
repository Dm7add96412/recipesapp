import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { LANGS, type Lang, type LocalizedText } from '@recipes/shared';
import { useTranslation } from 'react-i18next';
import { Field } from '../Field';
import { colors } from '../../theme';

/**
 * EN and FI side by side (stacked below 768 px). A dot marks a language left empty while the other one
 * has text, i.e. a missing translation; a text empty in both languages isn't marked.
 */
export function LocalizedTextField({ label, value, onChange, multiline }: {
  label: string; value: LocalizedText | undefined; onChange(v: LocalizedText): void; multiline?: boolean;
}) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const set = (l: Lang, text: string) => onChange({ ...value, [l]: text });
  return (
    <View style={[styles.wrap, width >= 768 && styles.wide]}>
      {LANGS.map((l) => {
        const filled = (x: Lang) => !!value?.[x]?.trim();
        const empty = !filled(l) && LANGS.some((o) => o !== l && filled(o));
        return (
          <View key={l} style={styles.col}>
            <Field label={`${label} (${l.toUpperCase()})`} value={value?.[l] ?? ''} onChangeText={(v) => set(l, v)} multiline={multiline} />
            {empty && <Text style={styles.dot} accessibilityLabel={t('editor.emptyLang')}>● {t('editor.emptyLang')}</Text>}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  wide: { flexDirection: 'row' },
  col: { flex: 1, gap: 2 },
  dot: { color: colors.rule, fontSize: 11 },
});
