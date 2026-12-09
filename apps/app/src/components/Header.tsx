import { View } from 'react-native';
import { Link, router, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LogIn, LogOut, Settings } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { LanguageSwitch } from './LanguageSwitch';
import { useSession, signOut } from '../lib/auth';

export function Header() {
  const { t } = useTranslation();
  const { isAdmin, loading } = useSession();
  const pathname = usePathname();
  return (
    <View className="bg-card border-border flex-row items-center justify-between border-b px-4 py-2.5">
      <Link href="/" className="font-serif-bold text-foreground text-xl no-underline">{t('app.title')}</Link>
      <View className="flex-row items-center gap-2">
        {!isAdmin && !loading && pathname !== '/login' && (
          <Link href="/login" asChild>
            <Button variant="outline" size="sm"><Icon as={LogIn} /><Text>{t('app.logIn')}</Text></Button>
          </Link>
        )}
        {isAdmin && (
          <Link href="/admin" asChild>
            <Button variant="ghost" size="sm"><Icon as={Settings} /><Text>{t('app.admin')}</Text></Button>
          </Link>
        )}
        {isAdmin && (
          <Button variant="ghost" size="sm" onPress={async () => { await signOut(); router.replace('/'); }}>
            <Icon as={LogOut} /><Text>{t('app.signOut')}</Text>
          </Button>
        )}
        <LanguageSwitch />
      </View>
    </View>
  );
}
