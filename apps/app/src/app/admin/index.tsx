import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { pickText } from '@recipes/shared';
import { useAdminRecipes } from '../../hooks/useAdminRecipes';
import { useLang } from '../../lib/i18n';
import { PageFrame } from '../../components/PageFrame';
import { FineliSyncCard } from '../../components/admin/FineliSyncCard';
import { Title, Heading, Muted } from '../../components/Typography';
import { colors } from '../../theme';

export default function AdminDashboard() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const recipes = useAdminRecipes(lang);
  return (
    <PageFrame>
      <Title>{t('admin.dashboard')}</Title>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  recipe: { color: colors.ink, fontSize: 16, flexShrink: 1 },
  missing: { fontSize: 12, color: colors.rule, borderWidth: 1, borderColor: colors.rule, borderRadius: 3, paddingHorizontal: 4 },
});
