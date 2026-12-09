import { View, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { pickText } from '@recipes/shared';
import { useAdminRecipes } from '../../hooks/useAdminRecipes';
import { useLang } from '../../lib/i18n';
import { PageFrame } from '../../components/PageFrame';
import { FineliSyncCard } from '../../components/admin/FineliSyncCard';
import { Title, Heading, Muted } from '../../components/Typography';
import { colors } from '../../theme';
import { Badge } from '@/components/ui/badge';
import { Text as UiText } from '@/components/ui/text';
import { LinkRow } from '../../components/LinkRow';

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
      <View className="gap-2">
        {recipes.data?.map((r) => (
          <LinkRow key={r.id} href={{ pathname: '/admin/recipes/[id]', params: { id: r.id } }} title={pickText(r.title, lang)?.text ?? '?'}
            extra={r.missingLangs.length > 0 ? (
              <Badge variant="outline" className="border-ring">
                <UiText className="text-ring text-xs">{t('admin.missingTranslation', { langs: r.missingLangs.map((l) => l.toUpperCase()).join(', ') })}</UiText>
              </Badge>
            ) : undefined} />
        ))}
      </View>
    </PageFrame>
  );
}

