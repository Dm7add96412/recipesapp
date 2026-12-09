import { Pressable, View } from 'react-native';
import { LANGS } from '@recipes/shared';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useLang } from '../lib/i18n';

/** EN / FI as a small segmented control. */
export function LanguageSwitch() {
  const { lang, setLang } = useLang();
  return (
    <View className="bg-muted border-border flex-row rounded-md border p-0.5" accessibilityRole="radiogroup">
      {LANGS.map((l) => {
        const on = lang === l;
        return (
          <Pressable key={l} onPress={() => setLang(l)} accessibilityRole="radio" accessibilityState={{ selected: on }}
            className={cn('rounded px-2 py-1', on ? 'bg-primary' : 'web:hover:bg-card')}>
            <Text className={cn('text-xs font-semibold', on ? 'text-primary-foreground' : 'text-muted-foreground')}>{l.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
