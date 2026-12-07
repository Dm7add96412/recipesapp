import { Pressable, Text, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export function ToggleChip({ label, selected, onPress }: { label: string; selected: boolean; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
      style={[styles.chip, selected && styles.selected]}>
      <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

export function RemovableChip({ label, onRemove, removeLabel, tone = 'normal' }: { label: string; onRemove(): void; removeLabel: string; tone?: 'normal' | 'exclude' }) {
  return (
    <View style={[styles.chip, styles.removable, tone === 'exclude' && styles.exclude]}>
      <Text style={styles.text}>{label}</Text>
      <Pressable onPress={onRemove} accessibilityLabel={removeLabel} hitSlop={8}>
        <Text style={styles.x}>×</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.paper },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { color: colors.ink, fontSize: 13 },
  selectedText: { color: colors.parchment },
  removable: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exclude: { borderColor: colors.rule },
  x: { color: colors.rule, fontSize: 16, lineHeight: 16 },
});
