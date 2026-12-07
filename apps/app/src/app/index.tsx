import { useTranslation } from 'react-i18next';
import { PageFrame } from '../components/PageFrame';
import { Title, Ornament } from '../components/Typography';

export default function Home() {
  const { t } = useTranslation();
  return (
    <PageFrame>
      <Title>{t('app.title')}</Title>
      <Ornament />
    </PageFrame>
  );
}
