import { Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react-native';
import { pickText, type RecipeSummary } from '@recipes/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useLang } from '../lib/i18n';
import { formatMinutes, formatNumber } from '../lib/format';
import { LangBadge } from './LangBadge';

export function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const title = pickText(recipe.title, lang);
  const value = (n: 'kcal' | 'protein', text: string) => (recipe.incomplete.includes(n) ? `≥ ${text}` : text);
  const incomplete = recipe.incomplete.includes('kcal') || recipe.incomplete.includes('protein');
  return (
    <Link href={`/recipes/${recipe.slug}`} asChild>
      <Pressable accessibilityRole="link" className="group rounded-xl">
        <Card className="web:transition-shadow web:group-hover:shadow-md web:group-hover:border-ring/40 gap-3 py-4">
          <CardHeader className="flex-row items-center px-4">
            <CardTitle className="font-serif-bold shrink text-lg leading-tight">{title?.text}</CardTitle>
            {title?.isFallback && <LangBadge lang={title.lang} />}
          </CardHeader>
          <CardContent className="gap-1.5 px-4">
            <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
              <Text className="text-sm font-semibold">{value('kcal', `${formatNumber(recipe.perServing.kcal, lang)} kcal`)}</Text>
              <Text className="text-sm">{value('protein', `${formatNumber(recipe.perServing.protein, lang)} g ${t('nutrients.protein').toLowerCase()}`)}</Text>
              {incomplete && <Text className="text-ring text-xs italic">{t('nutrition.incomplete')}</Text>}
            </View>
            <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
              <View className="flex-row items-center gap-1">
                <Icon as={Clock} size={13} className="text-muted-foreground" />
                <Text className="text-muted-foreground text-[13px]">
                  {formatMinutes(recipe.totalMinutes, t)}
                  {recipe.chillMinutes > 0 ? ` · ${t('list.chill', { time: formatMinutes(recipe.chillMinutes, t) })}` : ''}
                </Text>
              </View>
              <Text className="text-muted-foreground text-[13px]">
                {recipe.equipment.length ? recipe.equipment.map((e) => t(`equipment.${e}`)).join(', ') : t('equipment.none')}
              </Text>
            </View>
          </CardContent>
        </Card>
      </Pressable>
    </Link>
  );
}
