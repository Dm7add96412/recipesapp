import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { NUTRIENTS, foodSummarySchema, pickText, type FoodSummary, type GroupSummary, type LocalizedText } from '@recipes/shared';
import { apiSend, ApiError } from '../../lib/api';
import { queryClient } from '../../lib/query';
import { useLang } from '../../lib/i18n';
import { formatNumber } from '../../lib/format';
import { ProductForm } from './ProductForm';
import { ConversionEditor } from './ConversionEditor';
import { GroupPicker } from './GroupPicker';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { Title, Muted } from '../Typography';
import { colors, fonts } from '../../theme';

const usedInSchema = z.object({ error: z.literal('food_in_use'), recipes: z.array(z.object({ slug: z.string(), title: z.record(z.string(), z.string()) })) });

export function ProductDetail({ food: initial, groups }: { food: FoodSummary; groups: GroupSummary[] }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [food, setFood] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const [usedIn, setUsedIn] = useState<Array<{ slug: string; title: LocalizedText }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const name = pickText(food.name, lang);

  const saved = (f: FoodSummary) => { setFood(f); void queryClient.invalidateQueries(); };

  const remove = async () => {
    if (!confirm) { setConfirm(true); return; }
    setConfirm(false); setError(null);
    try {
      await apiSend('DELETE', `/api/admin/foods/${food.id}`, undefined, z.null());
      await queryClient.invalidateQueries();
      router.replace('/admin/products');
    } catch (e) {
      const parsed = e instanceof ApiError && e.status === 409 ? usedInSchema.safeParse(e.body) : null;
      if (parsed?.success) setUsedIn(parsed.data.recipes);
      else setError(t('app.error'));
    }
  };

  return (
    <View style={styles.wrap}>
      <Title>{name?.text}</Title>
      <Muted style={styles.center}>{t(`source.${food.source}`)}{food.brand ? ` · ${food.brand}` : ''}</Muted>
      {food.source === 'custom' ? (
        <>
          <ProductForm
            initial={{ name: food.name, ...(food.brand ? { brand: food.brand } : {}), per100g: food.per100g as never,
              gramsPerDl: food.conversion.gramsPerDl, portions: food.conversion.portions, groupIds: food.groupIds }}
            submitError={error}
            onSubmit={async (input) => {
              setError(null);
              try {
                saved(await apiSend('PUT', `/api/admin/foods/${food.id}`, { ...input, groupIds: food.groupIds }, foodSummarySchema));
                setStatus(t('editor.saved'));
              } catch { setStatus(null); setError(t('product.saveFailed')); }
            }}
            status={status && (
              <View style={styles.badge} testID="saved-badge" accessibilityLiveRegion="polite">
                <Text style={styles.badgeText}>✓ {status}</Text>
              </View>
            )}
            actions={(
              <>
                <Button variant="destructive" onPress={remove}><UiText>{confirm ? t('app.confirmDelete') : t('app.delete')}</UiText></Button>
                {confirm && <Button variant="outline" onPress={() => setConfirm(false)}><UiText>{t('app.cancel')}</UiText></Button>}
              </>
            )}
          />
        </>
      ) : (
        <>
          <Muted>{t('product.readOnlyFineli')}</Muted>
          <View style={styles.table}>
            {NUTRIENTS.map((n) => (
              <View key={n} style={styles.tr}>
                <Text style={styles.th}>{t(`nutrients.${n}`)}</Text>
                <Text style={styles.td}>{food.per100g[n] === null ? '–' : `${formatNumber(food.per100g[n]!, lang, 1)} ${n === 'kcal' ? 'kcal' : 'g'}`}</Text>
              </View>
            ))}
          </View>
          <ConversionEditor food={food} onSaved={saved} />
        </>
      )}
      <GroupPicker food={food} groups={groups} onSaved={saved} />
      {usedIn && (
        <View style={styles.used}>
          <Text style={styles.usedTitle}>{t('product.usedIn')}</Text>
          {usedIn.map((r) => (
            <Link key={r.slug} href={`/recipes/${r.slug}`} style={styles.link}>{pickText(r.title, lang)?.text ?? r.slug}</Link>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  center: { textAlign: 'center' },
  table: { borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.ink },
  tr: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: colors.line },
  th: { fontFamily: fonts.serif, color: colors.ink },
  td: { fontFamily: fonts.serifBold, color: colors.ink },
  used: { borderWidth: 1, borderColor: colors.rule, borderRadius: 4, padding: 10, gap: 4 },
  usedTitle: { fontWeight: '700', color: colors.rule },
  link: { color: colors.rule, textDecorationLine: 'underline' },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
    backgroundColor: '#E3EDDC', borderWidth: 1, borderColor: colors.ok },
  badgeText: { color: colors.ok, fontWeight: '700', fontSize: 13 },
});
