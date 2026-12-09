import type { Lang } from '@recipes/shared';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';

/** Small marker shown when text is displayed in the other language (fallback). */
export function LangBadge({ lang }: { lang: Lang }) {
  return (
    <Badge variant="outline" className="ml-1 self-center px-1.5 py-0" accessibilityLabel={lang === 'fi' ? 'Finnish' : 'English'}>
      <Text className="text-muted-foreground text-[10px] font-bold">{lang.toUpperCase()}</Text>
    </Badge>
  );
}
