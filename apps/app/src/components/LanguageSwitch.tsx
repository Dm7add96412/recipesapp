import { Pressable, Text, View, StyleSheet } from 'react-native';
import { LANGS } from '@recipes/shared';
import { useLang } from '../lib/i18n';
import { colors } from '../theme';

export function LanguageSwitch() {
  const { lang, setLang } = useLang();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {LANGS.map((l) => (
        <Pressable key={l} onPress={() => setLang(l)} accessibilityRole="radio" accessibilityState={{ selected: lang === l }}
          style={[styles.btn, lang === l && styles.active]}>
          <Text style={[styles.text, lang === l && styles.activeText]}>{l.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  btn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 3, borderWidth: 1, borderColor: colors.line },
  active: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { color: colors.ink, fontWeight: '600', fontSize: 12 },
  activeText: { color: colors.parchment },
});
