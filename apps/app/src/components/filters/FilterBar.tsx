import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import type { GroupSummary, RecipeFilter } from '@recipes/shared';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { FilterButton } from './FilterButton';
import { EquipmentSection, IngredientsSection, NutrientSection, TimeSection } from './FilterSections';
import { FILTER_KEYS, activeCount, buttonText, compact, countActive, usesBadge, type FilterKey } from './summary';

/**
 * Search plus a row of filter buttons; each opens its options in a popover (wide) or drawer (phone).
 * `wide` comes from the page, which already knows the layout breakpoint.
 */
export function FilterBar({ value, onChange, groups, wide }: {
  value: RecipeFilter; onChange(f: RecipeFilter): void; groups: GroupSummary[]; wide: boolean;
}) {
  const { t } = useTranslation();
  const [openKey, setOpenKey] = useState<FilterKey | null>(null);
  const section = (key: FilterKey) => {
    const p = { value, onChange };
    switch (key) {
      case 'kcal': case 'carbs': case 'protein': return <NutrientSection {...p} kind={key} />;
      case 'equipment': return <EquipmentSection {...p} />;
      case 'chill': case 'total': return <TimeSection {...p} kind={key} />;
      case 'ingredients': return <IngredientsSection {...p} groups={groups} />;
    }
  };
  const buttons = FILTER_KEYS.map((key) => {
    const n = activeCount(value, key);
    return (
      <FilterButton key={key} wide={wide} label={buttonText(value, key, t)} title={t(`filters.button.${key}`)}
        count={usesBadge(key) ? n : 0} active={n > 0}
        open={openKey === key}
        // A late close from the previous filter must not shut the one just opened.
        onOpenChange={(o) => setOpenKey((cur) => (o ? key : cur === key ? null : cur))}
        contentClassName={key === 'ingredients' ? 'w-[36rem] max-w-[95vw]' : undefined}>
        {section(key)}
      </FilterButton>
    );
  });
  const clearAll = countActive(value) > 0 && (
    <Button variant="ghost" size="sm" className="rounded-full" onPress={() => onChange(value.q ? { q: value.q } : {})}>
      <Icon as={X} /><Text>{t('list.clearAll')}</Text>
    </Button>
  );
  return (
    // Pulled out to the scroll view's edges (it pads 12) so the bar reads as part of the header.
    <View className='bg-card border-border -mx-3 -mt-3 mb-3 border-b px-4 py-3'>
      <View className='w-full max-w-[1180px] gap-2.5 self-center'>
      <Input
        value={value.q ?? ''}
        onChangeText={(q) => onChange(compact({ ...value, q }))}
        placeholder={t('list.search')}
        accessibilityLabel={t('list.search')}
      />
      {wide ? (
        <View className="flex-row flex-wrap items-center justify-center gap-2">{buttons}{clearAll}</View>
      ) : (
        // One row that scrolls sideways, so long (Finnish) labels never push the page wider;
        // centred while it fits (flex-grow), scrolling from the left once it doesn't.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="filter-row"
          contentContainerClassName="flex-grow flex-row items-center justify-center gap-2 pr-3">
          {buttons}{clearAll}
        </ScrollView>
      )}
      </View>
    </View>
  );
}
