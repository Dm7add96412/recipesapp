import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { NUTRIENTS, calculateNutrition, pickText, type Nutrient, type RecipeDetail } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import { formatNumber } from '../../lib/format';
import { formatQuantity } from '../../lib/quantity';
import { ToggleChip } from '../ToggleChip';
import { colors, fonts } from '../../theme';

const unitOf = (n: Nutrient) => (n === 'kcal' ? 'kcal' : 'g');
const digitsOf = (n: Nutrient) => (n === 'kcal' ? 0 : n === 'salt' ? 2 : 1);

export function NutritionTab({ recipe }: { recipe: RecipeDetail }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [whole, setWhole] = useState(false);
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
        {result.perLine.map((line, i) => (
          <Text key={i} style={styles.breakdown}>
            {lineLabel(i)} · {(['kcal', 'protein', 'carbs', 'fat'] as const)
              .map((n) => `${t(`nutrients.${n}`).toLowerCase()} ${line[n] === null ? '?' : fmt(n, line[n]!)}`).join(', ')}
          </Text>
        ))}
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
  breakdown: { color: colors.inkSoft, fontSize: 13, marginBottom: 3 },
});
