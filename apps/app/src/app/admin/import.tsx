import { useTranslation } from 'react-i18next';
import { PageFrame } from '../../components/PageFrame';
import { Title } from '../../components/Typography';
import { ImportFlow } from '../../components/editor/ImportFlow';

export default function ImportRecipe() {
  const { t } = useTranslation();
  return (
    <PageFrame>
      <Title>{t('admin.importRecipe')}</Title>
      <ImportFlow />
    </PageFrame>
  );
}
