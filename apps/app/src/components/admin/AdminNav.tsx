import { View, StyleSheet } from 'react-native';
import { Link, usePathname, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, fonts } from '../../theme';

type Section = 'overview' | 'new' | 'import' | 'products' | 'groups';

/** Which admin section a path belongs to. Editing a recipe counts as Overview, where the recipe list lives. */
export function adminSection(path: string): Section {
  if (path.startsWith('/admin/recipes/new')) return 'new';
  if (path.startsWith('/admin/import')) return 'import';
  if (path.startsWith('/admin/products')) return 'products';
  if (path.startsWith('/admin/groups')) return 'groups';
  return 'overview';
}

/** Navigation bar shown on every admin page, so moving around never depends on the browser's back button. */
export function AdminNav() {
  const { t } = useTranslation();
  const current = adminSection(usePathname());
  const items: { key: Section; href: Href; label: string }[] = [
    { key: 'overview', href: '/admin', label: t('admin.overview') },
    { key: 'new', href: '/admin/recipes/new', label: t('admin.newRecipe') },
    { key: 'import', href: '/admin/import', label: t('admin.importRecipe') },
    { key: 'products', href: '/admin/products', label: t('admin.products') },
    { key: 'groups', href: '/admin/groups', label: t('admin.groups') },
  ];
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      <Link href="/" style={styles.site}>{t('admin.viewSite')}</Link>
      <View style={styles.items}>
        {items.map((i) => {
          const on = i.key === current;
          return (
            <Link key={i.key} href={i.href} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={[styles.item, on && styles.itemOn]}>
              {i.label}
            </Link>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Pulled out to the scroll view's edges so it reads as a second header row, like the recipe filter bar.
  bar: {
    marginTop: -12, marginHorizontal: -12, marginBottom: 12, paddingHorizontal: 16, paddingVertical: 8,
    backgroundColor: colors.paper, borderBottomWidth: 1, borderBottomColor: colors.line,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12,
  },
  site: { color: colors.rule, fontSize: 14, textDecorationLine: 'underline', fontFamily: fonts.serif },
  items: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, flexShrink: 1, maxWidth: '100%' },
  item: {
    color: colors.ink, fontSize: 14, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4,
    borderWidth: 1, borderColor: colors.line, textDecorationLine: 'none',
  } as never,
  itemOn: { backgroundColor: colors.ink, borderColor: colors.ink, color: colors.parchment } as never,
});
