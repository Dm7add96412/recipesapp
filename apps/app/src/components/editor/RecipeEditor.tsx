import { useState, type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { CATEGORIES, EQUIPMENT, pickText, recipeDetailSchema, type RecipeDetail } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import { apiSend } from '../../lib/api';
import { queryClient } from '../../lib/query';
import { useRecipeDraft, type ImportDraftWithMatches, type RecipeDraftApi } from '../../hooks/useRecipeDraft';
import { LocalizedTextField } from './LocalizedTextField';
import { ScreenFooter } from '../ScreenFooter';
import { IngredientRowEditor } from './IngredientRowEditor';
import { NutritionPreview } from './NutritionPreview';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { ToggleChip } from '../ToggleChip';
import { Heading } from '../Typography';
import { colors, fonts } from '../../theme';
import { ConfirmDelete } from '../ConfirmDelete';
import { Plus } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';

export function RecipeEditor({ initial, recipeId, extra, onBack, onSaved, onSkip, footerNote }: {
  initial?: RecipeDetail | ImportDraftWithMatches;
  recipeId?: string;
  /** Rendered under the editor (the translation panel, Task 21). */
  extra?: (d: RecipeDraftApi) => ReactNode;
  /** Shows a Back button next to Save that calls this. */
  onBack?: () => void;
  /** Called with the saved recipe instead of opening its page (the import queue moves on). */
  onSaved?: (saved: RecipeDetail) => void;
  /** Shows a Skip button that calls this (the import queue drops this draft). */
  onSkip?: () => void;
  /** A line shown next to the buttons in the footer (the import queue's progress). */
  footerNote?: string;
}) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const d = useRecipeDraft(initial);
  const { draft } = d;
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // The error list waits for the first Save press, so a new recipe doesn't open full of complaints.
  const [triedSave, setTriedSave] = useState(false);
  const check = d.toInput();

  const save = async () => {
    setTriedSave(true);
    if (!check.ok) return;
    setBusy(true); setSaveError(null);
    try {
      const saved = recipeId
        ? await apiSend('PUT', `/api/admin/recipes/${recipeId}`, check.input, recipeDetailSchema)
        : await apiSend('POST', '/api/admin/recipes', check.input, recipeDetailSchema);
      await queryClient.invalidateQueries();
      if (onSaved) onSaved(saved);
      else router.replace(`/recipes/${saved.slug}`);
    } catch {
      setSaveError(t('app.error'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!recipeId) return;
    setBusy(true);
    try {
      await apiSend('DELETE', `/api/admin/recipes/${recipeId}`, undefined, z.null());
      await queryClient.invalidateQueries();
      router.replace('/admin');
    } catch {
      setSaveError(t('app.error'));
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <LocalizedTextField label={t('editor.title')} value={draft.title} onChange={d.setTitle} />
      <LocalizedTextField label={t('editor.intro')} value={draft.intro} onChange={d.setIntro} multiline />
      <View style={styles.grid}>
        <View style={styles.cell}><Field label={t('editor.servings')} value={draft.servingsText} onChangeText={d.setServingsText} inputMode="numeric" /></View>
        <View style={styles.cell}><Field label={t('editor.totalMinutes')} value={draft.totalText} onChangeText={d.setTotalText} inputMode="numeric" /></View>
        <View style={styles.cell}><Field label={t('editor.activeMinutes')} value={draft.activeText} onChangeText={d.setActiveText} inputMode="numeric" /></View>
        <View style={styles.cell}><Field label={t('editor.chillMinutes')} value={draft.chillText} onChangeText={d.setChillText} inputMode="numeric" /></View>
      </View>
      <Text style={styles.label}>{t('filters.equipment')}</Text>
      <View style={styles.chips}>
        {EQUIPMENT.map((e) => {
          const on = draft.equipment.includes(e);
          return <ToggleChip key={e} label={t(`equipment.${e}`)} selected={on}
            onPress={() => d.setEquipment(on ? draft.equipment.filter((x) => x !== e) : [...draft.equipment, e])} />;
        })}
      </View>
      <Text style={styles.label}>{t('editor.category')}</Text>
      <View style={styles.chips}>
        {CATEGORIES.map((c) => <ToggleChip key={c} label={t(`category.${c}`)} selected={draft.category === c} onPress={() => d.setCategory(c)} />)}
      </View>
      <Field label={t('editor.tags')} value={draft.tagsText} onChangeText={d.setTagsText} />

      <Heading>{t('editor.ingredients')}</Heading>
      {draft.lines.map((line, i) => (
        <IngredientRowEditor key={i} line={line} index={i} count={draft.lines.length}
          onChange={(p) => d.updateLine(i, p)} onRemove={() => d.removeLine(i)} onMove={(delta) => d.moveLine(i, delta)} />
      ))}
      <Button variant="outline" onPress={d.addLine} style={styles.add}><Icon as={Plus} /><UiText>{t('editor.addIngredient')}</UiText></Button>
      <NutritionPreview result={d.nutrition} />

      <Heading>{t('editor.steps')}</Heading>
      {draft.steps.map((s, i) => (
        <View key={i} style={styles.step}>
          <Text style={styles.num}>{i + 1}.</Text>
          <View style={styles.flex}>
            <LocalizedTextField label={t('editor.steps')} value={s.text} onChange={(text) => d.updateStep(i, { text })} multiline />
            <View style={styles.stepFoot}>
              <View style={styles.timer}><Field label={t('editor.timer')} value={s.timerText} inputMode="numeric" onChangeText={(v) => d.updateStep(i, { timerText: v })} /></View>
              <Button variant="outline" onPress={() => d.moveStep(i, -1)} disabled={i === 0}><UiText>↑</UiText></Button>
              <Button variant="outline" onPress={() => d.moveStep(i, 1)} disabled={i === draft.steps.length - 1}><UiText>↓</UiText></Button>
              <Button variant="outline" onPress={() => d.removeStep(i)}><UiText>{t('editor.remove')}</UiText></Button>
            </View>
          </View>
        </View>
      ))}
      <Button variant="outline" onPress={d.addStep} style={styles.add}><Icon as={Plus} /><UiText>{t('editor.addStep')}</UiText></Button>

      <LocalizedTextField label={t('editor.notes')} value={draft.notes} onChange={d.setNotes} multiline />
      {extra?.(d)}

      <ScreenFooter>
        {triedSave && !check.ok && (
          <View style={styles.errors} accessibilityRole="alert">
            <Text style={styles.errorsTitle}>{t('editor.errors')}</Text>
            {check.errors.map((e) => <Text key={e} style={styles.error}>{e}</Text>)}
          </View>
        )}
        {saveError && <Text style={styles.error}>{saveError}</Text>}
        <View style={styles.footer}>
          <Button onPress={save} busy={busy}><UiText>{t('app.save')}</UiText></Button>
          {onBack && <Button variant="outline" onPress={onBack} disabled={busy}><UiText>{t('app.back')}</UiText></Button>}
          {onSkip && <Button variant="ghost" onPress={onSkip} disabled={busy}><UiText>{t('app.skip')}</UiText></Button>}
          {footerNote && <Text style={styles.footerNote}>{footerNote}</Text>}
          {recipeId && (
            <ConfirmDelete title={t('app.confirmDelete')} description={pickText(draft.title, lang)?.text} onConfirm={remove}
              trigger={<Button variant="destructive" disabled={busy}><UiText>{t('app.delete')}</UiText></Button>} />
          )}
        </View>
      </ScreenFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexBasis: 150, flexGrow: 1 },
  label: { fontFamily: fonts.serifBold, fontSize: 14, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  add: { alignSelf: 'flex-start' },
  step: { flexDirection: 'row', gap: 8 },
  num: { fontFamily: fonts.serifBold, color: colors.rule, fontSize: 18, paddingTop: 20 },
  flex: { flex: 1, gap: 6 },
  stepFoot: { flexDirection: 'row', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' },
  timer: { width: 120 },
  errors: { borderWidth: 1, borderColor: colors.danger, borderRadius: 4, padding: 10, gap: 2 },
  errorsTitle: { fontWeight: '700', color: colors.danger },
  error: { color: colors.danger, paddingLeft: 8 },
  footer: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' },
  footerNote: { color: colors.inkSoft, fontSize: 13 },
});
