import { Pressable } from 'react-native';
import { X } from 'lucide-react-native';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A chosen item shown as a pill with an × to remove it (e.g. an ingredient in a filter). */
export function RemovableBadge({ label, onRemove, removeLabel, tone = 'normal' }: {
  label: string; onRemove(): void; removeLabel: string; tone?: 'normal' | 'exclude';
}) {
  const exclude = tone === 'exclude';
  return (
    <Badge variant="outline" className={cn('gap-1.5 bg-card py-1 pl-2.5 pr-1.5', exclude && 'border-destructive')}>
      <Text className={cn('text-sm', exclude && 'text-destructive')}>{label}</Text>
      <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={removeLabel} hitSlop={8}
        className="web:hover:bg-accent rounded-full p-0.5">
        <Icon as={X} size={14} className={exclude ? 'text-destructive' : 'text-muted-foreground'} />
      </Pressable>
    </Badge>
  );
}
