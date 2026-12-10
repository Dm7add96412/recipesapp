import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { router } from 'expo-router';
import { View, Text, StyleSheet, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { buildImportPrompt, importMatchResultSchema, parseImportedRecipes, pickText } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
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
  const { lang } = useLang();
  // The pasted recipes, reviewed one after another; null while on the paste step. `order` holds each
  // queued draft's place in the pasted answer.
  const [queue, setQueue] = useState<{ drafts: ImportDraftWithMatches[]; order: number[]; text: string } | null>(null);
  const [index, setIndex] = useState(0);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  // Which recipes of a pasted answer are saved already, so Back + Create draft doesn't save them twice.
  const [saved, setSaved] = useState<{ text: string; places: number[]; total: number } | null>(null);
  const top = useRef<ComponentRef<typeof View>>(null);

  // Each next draft starts at the top of the page, where its counter and title are.
  useEffect(() => {
    if (queue && Platform.OS === 'web') (top.current as unknown as HTMLElement | null)?.scrollIntoView?.({ block: 'start' });
  }, [queue, index]);

  if (queue) {
    const count = queue.drafts.length;
    const many = count > 1;
    const progress = t('import.progress', { n: index + 1, count })
      + (lastSaved ? ` · ${t('import.saved', { title: lastSaved })}` : '');
    const next = () => {
      if (index + 1 < count) setIndex(index + 1);
      else router.replace('/admin'); // where the recipe list is
    };
    const markSaved = () => setSaved((s) => ({
      text: queue.text, total: s?.text === queue.text ? s.total : queue.order.length + (s?.places.length ?? 0),
      places: [...(s?.text === queue.text ? s.places : []), queue.order[index]!],
    }));
    return (
      <View ref={top} style={styles.wrap}>
        {many && (
          <View>
            <Heading>{t('import.progress', { n: index + 1, count })}</Heading>
            {lastSaved && <Text style={styles.ok}>{t('import.saved', { title: lastSaved })}</Text>}
          </View>
        )}
        <RecipeEditor
          key={index}
          initial={queue.drafts[index]!}
          extra={(d) => <TranslationPromptPanel d={d} />}
          // Back returns to the paste step; the pasted text is still there. Saved recipes stay saved.
          onBack={() => setQueue(null)}
          {...(many ? {
            footerNote: progress,
            onSaved: (r) => { markSaved(); setLastSaved(pickText(r.title, lang)?.text ?? ''); next(); },
            onSkip: () => { setLastSaved(null); next(); },
          } : {})}
        />
      </View>
    );
  }

  const copy = async () => {
    try { await Clipboard.setStringAsync(buildImportPrompt()); setCopied('ok'); } catch { setCopied('failed'); }
  };
  const done = saved && saved.text === text ? saved : null;
  const create = async () => {
    const parsed = parseImportedRecipes(text);
    if (!parsed.ok) { setErrors(parsed.errors); return; }
    // Same answer as before: continue with the recipes not saved yet.
    const order = parsed.drafts.map((_, i) => i).filter((i) => !done?.places.includes(i));
    if (!order.length) { setErrors([t('import.allSaved')]); return; }
    setErrors([]); setBusy(true);
    try {
      // One match call per recipe: the endpoint takes at most 100 names.
      const drafts = order.map((i) => parsed.drafts[i]!);
      const results = await Promise.all(drafts.map((draft) =>
        apiSend('POST', '/api/admin/import/match', { names: draft.ingredients.map((i) => i.name) }, matchResponse)));
      setQueue({ drafts: drafts.map((draft, i) => ({ draft, matches: results[i]!.matches })), order, text });
      setIndex(0); setLastSaved(null);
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
      {done && <Text style={styles.ok}>{t('import.alreadySaved', { n: done.places.length, count: done.total })}</Text>}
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
