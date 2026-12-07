import { Pressable, Text, StyleSheet, ActivityIndicator, type ViewStyle } from 'react-native';
import { colors } from '../theme';

export function Button({ label, onPress, variant = 'primary', disabled, busy, style, a11yLabel }: {
  label: string; a11yLabel?: string; onPress(): void; variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; busy?: boolean; style?: ViewStyle;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ disabled: !!(disabled || busy) }}
      style={[styles.base, styles[variant], (disabled || busy) && styles.disabled, style]}>
      {busy ? <ActivityIndicator color={variant === 'secondary' ? colors.ink : colors.paper} size="small" /> : null}
      <Text style={[styles.text, variant === 'secondary' && styles.textSecondary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 4, borderWidth: 1 },
  primary: { backgroundColor: colors.ink, borderColor: colors.ink },
  secondary: { backgroundColor: colors.paper, borderColor: colors.ink },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  disabled: { opacity: 0.5 },
  text: { color: colors.paper, fontWeight: '600', fontSize: 15 },
  textSecondary: { color: colors.ink },
});
