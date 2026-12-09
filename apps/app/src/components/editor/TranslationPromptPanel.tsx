import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { applyRecipeTexts, buildTranslationPrompt, extractRecipeTexts, parseTranslationResponse } from '@recipes/shared';
import type { RecipeDraftApi } from '../../hooks/useRecipeDraft';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { ToggleChip } from '../ToggleChip';
import { Heading } from '../Typography';
import { colors } from '../../theme';
import { Copy } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';

/** Copy-prompt translation: only the draft changes, nothing is saved. */
export function TranslationPromptPanel({ d }: { d: RecipeDraftApi }) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const { draft } = d;
  const bearing = { title: draft.title, intro: draft.intro, notes: draft.notes, steps: draft.steps, ingredients: draft.lines };

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(buildTranslationPrompt(extractRecipeTexts(bearing)));
      setErrors([]);
      setStatus(t('import.copied'));
    } catch {
      setStatus(null);
      setErrors([t('import.copyFailed')]);
    }
  };
  const apply = () => {
    const res = parseTranslationResponse(answer, { steps: draft.steps.length, ingredients: draft.lines.length });
    if (!res.ok) { setErrors(res.errors); setStatus(null); return; }
    const next = applyRecipeTexts(bearing, res.texts, { overwrite });
    d.setTexts({ title: next.title, intro: next.intro ?? {}, notes: next.notes ?? {}, steps: next.steps, lines: next.ingredients });
    setErrors([]);
    setAnswer('');
    setStatus(t('translate.applied'));
  };

  return (
    <View style={styles.box}>
      <Heading>{t('translate.title')}</Heading>
      <Button variant="outline" onPress={copy} style={styles.left}><Icon as={Copy} /><UiText>{t('translate.copyPrompt')}</UiText></Button>
      <Field label={t('translate.paste')} value={answer} onChangeText={setAnswer} multiline />
      <View style={styles.row}>
        <ToggleChip label={t('translate.overwrite')} selected={overwrite} onPress={() => setOverwrite((o) => !o)} />
        <Button onPress={apply} disabled={!answer.trim()}><UiText>{t('translate.apply')}</UiText></Button>
      </View>
      {errors.map((e, i) => <Text key={i} style={styles.error}>{e}</Text>)}
      {status && <Text style={styles.ok}>{status}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  left: { alignSelf: 'flex-start' },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' },
  error: { color: colors.danger },
  ok: { color: colors.ok },
});
