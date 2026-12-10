import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Link, usePathname, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

type Section = 'overview' | 'new' | 'import' | 'products' | 'groups';

/** Which admin section a path belongs to. Editing a recipe counts as Overview, where the recipe list lives. */
export function adminSection(path: string): Section {
  if (path.startsWith('/admin/recipes/new')) return 'new';
  if (path.startsWith('/admin/import')) return 'import';
  if (path.startsWith('/admin/products')) return 'products';
  if (path.startsWith('/admin/groups')) return 'groups';
  return 'overview';
}

/**
 * Navigation bar shown on every admin page, so moving around never depends on the browser's back button.
 * "Recipes" (back to the public site) sits apart on the left in red, so it doesn't read as one more tab.
 * An empty space as wide as that button balances it on the right, so the tabs are centered on the whole bar.
 * On a phone the space is left out: the tabs need the room, and they scroll there anyway.
 */
export function AdminNav() {
  const { t } = useTranslation();
  const current = adminSection(usePathname());
  const compact = useWindowDimensions().width < 480;
  const [backWidth, setBackWidth] = useState(0);
  const items: { key: Section; href: Href; label: string }[] = [
    { key: 'overview', href: '/admin', label: t('admin.overview') },
    { key: 'new', href: '/admin/recipes/new', label: t('admin.newRecipe') },
    { key: 'import', href: '/admin/import', label: t('admin.importRecipe') },
    { key: 'products', href: '/admin/products', label: t('admin.products') },
    { key: 'groups', href: '/admin/groups', label: t('admin.groups') },
  ];
  return (
    // Pulled out to the scroll view's edges so it reads as a second header row, like the recipe filter bar.
    <View className="bg-card border-border -mx-3 -mt-3 mb-3 flex-row items-center gap-3 border-b px-4 py-2">
      <View testID="admin-nav-back" onLayout={(e) => setBackWidth(e.nativeEvent.layout.width)}>
        <Link href="/" asChild>
          <Button variant="outline" size="sm" accessibilityRole="link" className="border-ring web:hover:bg-ring/10">
            <Icon as={ArrowLeft} className="text-ring" />
            <Text className="text-ring">{t('admin.recipes')}</Text>
          </Button>
        </Link>
      </View>
      {/* One row; on a phone it scrolls sideways instead of wrapping. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-1"
        contentContainerClassName="grow flex-row justify-center gap-1" accessibilityRole="tablist">
        {items.map((i) => {
          const on = i.key === current;
          return (
            <Link key={i.key} href={i.href} asChild>
              <Button variant={on ? 'default' : 'ghost'} size="sm" accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text>{i.label}</Text>
              </Button>
            </Link>
          );
        })}
      </ScrollView>
      {!compact && <View testID="admin-nav-balance" style={{ width: backWidth }} />}
    </View>
  );
}
