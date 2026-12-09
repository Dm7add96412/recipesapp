import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NutritionResult } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import { formatNumber } from '../../lib/format';
import { colors, fonts } from '../../theme';
import { Card } from '@/components/ui/card';

const SHOWN = ['kcal', 'protein', 'carbs', 'fat'] as const;

export function NutritionPreview({ result }: { result: NutritionResult }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  return (
    <Card className="border-ring/60 gap-0 p-3">
      <Text style={styles.h}>{t('editor.preview')} · {t('nutrition.perServing').toLowerCase()}</Text>
      <View style={styles.row}>
        {SHOWN.map((n) => {
          const inc = result.incomplete.includes(n);
          const v = `${formatNumber(result.perServing[n], lang, n === 'kcal' ? 0 : 1)} ${n === 'kcal' ? 'kcal' : 'g'}`;
          return (
            <View key={n} style={styles.cell}>
              <Text style={styles.label}>{t(`nutrients.${n}`)}</Text>
              <Text style={styles.value}>{inc ? `≥ ${v}` : v}</Text>
              {inc && <Text style={styles.inc}>{t('nutrition.incomplete')}</Text>}
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  h: { fontFamily: fonts.serifBold, color: colors.ink, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cell: { minWidth: 70 },
  label: { fontSize: 12, color: colors.inkSoft },
  value: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.ink },
  inc: { fontSize: 10, color: colors.rule, fontStyle: 'italic' },
});
