import '../global.css';
import '../lib/i18n';
import { Slot } from 'expo-router';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { useFonts, LibreBaskerville_400Regular, LibreBaskerville_700Bold } from '@expo-google-fonts/libre-baskerville';
import { PortalHost } from '@rn-primitives/portal';
import { QueryProvider } from '../lib/query';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { SCREEN_FOOTER_HOST } from '../components/ScreenFooter';
import { colors } from '../theme';
import { registerServiceWorker } from '../lib/serviceWorker';

registerServiceWorker();

export default function RootLayout() {
  const [loaded] = useFonts({ LibreBaskerville_400Regular, LibreBaskerville_700Bold });
  if (!loaded) return <View style={styles.loading}><ActivityIndicator color={colors.ink} /></View>;
  return (
    <QueryProvider>
      <View style={styles.root}>
        <Header />
        <ScrollView contentContainerStyle={styles.content}>
          <Slot />
          <Footer />
        </ScrollView>
        {/* Forms put their action bar here, fixed below the scrolling page. */}
        <PortalHost name={SCREEN_FOOTER_HOST} />
      </View>
      <PortalHost />
    </QueryProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.parchmentDeep },
  content: { padding: 12, flexGrow: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.parchmentDeep },
});
