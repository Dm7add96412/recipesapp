import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { foodSummarySchema, pickText, type FoodSummary, type GroupSummary } from '@recipes/shared';
import { apiSend } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { ToggleChip } from '../ToggleChip';
import { Heading } from '../Typography';
import { colors } from '../../theme';

/** Toggling a chip saves the food's groups right away. */
export function GroupPicker({ food, groups, onSaved }: { food: FoodSummary; groups: GroupSummary[]; onSaved(f: FoodSummary): void }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [selected, setSelected] = useState<string[]>(food.groupIds);
  const [error, setError] = useState(false);

  const toggle = async (id: string) => {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    const before = selected;
    setSelected(next); setError(false);
    try {
      onSaved(await apiSend('PUT', `/api/admin/foods/${food.id}/groups`, { groupIds: next }, foodSummarySchema));
    } catch {
      setSelected(before); setError(true);
    }
  };

  return (
    <View style={styles.wrap}>
      <Heading>{t('product.groups')}</Heading>
      <View style={styles.chips}>
        {groups.map((g) => (
          <ToggleChip key={g.id} label={pickText(g.name, lang)?.text ?? '?'} selected={selected.includes(g.id)} onPress={() => void toggle(g.id)} />
        ))}
      </View>
      {error && <Text style={styles.error}>{t('product.saveFailed')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  error: { color: colors.danger },
});
