import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** One row in an admin list (products, recipes): the whole row is the link, with a chevron at the end. */
export function LinkRow({ href, title, extra }: { href: Href; title: string; extra?: ReactNode }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link"
        className="bg-card border-border web:hover:bg-accent web:transition-colors active:bg-accent flex-row items-center gap-3 rounded-lg border px-4 py-3">
        <View className="flex-1 flex-row flex-wrap items-center gap-2">
          <Text className="text-base">{title}</Text>
          {extra}
        </View>
        <Icon as={ChevronRight} className="text-muted-foreground" />
      </Pressable>
    </Link>
  );
}
