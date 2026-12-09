import type { ReactNode } from 'react';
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
export function FilterButton({ label, title, count, active, wide, children }: {
  label: string; title: string; count: number; active: boolean; wide: boolean; children: ReactNode;
}) {
  const { t } = useTranslation();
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
      <Popover>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent align="start" className="w-80">{children}</PopoverContent>
      </Popover>
    );
  }
  return (
    <Drawer>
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
