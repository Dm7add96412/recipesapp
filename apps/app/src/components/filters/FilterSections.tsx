import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  EQUIPMENT, parseAmount, pickText, foodSummarySchema, type RecipeFilter, type GroupSummary, type LocalizedText,
} from '@recipes/shared';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { apiGet } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { formatMinutes } from '../../lib/format';
import { FoodAutocomplete } from '../FoodAutocomplete';
import { ToggleChip } from '../ToggleChip';
import { RemovableBadge } from '../RemovableBadge';
import { compact } from './summary';

type SectionProps = { value: RecipeFilter; onChange(f: RecipeFilter): void };
type IdKey = 'includeFoods' | 'includeGroups' | 'excludeFoods' | 'excludeGroups';

const patcher = ({ value, onChange }: SectionProps) => (patch: Partial<RecipeFilter>) => onChange(compact({ ...value, ...patch }));

function Heading({ children }: { children: string }) {
  return <Label className="font-serif-bold text-foreground">{children}</Label>;
}

function NumberField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value?: number; onChange(v: number | undefined): void }) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => {
    if (value === undefined && text !== '' && parseAmount(text) !== null) setText('');
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Input
      value={text}
      accessibilityLabel={label}
      placeholder={placeholder}
      inputMode="decimal"
      className="flex-1"
      onChangeText={(raw) => {
        const v = digitsOnly(raw);
        setText(v);
        if (v.trim() === '') onChange(undefined);
        else { const n = parseAmount(v); if (n !== null) onChange(n); }
      }}
    />
  );
}

/** Keeps digits and the first decimal separator (comma or point); drops everything else as it is typed. */
export function digitsOnly(text: string): string {
  let sep = false;
  return [...text].filter((c) => {
    if (c >= '0' && c <= '9') return true;
    if ((c === ',' || c === '.') && !sep) return (sep = true);
    return false;
  }).join('');
}

const RANGE = { kcal: ['kcalMin', 'kcalMax'], carbs: ['carbsMin', 'carbsMax'], protein: ['proteinMin', 'proteinMax'] } as const;

/** Min–max per serving for one nutrient. */
export function NutrientSection(props: SectionProps & { kind: 'kcal' | 'carbs' | 'protein' }) {
  const { t } = useTranslation();
  const set = patcher(props);
  const [min, max] = RANGE[props.kind];
  const label = t(`filters.${props.kind}`);
  return (
    <View className="gap-2">
      <Heading>{label}</Heading>
      <View className="flex-row items-center gap-2">
        <NumberField label={`${label} ${t('filters.min')}`} placeholder={t('filters.min')} value={props.value[min]} onChange={(v) => set({ [min]: v })} />
        <Text className="text-muted-foreground">–</Text>
        <NumberField label={`${label} ${t('filters.max')}`} placeholder={t('filters.max')} value={props.value[max]} onChange={(v) => set({ [max]: v })} />
      </View>
    </View>
  );
}

export function EquipmentSection(props: SectionProps) {
  const { t } = useTranslation();
  const set = patcher(props);
  const { value } = props;
  return (
    <View className="gap-2">
      <Heading>{t('filters.equipment')}</Heading>
      <View className="flex-row flex-wrap gap-1.5">
        <ToggleChip label={t('equipment.none')} selected={!!value.noCooking} onPress={() => set({ noCooking: !value.noCooking })} />
        {EQUIPMENT.map((e) => {
          const on = value.equipment?.includes(e) ?? false;
          return <ToggleChip key={e} label={t(`equipment.${e}`)} selected={on}
            onPress={() => set({ equipment: on ? value.equipment!.filter((x) => x !== e) : [...(value.equipment ?? []), e] })} />;
        })}
      </View>
    </View>
  );
}

const TIME = {
  chill: { key: 'maxChillMinutes', heading: 'filters.maxChill', options: [0, 30, 60, 240] },
  total: { key: 'maxTotalMinutes', heading: 'filters.maxTotal', options: [15, 30, 60, 120] },
} as const;

/** "At most this long" for chilling or for the whole recipe. */
export function TimeSection(props: SectionProps & { kind: 'chill' | 'total' }) {
  const { t } = useTranslation();
  const set = patcher(props);
  const { key, heading, options } = TIME[props.kind];
  const current = props.value[key];
  return (
    <View className="gap-2">
      <Heading>{t(heading)}</Heading>
      <View className="flex-row flex-wrap gap-1.5">
        <ToggleChip label={t('filters.any')} selected={current === undefined} onPress={() => set({ [key]: undefined })} />
        {options.map((m) => (
          <ToggleChip key={m} label={formatMinutes(m, t)} selected={current === m} onPress={() => set({ [key]: m })} />
        ))}
      </View>
    </View>
  );
}

/** One filter for ingredients: what a recipe must contain beside what it must not, in two columns. */
export function IngredientsSection(props: SectionProps & { groups: GroupSummary[] }) {
  return (
    <View className="flex-row gap-3">
      <View className="min-w-0 flex-1"><IngredientSection {...props} mode="include" /></View>
      <View className="min-w-0 flex-1"><IngredientSection {...props} mode="exclude" /></View>
    </View>
  );
}

/** Ingredients or groups a recipe must contain (include) or must not (exclude). */
export function IngredientSection(props: SectionProps & { mode: 'include' | 'exclude'; groups: GroupSummary[] }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { value, mode, groups } = props;
  const set = patcher(props);
  const [foodNames, setFoodNames] = useState<Record<string, LocalizedText>>({});
  const foodKey: IdKey = mode === 'include' ? 'includeFoods' : 'excludeFoods';
  const groupKey: IdKey = mode === 'include' ? 'includeGroups' : 'excludeGroups';

  const foodIds = value[foodKey] ?? [];
  useEffect(() => {
    for (const id of foodIds.filter((id) => !foodNames[id])) {
      apiGet(`/api/foods/${id}`, foodSummarySchema)
        .then((f) => setFoodNames((m) => ({ ...m, [id]: f.name })))
        .catch(() => {});
    }
  }, [foodIds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const nameOf = (kind: 'food' | 'group', id: string) =>
    pickText(kind === 'group' ? groups.find((g) => g.id === id)?.name : foodNames[id], lang)?.text ?? '…';
  const add = (key: IdKey, id: string) => set({ [key]: [...new Set([...(value[key] ?? []), id])] });
  const remove = (key: IdKey, id: string) => set({ [key]: (value[key] ?? []).filter((x) => x !== id) });
  const label = t(`filters.${mode}`);
  const tone = mode === 'exclude' ? 'exclude' : 'normal';
  const chosen = [
    ...(value[groupKey] ?? []).map((id) => ({ id, key: groupKey, name: nameOf('group', id) })),
    ...foodIds.map((id) => ({ id, key: foodKey, name: nameOf('food', id) })),
  ];
  return (
    <View className="gap-2">
      <Text className="text-muted-foreground text-xs font-semibold uppercase">{label}</Text>
      {chosen.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5">
          {chosen.map((c) => (
            <RemovableBadge key={c.id} label={c.name} tone={tone} removeLabel={`${t('editor.remove')} ${c.name}`} onRemove={() => remove(c.key, c.id)} />
          ))}
        </View>
      )}
      <FoodAutocomplete
        placeholder={label}
        groups={groups}
        onSelectGroup={(g) => add(groupKey, g.id)}
        onSelect={(f) => { setFoodNames((m) => ({ ...m, [f.id]: f.name })); add(foodKey, f.id); }}
      />
    </View>
  );
}
