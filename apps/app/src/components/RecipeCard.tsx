import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { pickText, type RecipeSummary } from '@recipes/shared';
import { useLang } from '../lib/i18n';
import { formatMinutes, formatNumber } from '../lib/format';
import { LangBadge } from './LangBadge';
import { colors, fonts } from '../theme';

export function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const title = pickText(recipe.title, lang);
  const value = (n: 'kcal' | 'protein', text: string) => (recipe.incomplete.includes(n) ? `≥ ${text}` : text);
  const incomplete = recipe.incomplete.includes('kcal') || recipe.incomplete.includes('protein');
  return (
    <Link href={`/recipes/${recipe.slug}`} asChild>
      <Pressable style={styles.card} accessibilityRole="link">
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title?.text}</Text>
          {title?.isFallback && <LangBadge lang={title.lang} />}
        </View>
        <View style={styles.meta}>
          <Text style={styles.stat}>{value('kcal', `${formatNumber(recipe.perServing.kcal, lang)} kcal`)}</Text>
          <Text style={styles.stat}>{value('protein', `${formatNumber(recipe.perServing.protein, lang)} g ${t('nutrients.protein').toLowerCase()}`)}</Text>
          {incomplete && <Text style={styles.incomplete}>{t('nutrition.incomplete')}</Text>}
        </View>
        <View style={styles.meta}>
          <Text style={styles.muted}>
            {formatMinutes(recipe.totalMinutes, t)}
            {recipe.chillMinutes > 0 ? ` · ${t('list.chill', { time: formatMinutes(recipe.chillMinutes, t) })}` : ''}
          </Text>
          <Text style={styles.muted}>
            {recipe.equipment.length ? recipe.equipment.map((e) => t(`equipment.${e}`)).join(', ') : t('equipment.none')}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 4, padding: 12, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { fontFamily: fonts.serifBold, fontSize: 17, color: colors.ink, flexShrink: 1 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  stat: { color: colors.ink, fontSize: 14 },
  muted: { color: colors.inkSoft, fontSize: 13 },
  incomplete: { color: colors.rule, fontSize: 12, fontStyle: 'italic' },
});
