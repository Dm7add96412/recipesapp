import { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { pickText, type FoodSummary, type GroupSummary } from '@recipes/shared';
import { useFoodSearch } from '../hooks/useFoodSearch';
import { useLang } from '../lib/i18n';
import { fold } from '../lib/text';
import { LangBadge } from './LangBadge';
import { colors, fonts } from '../theme';

type Row =
  | { kind: 'group'; group: GroupSummary }
  | { kind: 'food'; food: FoodSummary }
  | { kind: 'new'; name: string };

export interface FoodAutocompleteProps {
  onSelect(food: FoodSummary): void;
  onCreateNew?(typed: string): void;
  groups?: GroupSummary[];
  onSelectGroup?(group: GroupSummary): void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function FoodAutocomplete({ onSelect, onCreateNew, groups, onSelectGroup, placeholder, autoFocus }: FoodAutocompleteProps) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const { results, loading } = useFoodSearch(q);
  const term = q.trim();

  const rows: Row[] = useMemo(() => {
    if (term.length < 2) return [];
    const f = fold(term);
    const groupRows: Row[] = (groups ?? [])
      .filter((g) => [g.name.en, g.name.fi].some((n) => n && fold(n).includes(f)))
      .slice(0, 3)
      .map((group) => ({ kind: 'group', group }));
    const foodRows: Row[] = results.map((food) => ({ kind: 'food', food }));
    // Fuzzy hits are common for brand products, so creating a new product is always offered (last).
    const exact = results.some((r) => [r.name.en, r.name.fi].some((n) => n && fold(n) === f));
    const newRow: Row[] = !loading && !exact && onCreateNew ? [{ kind: 'new', name: term }] : [];
    return [...groupRows, ...foodRows, ...newRow];
  }, [term, groups, results, loading, onCreateNew]);

  const choose = (row: Row) => {
    if (row.kind === 'food') onSelect(row.food);
    else if (row.kind === 'group') onSelectGroup?.(row.group);
    else onCreateNew?.(row.name);
    setQ('');
    setActive(0);
  };

  const onKeyPress = (e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
    const key = e.nativeEvent.key;
    if (!rows.length) return;
    if (key === 'ArrowDown') { setActive((a) => Math.min(a + 1, rows.length - 1)); e.preventDefault?.(); }
    if (key === 'ArrowUp') { setActive((a) => Math.max(a - 1, 0)); e.preventDefault?.(); }
    if (key === 'Enter') { const row = rows[active]; if (row) choose(row); e.preventDefault?.(); }
  };

  return (
    <View style={styles.wrap}>
      <TextInput
        value={q}
        onChangeText={(v) => { setQ(v); setActive(0); }}
        onKeyPress={onKeyPress}
        placeholder={placeholder ?? t('search.placeholder')}
        placeholderTextColor={colors.inkSoft}
        autoFocus={autoFocus}
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={placeholder ?? t('search.placeholder')}
        style={styles.input}
      />
      {loading && <ActivityIndicator style={styles.spinner} color={colors.inkSoft} size="small" />}
      {rows.length > 0 && (
        <View style={styles.list} accessibilityRole="list">
          {rows.map((row, i) => (
            <Pressable key={row.kind === 'food' ? row.food.id : row.kind === 'group' ? `g-${row.group.id}` : 'new'}
              onPress={() => choose(row)} style={[styles.row, i === active && styles.rowActive]} accessibilityRole="button">
              <RowContent row={row} lang={lang} t={t} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function RowContent({ row, lang, t }: { row: Row; lang: 'en' | 'fi'; t: TFunction }) {
  if (row.kind === 'new') return <Text style={styles.newText}>{t('search.addNew', { name: row.name })}</Text>;
  const name = pickText(row.kind === 'food' ? row.food.name : row.group.name, lang);
  return (
    <View style={styles.rowInner}>
      <Text style={styles.name} numberOfLines={1}>{name?.text ?? '?'}</Text>
      {name?.isFallback && <LangBadge lang={name.lang} />}
      {row.kind === 'food' && row.food.brand && <Text style={styles.brand}>{row.food.brand}</Text>}
      <Text style={[styles.badge, row.kind === 'food' && row.food.source === 'custom' && styles.badgeCustom]}>
        {row.kind === 'group' ? t('filters.group') : t(`source.${row.food.source}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', zIndex: 10 },
  input: {
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, paddingHorizontal: 10, paddingVertical: 8,
    borderRadius: 4, fontSize: 16, color: colors.ink, fontFamily: fonts.serif,
  },
  spinner: { position: 'absolute', right: 10, top: 10 },
  list: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, borderRadius: 4, marginTop: 2 },
  row: { paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.parchment },
  rowActive: { backgroundColor: colors.parchment },
  rowInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, color: colors.ink, fontSize: 15 },
  brand: { color: colors.inkSoft, fontSize: 12 },
  badge: { marginLeft: 'auto', fontSize: 11, color: colors.inkSoft, borderWidth: 1, borderColor: colors.line, borderRadius: 3, paddingHorizontal: 4 },
  badgeCustom: { color: colors.rule, borderColor: colors.rule },
  newText: { color: colors.rule, fontStyle: 'italic' },
});
