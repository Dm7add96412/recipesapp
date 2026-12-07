import { useTranslation } from 'react-i18next';
import { PageFrame } from '../../../components/PageFrame';
import { Title } from '../../../components/Typography';
import { RecipeEditor } from '../../../components/editor/RecipeEditor';

export default function NewRecipe() {
  const { t } = useTranslation();
  return (
    <PageFrame>
      <Title>{t('admin.newRecipe')}</Title>
      <RecipeEditor />
    </PageFrame>
  );
}
