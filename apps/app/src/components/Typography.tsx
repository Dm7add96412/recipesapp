import { Text, StyleSheet, type TextProps } from 'react-native';
import { colors, fonts } from '../theme';

export const Title = (p: TextProps) => <Text {...p} accessibilityRole="header" style={[styles.title, p.style]} />;
export const Heading = (p: TextProps) => <Text {...p} accessibilityRole="header" style={[styles.heading, p.style]} />;
export const Body = (p: TextProps) => <Text {...p} style={[styles.body, p.style]} />;
export const Muted = (p: TextProps) => <Text {...p} style={[styles.muted, p.style]} />;

export function Ornament() {
  return <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.ornament}>❦</Text>;
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.serifBold, fontSize: 28, color: colors.ink, textAlign: 'center', marginBottom: 8 },
  heading: { fontFamily: fonts.serifBold, fontSize: 18, color: colors.ink, marginTop: 16, marginBottom: 8 },
  body: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 24, color: colors.ink },
  muted: { fontFamily: fonts.serif, fontSize: 13, color: colors.inkSoft },
  ornament: { textAlign: 'center', color: colors.rule, fontSize: 18, marginVertical: 12 },
});
