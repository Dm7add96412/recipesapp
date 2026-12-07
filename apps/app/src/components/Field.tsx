import { View, Text, TextInput, StyleSheet, type TextInputProps } from 'react-native';
import { colors, fonts } from '../theme';

export function Field({ label, error, ...input }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.inkSoft} {...input}
        style={[styles.input, input.multiline && styles.multi, error ? styles.invalid : null, input.style]} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export const inputStyle = {
  borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, borderRadius: 4,
  paddingHorizontal: 10, paddingVertical: 8, fontSize: 16, color: colors.ink,
} as const;

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { fontFamily: fonts.serifBold, fontSize: 14, color: colors.ink },
  input: inputStyle,
  multi: { minHeight: 80, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 13 },
});
