import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Muted } from './Typography';

export function Footer() {
  const { t } = useTranslation();
  return (
    <View style={styles.footer}>
      <Muted style={styles.text}>{t('footer.attribution')}</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingVertical: 16, paddingHorizontal: 12 },
  text: { textAlign: 'center' },
});
