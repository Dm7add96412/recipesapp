import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text as UiText } from '@/components/ui/text';
import { ArrowLeft, Minus, Plus } from 'lucide-react-native';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { pickText } from '@recipes/shared';
import { useRecipe } from '../../hooks/useRecipe';
import { useLang } from '../../lib/i18n';
import { useWakeLock } from '../../lib/useWakeLock';
import { formatMinutes } from '../../lib/format';
import { ApiError } from '../../lib/api';
import { PageFrame } from '../../components/PageFrame';
import { Title, Body, Muted, Ornament } from '../../components/Typography';
import { LangBadge } from '../../components/LangBadge';
import { IngredientsTab } from '../../components/recipe/IngredientsTab';
import { StepsTab } from '../../components/recipe/StepsTab';
import { NutritionTab } from '../../components/recipe/NutritionTab';
import { colors, fonts } from '../../theme';

type Tab = 'ingredients' | 'steps' | 'nutrition';
const TABS: Tab[] = ['ingredients', 'steps', 'nutrition'];

export default function RecipePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useTranslation();
  const { lang } = useLang();
  const query = useRecipe(slug);
  const recipe = query.data;
  const [tab, setTab] = useState<Tab>('ingredients');
  const [servings, setServings] = useState<number | null>(null);
  useWakeLock(true);
  useEffect(() => { setServings(null); }, [slug]);

  if (query.isPending) return <ActivityIndicator color={colors.ink} style={{ marginTop: 40 }} />;
  if (!recipe) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <PageFrame>
        <Body>{notFound ? t('recipe.notFound') : t('app.error')}</Body>
        <Link href="/" asChild><Button variant="ghost" size="sm" className="self-start"><Icon as={ArrowLeft} /><UiText>{t('app.back')}</UiText></Button></Link>
      </PageFrame>
    );
  }

  const title = pickText(recipe.title, lang);
  const intro = pickText(recipe.intro, lang);
  const s = servings ?? recipe.servings;

  return (
    <PageFrame>
      <Link href="/" asChild><Button variant="ghost" size="sm" className="self-start"><Icon as={ArrowLeft} /><UiText>{t('app.back')}</UiText></Button></Link>
      <View style={styles.titleRow}>
        <Title>{title?.text}</Title>
        {title?.isFallback && <LangBadge lang={title.lang} />}
      </View>
      {intro && <Body style={styles.intro}>{intro.text}</Body>}
      <View style={styles.meta}>
        <View style={styles.stepper}>
          <Muted>{t('recipe.servings')}</Muted>
          <Button variant="outline" size="icon" className="size-8 rounded-full" onPress={() => setServings(Math.max(1, s - 1))} accessibilityLabel="−"><Icon as={Minus} /></Button>
          <Text style={styles.servings}>{s}</Text>
          <Button variant="outline" size="icon" className="size-8 rounded-full" onPress={() => setServings(s + 1)} accessibilityLabel="+"><Icon as={Plus} /></Button>
        </View>
        <Muted>{t('recipe.total')} {formatMinutes(recipe.totalMinutes, t)}</Muted>
        {recipe.activeMinutes ? <Muted>{t('recipe.active')} {formatMinutes(recipe.activeMinutes, t)}</Muted> : null}
        {recipe.chillMinutes > 0 && <Muted>{t('recipe.chill')} {formatMinutes(recipe.chillMinutes, t)}</Muted>}
        <Muted>{recipe.equipment.length ? recipe.equipment.map((e) => t(`equipment.${e}`)).join(', ') : t('equipment.none')}</Muted>
      </View>
      <Ornament />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mb-3.5">
        <TabsList className="h-11 w-full web:w-full">
          {TABS.map((k) => (
            <TabsTrigger key={k} value={k} className={cn('flex-1 py-1.5', tab === k && 'bg-card shadow-sm')}>
              <UiText className={cn('font-serif text-base', tab === k ? 'font-serif-bold text-foreground' : 'text-muted-foreground')}>{t(`recipe.${k}`)}</UiText>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {/* All tabs stay mounted so running timers, ticked steps and unit choices survive tab switches. */}
      <View style={tab === 'ingredients' ? undefined : styles.hidden}><IngredientsTab recipe={recipe} servings={s} /></View>
      <View style={tab === 'steps' ? undefined : styles.hidden}><StepsTab recipe={recipe} /></View>
      <View style={tab === 'nutrition' ? undefined : styles.hidden}><NutritionTab recipe={recipe} /></View>
      {pickText(recipe.notes, lang) && <Muted style={styles.notes}>{pickText(recipe.notes, lang)!.text}</Muted>}
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' },
  intro: { textAlign: 'center', fontStyle: 'italic', marginBottom: 8 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  servings: { fontFamily: fonts.serifBold, fontSize: 18, color: colors.ink, minWidth: 24, textAlign: 'center' },
  notes: { marginTop: 20, fontStyle: 'italic' },
  hidden: { display: 'none' },
});
