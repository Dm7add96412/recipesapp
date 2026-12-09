import { useEffect, useRef, type ReactNode } from 'react';
import type { TriggerRef } from '@rn-primitives/popover';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react-native';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer';
import { Icon } from '@/components/ui/icon';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Text } from '@/components/ui/text';

/**
 * One filter in the filter bar: a button whose options open in a popover (wide screens)
 * or a drawer sliding up from the bottom (phones).
 */
export function FilterButton({ label, title, count, active, wide, open, onOpenChange, contentClassName, children }: {
  label: string; title: string; count: number; active: boolean; wide: boolean;
  /** Controlled by the bar, so opening one filter closes the others. */
  open: boolean; onOpenChange(open: boolean): void;
  contentClassName?: string; children: ReactNode;
}) {
  const { t } = useTranslation();
  // The popover keeps its own open state, so when the bar opens another filter, close this one through its trigger.
  const triggerRef = useRef<TriggerRef>(null);
  const isOpen = useRef(false);
  // Closing normally hands focus back to this trigger, which the newly opened filter would take as
  // a click outside and close itself. Skip that hand-back when another filter is the reason we close.
  const closingForOther = useRef(false);
  useEffect(() => {
    if (!wide || open || !isOpen.current) return;
    closingForOther.current = true;
    triggerRef.current?.close();
  }, [wide, open]);
  const trigger = (
    <Button variant={active ? 'default' : 'outline'} size="sm" className="rounded-full">
      <Text>{label}</Text>
      {count > 0 && (
        <Badge variant="secondary" className="min-w-5 px-1.5 py-0"><Text className="text-secondary-foreground text-xs">{count}</Text></Badge>
      )}
      <Icon as={ChevronDown} />
    </Button>
  );
  if (wide) {
    return (
      <Popover onOpenChange={(o) => { isOpen.current = o; onOpenChange(o); }}>
        <PopoverTrigger ref={triggerRef} asChild>{trigger}</PopoverTrigger>
        <PopoverContent align="start" className={contentClassName ?? 'w-80'}
          onCloseAutoFocus={(e) => { if (closingForOther.current) { e.preventDefault(); closingForOther.current = false; } }}>
          {children}
        </PopoverContent>
      </Popover>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerTrigger asChild>{trigger}</DrawerTrigger>
      <DrawerContent>
        <DrawerHeader><DrawerTitle>{title}</DrawerTitle></DrawerHeader>
        <View>{children}</View>
        <DrawerFooter>
          <DrawerClose asChild><Button><Text>{t('app.done')}</Text></Button></DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
