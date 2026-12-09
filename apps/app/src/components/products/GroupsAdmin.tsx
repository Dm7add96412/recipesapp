import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { pickText, type GroupSummary, type LocalizedText } from '@recipes/shared';
import { apiSend } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { cleanText } from '../../hooks/useRecipeDraft';
import { LocalizedTextField } from '../editor/LocalizedTextField';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { Heading, Muted } from '../Typography';
import { colors, fonts } from '../../theme';

function GroupRow({ group, onChanged }: { group: GroupSummary; onChanged(): void }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState<LocalizedText>(group.name);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(false);
  const label = pickText(group.name, lang)?.text ?? '?';

  const rename = async () => {
    const clean = cleanText(name);
    if (!clean) return;
    try { await apiSend('PUT', `/api/admin/groups/${group.id}`, { name: clean }, z.unknown()); setEditing(false); onChanged(); }
    catch { setError(true); }
  };
  const remove = async () => {
    try { await apiSend('DELETE', `/api/admin/groups/${group.id}`, undefined, z.null()); onChanged(); }
    catch { setError(true); }
  };

  return (
    <View style={styles.group}>
      <View style={styles.row}>
        <Text style={styles.name}>{label}</Text>
        <Muted>{t('groups.foods', { count: group.foodCount })}{group.fineliClass ? ` · Fineli ${group.fineliClass}` : ''}</Muted>
        <View style={styles.spacer} />
        <Button accessibilityLabel={`${t('editor.change')} ${label}`} variant="outline" onPress={() => setEditing((e) => !e)}><UiText>{t('editor.change')}</UiText></Button>
        <Button accessibilityLabel={`${t('app.delete')} ${label}`} variant="outline" onPress={() => setConfirm(true)}><UiText>{t('app.delete')}</UiText></Button>
      </View>
      {editing && (
        <View style={styles.edit}>
          <LocalizedTextField label={t('groups.name')} value={name} onChange={setName} />
          <Button onPress={rename} style={styles.left}><UiText>{t('app.save')}</UiText></Button>
        </View>
      )}
      {confirm && (
        <View style={styles.confirm}>
          <Text style={styles.warn}>{t('groups.deleteConfirm', { count: group.foodCount })}</Text>
          <View style={styles.row}>
            <Button variant="destructive" onPress={remove}><UiText>{t('app.confirmDelete')}</UiText></Button>
            <Button variant="outline" onPress={() => setConfirm(false)}><UiText>{t('app.cancel')}</UiText></Button>
          </View>
        </View>
      )}
      {error && <Text style={styles.warn}>{t('app.error')}</Text>}
    </View>
  );
}

export function GroupsAdmin({ groups, onChanged }: { groups: GroupSummary[]; onChanged(): void }) {
  const { t } = useTranslation();
  const [name, setName] = useState<LocalizedText>({});
  const [error, setError] = useState(false);
  const create = async () => {
    const clean = cleanText(name);
    if (!clean) return;
    try { await apiSend('POST', '/api/admin/groups', { name: clean }, z.unknown()); setName({}); setError(false); onChanged(); }
    catch { setError(true); }
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.newBox}>
        <LocalizedTextField label={t('groups.name')} value={name} onChange={setName} />
        <Button onPress={create} disabled={!cleanText(name)} style={styles.left}><UiText>{t('groups.new')}</UiText></Button>
        {error && <Text style={styles.warn}>{t('app.error')}</Text>}
      </View>
      <Heading>{t('admin.groups')}</Heading>
      {groups.map((g) => <GroupRow key={g.id} group={g} onChanged={onChanged} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  newBox: { gap: 8, padding: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 4, backgroundColor: colors.paper },
  group: { gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.ink },
  spacer: { flex: 1 },
  edit: { gap: 6 },
  confirm: { gap: 6 },
  warn: { color: colors.danger },
  left: { alignSelf: 'flex-start' },
});
