import type { ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from './LanguageSwitch';
import { colors, fonts } from '../theme';

export function Header({ right }: { right?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <Link href="/" style={styles.brand}>{t('app.title')}</Link>
      <View style={styles.right}>{right}<LanguageSwitch /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.paper,
  },
  brand: { fontFamily: fonts.serifBold, fontSize: 20, color: colors.ink, textDecorationLine: 'none' } as never,
  right: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
