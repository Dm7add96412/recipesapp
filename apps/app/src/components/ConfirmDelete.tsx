import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { buttonVariants } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

/**
 * A delete button that asks first, in a modal dialog. The dialog closes as soon as Delete is pressed,
 * so whatever `onConfirm` shows afterwards (an error, "Used in:") appears on the page itself.
 */
export function ConfirmDelete({ trigger, title, description, onConfirm }: {
  trigger: ReactElement; title: string; description?: string; onConfirm(): void | Promise<void>;
}) {
  const { t } = useTranslation();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="bg-card max-w-lg" testID="confirm-delete">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-serif-bold">{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel><Text>{t('app.cancel')}</Text></AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: 'destructive' })} onPress={() => { void onConfirm(); }}>
            <Text className="text-white">{t('app.delete')}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
