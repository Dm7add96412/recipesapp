import { useEffect, useState } from 'react';
import { Pressable, Text, View, StyleSheet, ActivityIndicator, type ViewStyle } from 'react-native';
import { colors } from '../theme';

/** Busy spells shorter than this show nothing, so a quick save doesn't make the button flash. */
const SPINNER_DELAY_MS = 300;

export function Button({ label, onPress, variant = 'primary', disabled, busy, style, a11yLabel }: {
  label: string; a11yLabel?: string; onPress(): void; variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; busy?: boolean; style?: ViewStyle;
}) {
  const [showSpinner, setShowSpinner] = useState(false);
  useEffect(() => {
    if (!busy) { setShowSpinner(false); return; }
    const timer = setTimeout(() => setShowSpinner(true), SPINNER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [busy]);

  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ disabled: !!(disabled || busy) }}
      style={[styles.base, styles[variant], disabled && styles.disabled, style]}>
      {/* The label stays in place (hidden) while the spinner shows, so the button keeps its width. */}
      <Text style={[styles.text, variant === 'secondary' && styles.textSecondary, showSpinner && styles.hidden]}>{label}</Text>
      {showSpinner && (
        <View style={styles.spinner} testID="button-spinner">
          <ActivityIndicator color={variant === 'secondary' ? colors.ink : colors.paper} size="small" />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 4, borderWidth: 1 },
  primary: { backgroundColor: colors.ink, borderColor: colors.ink },
  secondary: { backgroundColor: colors.paper, borderColor: colors.ink },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  disabled: { opacity: 0.5 },
  text: { color: colors.paper, fontWeight: '600', fontSize: 15 },
  textSecondary: { color: colors.ink },
  hidden: { opacity: 0 },
  spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
