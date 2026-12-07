import { useTranslation } from 'react-i18next';
import { PageFrame } from '../../../components/PageFrame';
import { Title } from '../../../components/Typography';
import { RecipeEditor } from '../../../components/editor/RecipeEditor';
import { TranslationPromptPanel } from '../../../components/editor/TranslationPromptPanel';

export default function NewRecipe() {
  const { t } = useTranslation();
  return (
    <PageFrame>
      <Title>{t('admin.newRecipe')}</Title>
      <RecipeEditor extra={(d) => <TranslationPromptPanel d={d} />} />
    </PageFrame>
  );
}
