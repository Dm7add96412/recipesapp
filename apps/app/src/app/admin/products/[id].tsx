import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { foodSummarySchema } from '@recipes/shared';
import { apiGet } from '../../../lib/api';
import { useGroups } from '../../../hooks/useGroups';
import { PageFrame } from '../../../components/PageFrame';
import { Body } from '../../../components/Typography';
import { ProductDetail } from '../../../components/products/ProductDetail';
import { colors } from '../../../theme';

export default function ProductPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const food = useQuery({ queryKey: ['admin', 'food', id], queryFn: () => apiGet(`/api/foods/${id}`, foodSummarySchema), gcTime: 0 });
  const groups = useGroups();
  if (food.isPending || groups.isPending) return <ActivityIndicator color={colors.ink} style={{ marginTop: 40 }} />;
  if (!food.data) return <PageFrame><Body>{t('app.error')}</Body></PageFrame>;
  return <PageFrame><ProductDetail key={food.data.id} food={food.data} groups={groups.data ?? []} /></PageFrame>;
}
