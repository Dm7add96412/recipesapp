import type { ReactNode } from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { colors, space } from '../theme';

/** Static old-cookbook page: parchment background, ink text, thin double rule border. */
export function PageFrame({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.outer, style]}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: colors.parchment, borderWidth: 1, borderColor: colors.rule, padding: 3,
    borderRadius: 2, width: '100%', maxWidth: 820, alignSelf: 'center',
    ...({
      backgroundImage: 'radial-gradient(ellipse at center, rgba(255,250,235,0.6) 0%, rgba(234,219,184,0.5) 100%)',
      boxShadow: '0 1px 6px rgba(59,42,26,0.18)',
    } as object),
  },
  inner: { borderWidth: 1, borderColor: colors.rule, padding: space(5) },
});
