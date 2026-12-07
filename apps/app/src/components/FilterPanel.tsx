import { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  EQUIPMENT, parseAmount, pickText, foodSummarySchema, type RecipeFilter, type GroupSummary, type LocalizedText,
} from '@recipes/shared';
import { apiGet } from '../lib/api';
import { useLang } from '../lib/i18n';
import { formatMinutes } from '../lib/format';
import { FoodAutocomplete } from './FoodAutocomplete';
import { ToggleChip, RemovableChip } from './Chip';
import { colors, fonts } from '../theme';

type NumKey = 'kcalMin' | 'kcalMax' | 'carbsMin' | 'carbsMax' | 'proteinMin' | 'proteinMax';
type IdKey = 'includeFoods' | 'includeGroups' | 'excludeFoods' | 'excludeGroups';

/** Removes undefined/empty values so filters compare and serialize cleanly. */
export function compact(f: RecipeFilter): RecipeFilter {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== false && v !== '' && !(Array.isArray(v) && !v.length))) as RecipeFilter;
}

export function countActive(f: RecipeFilter): number {
  return Object.keys(compact({ ...f, q: undefined })).length;
}

function NumberField({ label, value, onChange }: { label: string; value?: number; onChange(v: number | undefined): void }) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => {
    if (value === undefined && text !== '' && parseAmount(text) !== null) setText('');
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <TextInput
      value={text}
      accessibilityLabel={label}
      placeholder={label.split(' ').pop()}
      placeholderTextColor={colors.inkSoft}
      inputMode="decimal"
      style={styles.num}
      onChangeText={(v) => {
        setText(v);
        if (v.trim() === '') onChange(undefined);
        else { const n = parseAmount(v); if (n !== null) onChange(n); }
      }}
    />
  );
}

const CHILL_OPTIONS = [0, 30, 60, 240];
const TOTAL_OPTIONS = [15, 30, 60, 120];

export function FilterPanel({ value, onChange, groups, columns }: {
  value: RecipeFilter; onChange(f: RecipeFilter): void; groups: GroupSummary[]; /** Lay fields out in columns (wide screens). */ columns?: boolean;
}) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [foodNames, setFoodNames] = useState<Record<string, LocalizedText>>({});
  const set = (patch: Partial<RecipeFilter>) => onChange(compact({ ...value, ...patch }));

  const foodIds = [...(value.includeFoods ?? []), ...(value.excludeFoods ?? [])];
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

  const nutrientRow = (label: string, min: NumKey, max: NumKey) => (
    <View style={[styles.field, columns && styles.col]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <NumberField label={`${label} ${t('filters.min')}`} value={value[min]} onChange={(v) => set({ [min]: v })} />
        <Text style={styles.dash}>–</Text>
        <NumberField label={`${label} ${t('filters.max')}`} value={value[max]} onChange={(v) => set({ [max]: v })} />
      </View>
    </View>
  );

  const ingredientSection = (mode: 'include' | 'exclude') => {
    const foodKey: IdKey = mode === 'include' ? 'includeFoods' : 'excludeFoods';
    const groupKey: IdKey = mode === 'include' ? 'includeGroups' : 'excludeGroups';
    const label = t(`filters.${mode}`);
    return (
      <View style={[styles.field, columns && styles.col]}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.chips}>
          {(value[groupKey] ?? []).map((id) => {
            const n = nameOf('group', id);
            return <RemovableChip key={id} label={n} tone={mode === 'exclude' ? 'exclude' : 'normal'} removeLabel={`${t('editor.remove')} ${n}`} onRemove={() => remove(groupKey, id)} />;
          })}
          {(value[foodKey] ?? []).map((id) => {
            const n = nameOf('food', id);
            return <RemovableChip key={id} label={n} tone={mode === 'exclude' ? 'exclude' : 'normal'} removeLabel={`${t('editor.remove')} ${n}`} onRemove={() => remove(foodKey, id)} />;
          })}
        </View>
        <FoodAutocomplete
          placeholder={label}
          groups={groups}
          onSelectGroup={(g) => add(groupKey, g.id)}
          onSelect={(f) => { setFoodNames((m) => ({ ...m, [f.id]: f.name })); add(foodKey, f.id); }}
        />
      </View>
    );
  };

  return (
    <View style={[styles.panel, columns && styles.grid]}>
      {nutrientRow(t('filters.kcal'), 'kcalMin', 'kcalMax')}
      {nutrientRow(t('filters.carbs'), 'carbsMin', 'carbsMax')}
      {nutrientRow(t('filters.protein'), 'proteinMin', 'proteinMax')}
      <View style={[styles.field, columns && styles.col]}>
        <Text style={styles.label}>{t('filters.equipment')}</Text>
        <View style={styles.chips}>
          <ToggleChip label={t('equipment.none')} selected={!!value.noCooking} onPress={() => set({ noCooking: !value.noCooking })} />
          {EQUIPMENT.map((e) => {
            const on = value.equipment?.includes(e) ?? false;
            return <ToggleChip key={e} label={t(`equipment.${e}`)} selected={on}
              onPress={() => set({ equipment: on ? value.equipment!.filter((x) => x !== e) : [...(value.equipment ?? []), e] })} />;
          })}
        </View>
      </View>
      <View style={[styles.field, columns && styles.col]}>
        <Text style={styles.label}>{t('filters.maxChill')}</Text>
        <View style={styles.chips}>
          <ToggleChip label={t('filters.any')} selected={value.maxChillMinutes === undefined} onPress={() => set({ maxChillMinutes: undefined })} />
          {CHILL_OPTIONS.map((m) => (
            <ToggleChip key={m} label={formatMinutes(m, t)} selected={value.maxChillMinutes === m} onPress={() => set({ maxChillMinutes: m })} />
          ))}
        </View>
      </View>
      <View style={[styles.field, columns && styles.col]}>
        <Text style={styles.label}>{t('filters.maxTotal')}</Text>
        <View style={styles.chips}>
          <ToggleChip label={t('filters.any')} selected={value.maxTotalMinutes === undefined} onPress={() => set({ maxTotalMinutes: undefined })} />
          {TOTAL_OPTIONS.map((m) => (
            <ToggleChip key={m} label={formatMinutes(m, t)} selected={value.maxTotalMinutes === m} onPress={() => set({ maxTotalMinutes: m })} />
          ))}
        </View>
      </View>
      {ingredientSection('include')}
      {ingredientSection('exclude')}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 16 },
  col: { flexBasis: 300, flexGrow: 1, maxWidth: 520 },
  field: { gap: 6 },
  label: { fontFamily: fonts.serifBold, color: colors.ink, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dash: { color: colors.inkSoft },
  num: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 6, width: 80, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
