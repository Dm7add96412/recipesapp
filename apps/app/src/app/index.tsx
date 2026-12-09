import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text as UiText } from '@/components/ui/text';
import { RotateCw } from 'lucide-react-native';
import { View, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRecipeFilters } from '../hooks/useRecipeFilters';
import { useRecipes } from '../hooks/useRecipes';
import { useGroups } from '../hooks/useGroups';
import { useLang } from '../lib/i18n';
import { FilterBar } from '../components/filters/FilterBar';
import { RecipeCard } from '../components/RecipeCard';
import { PageFrame } from '../components/PageFrame';
import { Title, Ornament, Muted } from '../components/Typography';
import { colors } from '../theme';

export default function RecipeList() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useRecipeFilters();
  const wide = width >= 768;
  const groups = useGroups().data ?? [];
  const recipes = useRecipes(filter, lang);

  return (
    <View>
      <FilterBar value={filter} onChange={setFilter} groups={groups} wide={wide} />

      <PageFrame>
        <Title>{t('app.title')}</Title>
        <Ornament />
        {recipes.isPending && <ActivityIndicator color={colors.ink} />}
        {recipes.isError && !recipes.data && (
          <View style={styles.center}>
            <Muted>{t('app.error')}</Muted>
            <Button variant="outline" size="sm" onPress={() => recipes.refetch()}><Icon as={RotateCw} /><UiText>{t('app.retry')}</UiText></Button>
          </View>
        )}
        {recipes.data && recipes.data.length === 0 && <Muted style={styles.empty}>{t('list.empty')}</Muted>}
        <View style={styles.list}>
          {recipes.data?.map((r) => <RecipeCard key={r.id} recipe={r} />)}
        </View>
      </PageFrame>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  empty: { textAlign: 'center', marginVertical: 24 },
  center: { alignItems: 'center', gap: 8, marginVertical: 16 },
});
