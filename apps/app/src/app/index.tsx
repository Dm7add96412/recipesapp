import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text as UiText } from '@/components/ui/text';
import { RotateCw } from 'lucide-react-native';
import { View, Text, TextInput, Pressable, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRecipeFilters } from '../hooks/useRecipeFilters';
import { useRecipes } from '../hooks/useRecipes';
import { useGroups } from '../hooks/useGroups';
import { useLang } from '../lib/i18n';
import { FilterPanel, countActive, compact } from '../components/FilterPanel';
import { RecipeCard } from '../components/RecipeCard';
import { PageFrame } from '../components/PageFrame';
import { Title, Ornament, Muted } from '../components/Typography';
import { colors } from '../theme';

export default function RecipeList() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useRecipeFilters();
  const [open, setOpen] = useState(false);
  const wide = width >= 768;
  // Desktop: filters always visible. Phone: behind the Filters toggle to save space.
  const showPanel = wide || open;
  const groups = useGroups().data ?? [];
  const recipes = useRecipes(filter, lang);
  const active = countActive(filter);
  const filtersLabel = active ? t('list.filtersCount', { count: active }) : t('list.filters');

  return (
    <View>
      {/* Filter bar: sits flush under the header, full width. */}
      <View style={styles.bar}>
        <View style={styles.barRow}>
          <TextInput
            value={filter.q ?? ''}
            onChangeText={(q) => setFilter(compact({ ...filter, q }))}
            placeholder={t('list.search')}
            placeholderTextColor={colors.inkSoft}
            accessibilityLabel={t('list.search')}
            style={styles.search}
          />
          {!wide && (
          <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityLabel={filtersLabel}
            accessibilityState={{ expanded: open }} style={[styles.barBtn, (open || active > 0) && styles.barBtnOn]}>
            <Text style={[styles.barBtnText, (open || active > 0) && styles.barBtnTextOn]}>{filtersLabel} {open ? '▴' : '▾'}</Text>
          </Pressable>
          )}
          {active > 0 && (
            <Pressable onPress={() => setFilter(filter.q ? { q: filter.q } : {})} accessibilityRole="button" accessibilityLabel={t('app.clear')} style={styles.clear}>
              <Text style={styles.clearText}>{t('app.clear')}</Text>
            </Pressable>
          )}
        </View>
        {showPanel && (
          <View style={styles.panel}>
            <FilterPanel value={filter} onChange={setFilter} groups={groups} columns={wide} />
          </View>
        )}
      </View>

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
  // The layout's scroll view pads 12; pull the bar out to the edges so it reads as part of the header.
  bar: {
    marginTop: -12, marginHorizontal: -12, marginBottom: 12, paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: colors.paper, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  barRow: { flexDirection: 'row', gap: 8, alignItems: 'center', maxWidth: 1180, width: '100%', alignSelf: 'center' },
  search: {
    flex: 1, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.parchment, borderRadius: 4,
    paddingHorizontal: 10, paddingVertical: 8, fontSize: 16, color: colors.ink,
  },
  barBtn: { borderWidth: 1, borderColor: colors.ink, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
  barBtnOn: { backgroundColor: colors.ink },
  barBtnText: { color: colors.ink, fontWeight: '600' },
  barBtnTextOn: { color: colors.parchment },
  clear: { paddingHorizontal: 6, paddingVertical: 8 },
  clearText: { color: colors.rule, textDecorationLine: 'underline' },
  panel: { maxWidth: 1180, width: '100%', alignSelf: 'center', paddingTop: 14, paddingBottom: 4 },
  list: { gap: 10 },
  empty: { textAlign: 'center', marginVertical: 24 },
  center: { alignItems: 'center', gap: 8, marginVertical: 16 },
});
