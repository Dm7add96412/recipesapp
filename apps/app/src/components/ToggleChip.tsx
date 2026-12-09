import { Toggle } from '@/components/ui/toggle';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A pill that can be switched on and off (equipment, category, units…). Screen readers hear a checkbox. */
export function ToggleChip({ label, selected, onPress }: { label: string; selected: boolean; onPress(): void }) {
  return (
    <Toggle
      variant="outline"
      size="sm"
      pressed={selected}
      onPressedChange={() => onPress()}
      role="checkbox"
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      className={cn('rounded-full bg-card px-3.5 sm:px-3.5', selected && 'border-primary bg-primary web:hover:bg-primary/90')}>
      <Text className={cn('text-sm', selected ? 'text-primary-foreground' : 'text-foreground')}>{label}</Text>
    </Toggle>
  );
}
