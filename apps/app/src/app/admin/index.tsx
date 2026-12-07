import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { pickText } from '@recipes/shared';
import { useAdminRecipes } from '../../hooks/useAdminRecipes';
import { useLang } from '../../lib/i18n';
import { PageFrame } from '../../components/PageFrame';
import { FineliSyncCard } from '../../components/admin/FineliSyncCard';
import { Title, Heading, Muted } from '../../components/Typography';
import { colors, fonts } from '../../theme';

export default function AdminDashboard() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const recipes = useAdminRecipes(lang);
  return (
    <PageFrame>
      <Title>{t('admin.dashboard')}</Title>
      <View style={styles.nav}>
        <Link href="/admin/recipes/new" style={styles.navLink}>{t('admin.newRecipe')}</Link>
        <Link href="/admin/import" style={styles.navLink}>{t('admin.importRecipe')}</Link>
        <Link href="/admin/products" style={styles.navLink}>{t('admin.products')}</Link>
        <Link href="/admin/groups" style={styles.navLink}>{t('admin.groups')}</Link>
      </View>
      <FineliSyncCard />
      <Heading>{t('admin.recipes')}</Heading>
      {recipes.isPending && <ActivityIndicator color={colors.ink} />}
      {recipes.isError && <Muted>{t('app.error')}</Muted>}
      {recipes.data?.map((r) => (
        <View key={r.id} style={styles.row}>
          <Link href={{ pathname: '/admin/recipes/[id]', params: { id: r.id } }} style={styles.recipe}>
            {pickText(r.title, lang)?.text}
          </Link>
          {r.missingLangs.length > 0 && (
            <Text style={styles.missing}>{t('admin.missingTranslation', { langs: r.missingLangs.map((l) => l.toUpperCase()).join(', ') })}</Text>
          )}
        </View>
      ))}
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginVertical: 12 },
  navLink: { borderWidth: 1, borderColor: colors.ink, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8, color: colors.ink, fontFamily: fonts.serif },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  recipe: { color: colors.ink, fontSize: 16, flexShrink: 1 },
  missing: { fontSize: 12, color: colors.rule, borderWidth: 1, borderColor: colors.rule, borderRadius: 3, paddingHorizontal: 4 },
});
