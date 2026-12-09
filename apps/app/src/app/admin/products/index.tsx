import { useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { foodSummarySchema, pickText } from '@recipes/shared';
import { apiGet } from '../../../lib/api';
import { useLang } from '../../../lib/i18n';
import { PageFrame } from '../../../components/PageFrame';
import { Title, Heading, Muted } from '../../../components/Typography';
import { FoodAutocomplete } from '../../../components/FoodAutocomplete';
import { NewProductDialog } from '../../../components/products/NewProductDialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { colors } from '../../../theme';
import { Plus } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { LinkRow } from '../../../components/LinkRow';

export default function Products() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [creating, setCreating] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['admin', 'foods', 'custom'], queryFn: () => apiGet('/api/admin/foods?source=custom', z.array(foodSummarySchema)) });
  const open = (id: string) => router.push({ pathname: '/admin/products/[id]', params: { id } });
  return (
    <PageFrame>
      <Title>{t('admin.products')}</Title>
      <Heading>{t('product.findAny')}</Heading>
      <FoodAutocomplete onSelect={(f) => open(f.id)} onCreateNew={(name) => setCreating(name)} />
      <View className="mt-3 flex-row">
        <Button onPress={() => setCreating('')}><Icon as={Plus} /><Text>{t('product.new')}</Text></Button>
      </View>
      <Heading>{t('product.custom')}</Heading>
      {list.isPending && <ActivityIndicator color={colors.ink} />}
      {list.isError && <Muted>{t('app.error')}</Muted>}
      <View className="gap-2">
        {list.data?.map((f) => (
          <LinkRow key={f.id} href={{ pathname: '/admin/products/[id]', params: { id: f.id } }} title={pickText(f.name, lang)?.text ?? '?'}
            extra={f.brand ? <Text className="text-muted-foreground text-sm">{f.brand}</Text> : undefined} />
        ))}
      </View>
      <NewProductDialog visible={creating !== null} initialName={creating ?? ''} onClose={() => setCreating(null)}
        onCreated={(f) => { setCreating(null); void list.refetch(); open(f.id); }} />
    </PageFrame>
  );
}

