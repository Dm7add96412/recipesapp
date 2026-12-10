import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { NUTRIENTS, calculateNutrition, pickText, type Nutrient, type RecipeDetail } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import { formatNumber } from '../../lib/format';
import { formatQuantity } from '../../lib/quantity';
import { ToggleChip } from '../ToggleChip';
import { colors, fonts } from '../../theme';

const unitOf = (n: Nutrient) => (n === 'kcal' ? 'kcal' : 'g');
const digitsOf = (n: Nutrient) => (n === 'kcal' ? 0 : n === 'salt' ? 2 : 1);
/** Columns of the by-ingredient table. */
const COLUMNS = ['kcal', 'protein', 'carbs', 'fat', 'salt'] as const;
/** Narrowest the by-ingredient table gets; below this it scrolls sideways. */
const GRID_MIN_WIDTH = 420;

export function NutritionTab({ recipe }: { recipe: RecipeDetail }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [whole, setWhole] = useState(false);
  // The table needs a definite width so long ingredient names wrap instead of widening the scroll area.
  const [boxWidth, setBoxWidth] = useState(0);
  const result = calculateNutrition(recipe.ingredients.map((i) => ({ grams: i.grams, per100g: i.food.per100g })), recipe.servings);
  const values = whole ? result.total : result.perServing;
  const fmt = (n: Nutrient, v: number) => `${formatNumber(v, lang, digitsOf(n))} ${unitOf(n)}`;
  const lineLabel = (index: number) => {
    const ing = recipe.ingredients[index]!;
    return `${formatQuantity({ amount: ing.amount, unit: ing.unit, ...(ing.portionKey ? { portionKey: ing.portionKey } : {}) }, ing.food.conversion, lang)} ${pickText(ing.food.name, lang)?.text ?? ''}`;
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.toggle}>
        <ToggleChip label={t('nutrition.perServing')} selected={!whole} onPress={() => setWhole(false)} />
        <ToggleChip label={t('nutrition.wholeRecipe')} selected={whole} onPress={() => setWhole(true)} />
      </View>
      <View style={styles.table}>
        {NUTRIENTS.map((n) => {
          const incomplete = result.incomplete.includes(n);
          const sub = n === 'sugar' || n === 'satFat';
          return (
            <View key={n} style={styles.tr}>
              <Text style={[styles.th, sub && styles.sub]}>{t(`nutrients.${n}`)}</Text>
              <View style={styles.tdBox}>
                <Text style={styles.td}>{incomplete ? `≥ ${fmt(n, values[n])}` : fmt(n, values[n])}</Text>
                {incomplete && <Text style={styles.incomplete}>{t('nutrition.incomplete')}</Text>}
              </View>
            </View>
          );
        })}
      </View>

      {result.missing.length > 0 && (
        <View>
          <Text style={styles.h}>{t('nutrition.missingTitle')}</Text>
          {result.missing.map((m) => (
            <Text key={m.index} style={styles.missing}>
              {m.reason === 'no_grams'
                ? t('nutrition.noGrams', { line: lineLabel(m.index) })
                : t('nutrition.missingNutrients', { line: lineLabel(m.index), nutrients: m.nutrients.map((n) => t(`nutrients.${n}`).toLowerCase()).join(', ') })}
            </Text>
          ))}
        </View>
      )}

      <View>
        <Text style={styles.h}>{t('nutrition.breakdown')}</Text>
        {/* Follows the per serving / whole recipe choice. Scrolls sideways when the screen is too narrow. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}>
          <View style={[styles.grid, { width: Math.max(boxWidth, GRID_MIN_WIDTH) }]}>
            <View style={[styles.gRow, styles.gHead]}>
              <Text style={[styles.gName, styles.gHeadText]}>{t('nutrition.col.ingredient')}</Text>
              {COLUMNS.map((n) => (
                <View key={n} style={styles.gNum}>
                  <Text style={[styles.gHeadText, styles.right]}>{t(`nutrition.col.${n}`)}</Text>
                  <Text style={[styles.gUnit, styles.right]}>{unitOf(n)}</Text>
                </View>
              ))}
            </View>
            {result.perLine.map((line, i) => (
              <View key={i} style={styles.gRow}>
                <Text style={[styles.gName, styles.gCell]}>{lineLabel(i)}</Text>
                {COLUMNS.map((n) => {
                  const v = line[n];
                  return (
                    <Text key={n} testID={`breakdown-${i}-${n}`} style={[styles.gNum, styles.gCell, styles.right]}>
                      {v === null ? '–' : formatNumber(whole ? v : v / recipe.servings, lang, digitsOf(n))}
                    </Text>
                  );
                })}
              </View>
            ))}
            <View style={[styles.gRow, styles.gTotal]}>
              <Text style={[styles.gName, styles.gTotalText]}>{t('nutrition.col.total')}</Text>
              {COLUMNS.map((n) => {
                const v = formatNumber(values[n], lang, digitsOf(n));
                return (
                  <Text key={n} testID={`breakdown-total-${n}`} style={[styles.gNum, styles.gTotalText, styles.right]}>
                    {result.incomplete.includes(n) ? `≥ ${v}` : v}
                  </Text>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  toggle: { flexDirection: 'row', gap: 8 },
  table: { borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.ink },
  tr: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  th: { fontFamily: fonts.serif, fontSize: 16, color: colors.ink },
  sub: { paddingLeft: 16, fontStyle: 'italic', fontSize: 14 },
  tdBox: { flexDirection: 'row', gap: 6, alignItems: 'baseline' },
  td: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.ink },
  incomplete: { fontSize: 11, color: colors.rule, fontStyle: 'italic' },
  h: { fontFamily: fonts.serifBold, fontSize: 15, color: colors.ink, marginBottom: 6 },
  missing: { color: colors.rule, fontSize: 14, marginBottom: 2 },
  grid: { borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.ink },
  gRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: colors.line },
  gHead: { alignItems: 'flex-end' },
  gTotal: { borderBottomWidth: 0 },
  gName: { flex: 1 },
  gNum: { width: 54 },
  right: { textAlign: 'right' },
  gHeadText: { fontFamily: fonts.serifBold, fontSize: 13, color: colors.ink },
  gUnit: { fontSize: 11, color: colors.inkSoft },
  gCell: { fontSize: 13, color: colors.ink },
  gTotalText: { fontFamily: fonts.serifBold, fontSize: 13, color: colors.ink },
});
