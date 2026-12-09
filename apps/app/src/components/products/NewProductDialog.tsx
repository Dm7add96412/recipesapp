import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { foodSummarySchema, type FoodSummary } from '@recipes/shared';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiSend } from '../../lib/api';
import { queryClient } from '../../lib/query';
import { ProductForm } from './ProductForm';

export function NewProductDialog({ visible, initialName, onCreated, onClose }: {
  visible: boolean; initialName: string; onCreated(f: FoodSummary): void; onClose(): void;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  // Unmounted while closed, so every opening starts with a fresh form.
  if (!visible) return null;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="bg-card max-h-[92%] sm:max-w-2xl" closeLabel={t('app.close')}>
        <DialogHeader>
          <DialogTitle className="font-serif-bold text-2xl">{t('product.new')}</DialogTitle>
        </DialogHeader>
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
      </DialogContent>
    </Dialog>
  );
}
