import { ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useGroups } from '../../hooks/useGroups';
import { PageFrame } from '../../components/PageFrame';
import { Title } from '../../components/Typography';
import { GroupsAdmin } from '../../components/products/GroupsAdmin';
import { colors } from '../../theme';

export default function Groups() {
  const { t } = useTranslation();
  const groups = useGroups();
  return (
    <PageFrame>
      <Title>{t('admin.groups')}</Title>
      {groups.isPending ? <ActivityIndicator color={colors.ink} /> : <GroupsAdmin groups={groups.data ?? []} onChanged={() => void groups.refetch()} />}
    </PageFrame>
  );
}
