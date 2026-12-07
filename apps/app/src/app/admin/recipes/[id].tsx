import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { pickText, recipeDetailSchema } from '@recipes/shared';
import { apiGet } from '../../../lib/api';
import { useLang } from '../../../lib/i18n';
import { PageFrame } from '../../../components/PageFrame';
import { Title, Body } from '../../../components/Typography';
import { RecipeEditor } from '../../../components/editor/RecipeEditor';
import { TranslationPromptPanel } from '../../../components/editor/TranslationPromptPanel';
import { colors } from '../../../theme';

export default function EditRecipe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { lang } = useLang();
  const q = useQuery({
    queryKey: ['admin', 'recipe', id],
    queryFn: () => apiGet(`/api/admin/recipes/${id}`, recipeDetailSchema),
    gcTime: 0,
  });
  if (q.isPending) return <ActivityIndicator color={colors.ink} style={{ marginTop: 40 }} />;
  if (!q.data) return <PageFrame><Body>{t('recipe.notFound')}</Body></PageFrame>;
  return (
    <PageFrame>
      <Title>{pickText(q.data.title, lang)?.text}</Title>
      <RecipeEditor key={q.data.updatedAt} initial={q.data} recipeId={q.data.id} extra={(d) => <TranslationPromptPanel d={d} />} />
    </PageFrame>
  );
}
