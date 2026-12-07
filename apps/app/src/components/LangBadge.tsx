import { Text, StyleSheet } from 'react-native';
import type { Lang } from '@recipes/shared';
import { colors } from '../theme';

/** Small marker shown when text is displayed in the other language (fallback). */
export function LangBadge({ lang }: { lang: Lang }) {
  return <Text accessibilityLabel={lang === 'fi' ? 'Finnish' : 'English'} style={styles.badge}>{lang.toUpperCase()}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    fontSize: 10, fontWeight: '700', color: colors.inkSoft, borderWidth: 1, borderColor: colors.line,
    borderRadius: 3, paddingHorizontal: 3, marginLeft: 4, alignSelf: 'center', overflow: 'hidden',
  },
});
