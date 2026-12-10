import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { availableUnits, parseAmount, pickText, unitLabel, type FoodSummary, type UnitTarget } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import { lineGrams, type DraftLine } from '../../hooks/useRecipeDraft';
import { FoodAutocomplete } from '../FoodAutocomplete';
import { NewProductDialog } from '../products/NewProductDialog';
import { LocalizedTextField } from './LocalizedTextField';
import { ToggleChip } from '../ToggleChip';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react-native';
import { LangBadge } from '../LangBadge';
import { colors, fonts } from '../../theme';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const ALL: UnitTarget[] = (['g', 'kg', 'ml', 'dl', 'l', 'tsp', 'tbsp'] as const).map((unit) => ({ unit }));

export function unitOptions(line: DraftLine): UnitTarget[] {
  const portions: UnitTarget[] = (line.food?.conversion.portions ?? []).map((p) => ({ unit: 'portion', portionKey: p.key }));
  if (!line.food || !line.unit) return [...ALL, ...portions];
  const opts = availableUnits({ amount: 1, unit: line.unit, ...(line.portionKey ? { portionKey: line.portionKey } : {}) }, line.food.conversion);
  return opts.length ? opts : [...ALL, ...portions];
}

function adoptFood(line: DraftLine, food: FoodSummary): Partial<DraftLine> {
  const keepPortion = line.unit === 'portion' && food.conversion.portions.some((p) => p.key === line.portionKey);
  return {
    food, needsAttention: false, candidates: undefined,
    ...(line.unit === 'portion' && !keepPortion ? { unit: food.conversion.portions[0] ? 'portion' : null, portionKey: food.conversion.portions[0]?.key } : {}),
  };
}

export function IngredientRowEditor({ line, index, count, onChange, onRemove, onMove }: {
  line: DraftLine; index: number; count: number; onChange(p: Partial<DraftLine>): void; onRemove(): void; onMove(delta: number): void;
}) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [creating, setCreating] = useState<string | null>(null);
  const name = pickText(line.food?.name, lang);
  const amount = parseAmount(line.amountText);
  const weightUnknown = !!line.food && !!line.unit && amount !== null && lineGrams(line) === null;
  // An imported line with a product but no amount is flagged like a missing product, until an amount
  // is typed. A missing unit only gets a small note at the unit choices.
  const imported = !!line.food && !!line.originalText;
  const amountMissing = imported && amount === null;
  const unitMissing = imported && amount !== null && !line.unit;
  const flagged = line.needsAttention || amountMissing;

  return (
    <Card testID="ingredient-row" className={cn('gap-2 p-2.5', flagged && 'border-ring bg-destructive/10 border-2')}>
      <View style={styles.top}>
        <Text style={styles.num}>{index + 1}.</Text>
        <View style={styles.flex}>
          {line.food ? (
            <View style={styles.chosen}>
              <Text style={styles.name}>{name?.text}</Text>
              {name?.isFallback && <LangBadge lang={name.lang} />}
              <Badge variant="outline"><UiText className="text-muted-foreground text-[11px]">{t(`source.${line.food.source}`)}</UiText></Badge>
              <Button variant="ghost" size="sm" onPress={() => onChange({ food: null })}><Icon as={Pencil} /><UiText>{t('editor.change')}</UiText></Button>
            </View>
          ) : (
            <FoodAutocomplete onSelect={(f) => onChange(adoptFood(line, f))} onCreateNew={(typed) => setCreating(typed)} />
          )}
        </View>
        <View style={styles.actions}>
          <Button variant="ghost" size="icon" onPress={() => onMove(-1)} disabled={index === 0} accessibilityLabel={t('editor.moveUp')}><Icon as={ArrowUp} size={16} /></Button>
          <Button variant="ghost" size="icon" onPress={() => onMove(1)} disabled={index === count - 1} accessibilityLabel={t('editor.moveDown')}><Icon as={ArrowDown} size={16} /></Button>
          <Button variant="ghost" size="icon" onPress={onRemove} accessibilityLabel={t('editor.remove')}><Icon as={Trash2} size={16} className="text-destructive" /></Button>
        </View>
      </View>
      {amountMissing && (
        <Text style={styles.attentionText}>{t('editor.needsAttention', { text: t('editor.amountMissing') })}</Text>
      )}
      {line.needsAttention && line.originalText && (
        <View style={styles.attentionBox}>
          <Text style={styles.attentionText}>{t('editor.needsAttention', { text: line.originalText })}</Text>
          <View style={styles.chips}>
            {(line.candidates ?? []).map((c) => (
              <ToggleChip key={c.id} label={pickText(c.name, lang)?.text ?? '?'} selected={false} onPress={() => onChange(adoptFood(line, c))} />
            ))}
          </View>
          {line.importedName && (
            <Button variant="outline" style={styles.left} onPress={() => setCreating(line.importedName!)}><UiText>{t('search.addNew', { name: line.importedName })}</UiText></Button>
          )}
        </View>
      )}
      <View style={styles.amountRow}>
        <View style={styles.amount}>
          <Field label={t('editor.amount')} value={line.amountText} inputMode="decimal" onChangeText={(v) => onChange({ amountText: v })} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.label}>{t('editor.unit')}</Text>
          <View style={styles.chips}>
            {unitOptions(line).map((o) => {
              const portion = o.unit === 'portion' ? line.food?.conversion.portions.find((p) => p.key === o.portionKey) : undefined;
              const selected = line.unit === o.unit && (o.unit !== 'portion' || line.portionKey === o.portionKey);
              return <ToggleChip key={`${o.unit}-${o.portionKey ?? ''}`} label={unitLabel(o.unit, lang, portion)} selected={selected}
                onPress={() => onChange({ unit: o.unit, portionKey: o.portionKey })} />;
            })}
            {line.unit && <ToggleChip label={t('editor.clearUnit')} selected={false} onPress={() => onChange({ unit: null, portionKey: undefined })} />}
          </View>
          {weightUnknown && <Text style={styles.warn}>{t('editor.weightUnknown')}</Text>}
          {unitMissing && <Text style={styles.warn}>{t('editor.unitMissing')}</Text>}
        </View>
      </View>
      <LocalizedTextField label={t('editor.note')} value={line.note} onChange={(note) => onChange({ note })} />
      <NewProductDialog visible={creating !== null} initialName={creating ?? ''} onClose={() => setCreating(null)}
        onCreated={(f) => { setCreating(null); onChange(adoptFood(line, f)); }} />
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  num: { fontFamily: fonts.serifBold, color: colors.rule, fontSize: 16, paddingTop: 8 },
  flex: { flex: 1 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 6 },
  name: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.ink },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 6 },
  attentionBox: { gap: 6 },
  attentionText: { color: colors.rule, fontStyle: 'italic' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  amountRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  amount: { width: 100 },
  label: { fontFamily: fonts.serifBold, fontSize: 14, color: colors.ink, marginBottom: 4 },
  warn: { color: colors.rule, fontSize: 12, marginTop: 4 },
  left: { alignSelf: 'flex-start' },
});
