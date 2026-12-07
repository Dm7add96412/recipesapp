import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from './LanguageSwitch';
import { useSession, signOut } from '../lib/auth';
import { colors, fonts } from '../theme';

export function Header() {
  const { t } = useTranslation();
  const { isAdmin } = useSession();
  return (
    <View style={styles.bar}>
      <Link href="/" style={styles.brand}>{t('app.title')}</Link>
      <View style={styles.right}>
        {isAdmin && <Link href="/admin" style={styles.link}>{t('app.admin')}</Link>}
        {isAdmin && (
          <Pressable onPress={async () => { await signOut(); router.replace('/'); }} accessibilityRole="button">
            <Text style={styles.link}>{t('app.signOut')}</Text>
          </Pressable>
        )}
        <LanguageSwitch />
      </View>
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
  link: { color: colors.rule, fontSize: 14 },
});
