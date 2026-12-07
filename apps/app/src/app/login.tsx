import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PageFrame } from '../components/PageFrame';
import { Title, Ornament } from '../components/Typography';
import { LoginForm } from '../components/LoginForm';
import { safeNext } from '../lib/safeNext';

export default function Login() {
  const { t } = useTranslation();
  const { next } = useLocalSearchParams<{ next?: string }>();
  return (
    <PageFrame style={{ maxWidth: 480 }}>
      <Title>{t('auth.title')}</Title>
      <Ornament />
      <LoginForm onSuccess={() => router.replace(safeNext(next) as never)} />
    </PageFrame>
  );
}
