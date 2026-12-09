import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { signIn } from '../lib/auth';
import { Field } from './Field';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { colors } from '../theme';

export function LoginForm({ onSuccess }: { onSuccess(): void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const { ok } = await signIn(email.trim(), password);
      if (ok) onSuccess(); else { setError(t('auth.wrong')); setPassword(''); }
    } catch {
      setError(t('app.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" inputMode="email" />
      <Field label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
      {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <Button onPress={submit} busy={busy} disabled={!email || !password}><UiText>{t('app.signIn')}</UiText></Button>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12, maxWidth: 360, width: '100%', alignSelf: 'center' },
  error: { color: colors.danger },
});
