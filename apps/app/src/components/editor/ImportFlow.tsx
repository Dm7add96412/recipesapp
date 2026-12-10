import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { buildImportPrompt, importMatchResultSchema, parseImportedRecipe } from '@recipes/shared';
import { apiSend } from '../../lib/api';
import type { ImportDraftWithMatches } from '../../hooks/useRecipeDraft';
import { RecipeEditor } from './RecipeEditor';
import { TranslationPromptPanel } from './TranslationPromptPanel';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { Heading, Muted } from '../Typography';
import { colors } from '../../theme';
import { Copy } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';

const matchResponse = z.object({ matches: z.array(importMatchResultSchema) });

export function ImportFlow() {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [initial, setInitial] = useState<ImportDraftWithMatches | null>(null);

  // Back returns to the paste step; the pasted text is still there.
  if (initial) return <RecipeEditor initial={initial} onBack={() => setInitial(null)} extra={(d) => <TranslationPromptPanel d={d} />} />;

  const copy = async () => {
    try { await Clipboard.setStringAsync(buildImportPrompt()); setCopied('ok'); } catch { setCopied('failed'); }
  };
  const create = async () => {
    const parsed = parseImportedRecipe(text);
    if (!parsed.ok) { setErrors(parsed.errors); return; }
    setErrors([]); setBusy(true);
    try {
      const { matches } = await apiSend('POST', '/api/admin/import/match', { names: parsed.draft.ingredients.map((i) => i.name) }, matchResponse);
      setInitial({ draft: parsed.draft, matches });
    } catch {
      setErrors([t('app.error')]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Heading>{t('import.step1')}</Heading>
      <Muted>{t('import.step1Help')}</Muted>
      <View style={styles.row}>
        <Button variant="outline" onPress={copy}><Icon as={Copy} /><UiText>{t('import.copyPrompt')}</UiText></Button>
        {copied === 'ok' && <Text style={styles.ok}>{t('import.copied')}</Text>}
        {copied === 'failed' && <Text style={styles.error}>{t('import.copyFailed')}</Text>}
      </View>
      <Field label={t('import.step2')} value={text} onChangeText={setText} multiline style={styles.paste} />
      {errors.length > 0 && (
        <View style={styles.errors} accessibilityRole="alert">
          <Text style={styles.errorTitle}>{t('import.errors')}</Text>
          {errors.map((e, i) => <Text key={i} style={styles.error}>{e}</Text>)}
        </View>
      )}
      <Button onPress={create} busy={busy} disabled={!text.trim()} style={styles.left}><UiText>{t('import.createDraft')}</UiText></Button>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  paste: { minHeight: 200, fontFamily: 'monospace', fontSize: 13 },
  errors: { borderWidth: 1, borderColor: colors.danger, borderRadius: 4, padding: 10, gap: 2 },
  errorTitle: { fontWeight: '700', color: colors.danger },
  error: { color: colors.danger },
  ok: { color: colors.ok },
  left: { alignSelf: 'flex-start' },
});
