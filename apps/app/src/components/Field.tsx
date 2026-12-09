import { View, type TextInputProps } from 'react-native';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';

/** A labelled text input (a textarea when `multiline`), with its error shown below. */
export function Field({ label, error, multiline, ...input }: TextInputProps & { label: string; error?: string }) {
  const Control = multiline ? Textarea : Input;
  return (
    <View className="gap-1.5">
      <Label className="font-serif-bold text-foreground">{label}</Label>
      <Control accessibilityLabel={label} aria-invalid={!!error} {...input} />
      {error ? <Text className="text-destructive text-sm">{error}</Text> : null}
    </View>
  );
}
