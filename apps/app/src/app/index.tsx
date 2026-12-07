import { useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, ScrollView, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRecipeFilters } from '../hooks/useRecipeFilters';
import { useRecipes } from '../hooks/useRecipes';
import { useGroups } from '../hooks/useGroups';
import { useLang } from '../lib/i18n';
import { FilterPanel, countActive, compact } from '../components/FilterPanel';
import { RecipeCard } from '../components/RecipeCard';
import { PageFrame } from '../components/PageFrame';
import { Title, Ornament, Muted } from '../components/Typography';
import { colors, fonts } from '../theme';

export default function RecipeList() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  const [filter, setFilter] = useRecipeFilters();
  const [sheetOpen, setSheetOpen] = useState(false);
  const groups = useGroups().data ?? [];
  const recipes = useRecipes(filter, lang);
  const active = countActive(filter);

  const panel = <FilterPanel value={filter} onChange={setFilter} groups={groups} />;

  return (
    <View style={[styles.layout, wide && styles.layoutWide]}>
      {wide && <View style={styles.sidebar}><Text style={styles.sideTitle}>{t('list.filters')}</Text>{panel}</View>}
      <PageFrame style={styles.main}>
        <Title>{t('app.title')}</Title>
        <Ornament />
        <View style={styles.searchRow}>
          <TextInput
            value={filter.q ?? ''}
            onChangeText={(q) => setFilter(compact({ ...filter, q }))}
            placeholder={t('list.search')}
            placeholderTextColor={colors.inkSoft}
            accessibilityLabel={t('list.search')}
            style={styles.search}
          />
          {!wide && (
            <Pressable onPress={() => setSheetOpen(true)} style={styles.filterBtn} accessibilityRole="button">
              <Text style={styles.filterBtnText}>{active ? t('list.filtersCount', { count: active }) : t('list.filters')}</Text>
            </Pressable>
          )}
        </View>
        {recipes.isPending && <ActivityIndicator color={colors.ink} />}
        {recipes.isError && !recipes.data && (
          <View style={styles.center}>
            <Muted>{t('app.error')}</Muted>
            <Pressable onPress={() => recipes.refetch()}><Text style={styles.link}>{t('app.retry')}</Text></Pressable>
          </View>
        )}
        {recipes.data && recipes.data.length === 0 && <Muted style={styles.empty}>{t('list.empty')}</Muted>}
        <View style={styles.list}>
          {recipes.data?.map((r) => <RecipeCard key={r.id} recipe={r} />)}
        </View>
      </PageFrame>
      {!wide && (
        <Modal visible={sheetOpen} animationType="slide" transparent onRequestClose={() => setSheetOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setSheetOpen(false)} accessibilityLabel={t('app.close')} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sideTitle}>{t('list.filters')}</Text>
              <Pressable onPress={() => setSheetOpen(false)} accessibilityRole="button"><Text style={styles.link}>{t('app.close')}</Text></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">{panel}</ScrollView>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layout: { gap: 12 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', maxWidth: 1180, width: '100%', alignSelf: 'center' },
  sidebar: { width: 300, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 4, padding: 14 },
  sideTitle: { fontFamily: fonts.serifBold, fontSize: 18, color: colors.ink, marginBottom: 10 },
  main: { flex: 1 },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  search: { flex: 1, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 8, fontSize: 16, color: colors.ink },
  filterBtn: { borderWidth: 1, borderColor: colors.ink, borderRadius: 4, paddingHorizontal: 12, justifyContent: 'center' },
  filterBtnText: { color: colors.ink, fontWeight: '600' },
  list: { gap: 10 },
  empty: { textAlign: 'center', marginVertical: 24 },
  center: { alignItems: 'center', gap: 8, marginVertical: 16 },
  link: { color: colors.rule, textDecorationLine: 'underline' },
  backdrop: { flex: 1, backgroundColor: 'rgba(59,42,26,0.35)' },
  sheet: { maxHeight: '85%', backgroundColor: colors.parchment, borderTopLeftRadius: 12, borderTopRightRadius: 12, padding: 16 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
