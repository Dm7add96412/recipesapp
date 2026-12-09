import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { buildProductPrompt, parseProductReply, type ProductDraft } from '@recipes/shared';
import { Field } from '../Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { Muted } from '../Typography';
import { colors } from '../../theme';

/** Copy-prompt flow for a new product: the reply only fills the form; nothing is saved here. */
export function ProductAiPanel({ onFill }: { onFill(p: ProductDraft): void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  if (!open) {
    return <Button variant="outline" onPress={() => setOpen(true)} style={styles.left}><UiText>{t('productAi.open')}</UiText></Button>;
  }
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(buildProductPrompt());
      setErrors([]);
      setStatus(t('import.copied'));
    } catch {
      setStatus(null);
      setErrors([t('import.copyFailed')]);
    }
  };
  const fill = () => {
    const res = parseProductReply(reply);
    if (!res.ok) { setErrors(res.errors); setStatus(null); return; }
    onFill(res.product);
    setErrors([]);
    setReply('');
    setStatus(t('productAi.filled'));
  };
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{t('productAi.open')}</Text>
      <Muted>{t('productAi.help')}</Muted>
      <Button variant="outline" onPress={copy} style={styles.left}><UiText>{t('import.copyPrompt')}</UiText></Button>
      <Field label={t('productAi.paste')} value={reply} onChangeText={(v) => { setReply(v); setStatus(null); }} multiline />
      <Button onPress={fill} disabled={!reply.trim()} style={styles.left}><UiText>{t('productAi.fill')}</UiText></Button>
      {errors.map((e, i) => <Text key={i} style={styles.error}>{e}</Text>)}
      {status && <Text style={styles.ok}>{status}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 4, backgroundColor: colors.paper },
  title: { fontWeight: '700', color: colors.ink },
  left: { alignSelf: 'flex-start' },
  error: { color: colors.danger },
  ok: { color: colors.ink, fontStyle: 'italic' },
});
