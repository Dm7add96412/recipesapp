import { useState } from 'react';
import { Modal, ScrollView, View, Pressable, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { foodSummarySchema, type FoodSummary } from '@recipes/shared';
import { apiSend } from '../../lib/api';
import { queryClient } from '../../lib/query';
import { ProductForm } from './ProductForm';
import { Title } from '../Typography';
import { colors } from '../../theme';

export function NewProductDialog({ visible, initialName, onCreated, onClose }: {
  visible: boolean; initialName: string; onCreated(f: FoodSummary): void; onClose(): void;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.head}>
            <Title style={styles.title}>{t('product.new')}</Title>
            <Pressable onPress={onClose} accessibilityRole="button"><Text style={styles.close}>{t('app.cancel')}</Text></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <ProductForm
              aiFill
              initialName={initialName}
              submitError={error}
              onSubmit={async (input) => {
                setError(null);
                try {
                  const created = await apiSend('POST', '/api/admin/foods', input, foodSummarySchema);
                  void queryClient.invalidateQueries({ queryKey: ['admin', 'foods'] });
                  onCreated(created);
                } catch {
                  setError(t('product.saveFailed'));
                }
              }}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(59,42,26,0.4)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  dialog: { backgroundColor: colors.parchment, borderRadius: 6, padding: 16, width: '100%', maxWidth: 640, maxHeight: '92%' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, textAlign: 'left' },
  close: { color: colors.rule },
});
