import { useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Link, router } from 'expo-router';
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
      <View style={styles.row}>
        <Button onPress={() => setCreating('')}><Text>{t('product.new')}</Text></Button>
      </View>
      <Heading>{t('product.custom')}</Heading>
      {list.isPending && <ActivityIndicator color={colors.ink} />}
      {list.isError && <Muted>{t('app.error')}</Muted>}
      {list.data?.map((f) => (
        <Link key={f.id} href={{ pathname: '/admin/products/[id]', params: { id: f.id } }} style={styles.item}>
          {pickText(f.name, lang)?.text}{f.brand ? ` · ${f.brand}` : ''}
        </Link>
      ))}
      <NewProductDialog visible={creating !== null} initialName={creating ?? ''} onClose={() => setCreating(null)}
        onCreated={(f) => { setCreating(null); void list.refetch(); open(f.id); }} />
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginTop: 12 },
  item: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, color: colors.ink, fontSize: 16 },
});
