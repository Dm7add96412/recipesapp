import { useState } from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { fineliSyncRecordSchema, type FineliSyncRecord } from '@recipes/shared';
import { apiGet, apiUpload, ApiError } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { formatDateTime } from '../../lib/format';
import { Button } from '@/components/ui/button';
import { Text as UiText } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ExternalLink, FileArchive, RefreshCw, TriangleAlert } from 'lucide-react-native';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Muted } from '../Typography';
import { colors, fonts } from '../../theme';

export const FINELI_DOWNLOAD_URL = { en: 'https://fineli.fi/fineli/en/avoin-data', fi: 'https://fineli.fi/fineli/fi/avoin-data' } as const;
const syncsSchema = z.object({ lastSuccess: fineliSyncRecordSchema.nullable(), history: z.array(fineliSyncRecordSchema) });
type Picked = { name: string; uri: string; mimeType?: string; file?: unknown };

export function FineliSyncCard() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const qc = useQueryClient();
  const syncs = useQuery({ queryKey: ['admin', 'fineli', 'syncs'], queryFn: () => apiGet('/api/admin/fineli/syncs', syncsSchema) });
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FineliSyncRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const last = syncs.data?.lastSuccess ?? null;
  const newest = syncs.data?.history[0];
  const countsText = (r: FineliSyncRecord) => (r.counts ? t('fineli.counts', r.counts) : '');

  const choose = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/zip', 'application/x-zip-compressed', '.zip'], multiple: false });
    if (!res.canceled && res.assets[0]) setPicked(res.assets[0] as Picked);
  };
  const start = async () => {
    if (!picked) return;
    setBusy(true); setError(null); setResult(null);
    const form = new FormData();
    form.append('file', (picked.file ?? { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/zip' }) as Blob, picked.name);
    try {
      const rec = await apiUpload('/api/admin/fineli/sync', form, fineliSyncRecordSchema);
      setResult(rec);
      if (rec.status === 'failed') setError(rec.error ?? t('app.error'));
      await qc.invalidateQueries({ queryKey: ['admin', 'fineli', 'syncs'] });
      if (rec.status === 'succeeded') await qc.invalidateQueries();
    } catch (e) {
      setError(e instanceof ApiError && (e.body as { error?: string } | null)?.error === 'sync_running' ? t('fineli.syncing') : t('app.error'));
    } finally {
      setBusy(false);
    }
  };
  const close = () => { if (!busy) { setOpen(false); setPicked(null); setResult(null); setError(null); } };

  return (
    <Card className="my-2 gap-3 py-4">
      <CardHeader className="px-4"><CardTitle className="font-serif-bold text-xl">{t('fineli.title')}</CardTitle></CardHeader>
      <CardContent className="gap-1.5 px-4">
      {syncs.isPending ? <Muted>{t('app.loading')}</Muted> : last?.finishedAt ? (
        <>
          <Text style={styles.text}>{t('fineli.lastSynced', { time: formatDateTime(last.finishedAt, lang) })}</Text>
          {last.fineliVersion && <Muted>{t('fineli.version', { version: last.fineliVersion })}</Muted>}
          <Muted>{countsText(last)}</Muted>
        </>
      ) : <Text style={styles.text}>{t('fineli.never')}</Text>}
      {newest?.status === 'failed' && (
        <View className="bg-destructive/10 border-destructive/40 mt-1 flex-row items-start gap-2 rounded-md border p-2.5" accessibilityRole="alert">
          <Icon as={TriangleAlert} size={16} className="text-destructive mt-0.5" />
          <Text className="text-destructive flex-1 text-sm">{t('fineli.failed', { time: formatDateTime(newest.finishedAt ?? newest.startedAt, lang), error: newest.error ?? '' })}</Text>
        </View>
      )}
        <Button onPress={() => setOpen(true)} className="mt-2 self-start"><Icon as={RefreshCw} /><UiText>{t('fineli.sync')}</UiText></Button>
      </CardContent>

      <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
        <DialogContent className="bg-card" closeLabel={t('app.close')}>
          <DialogHeader>
            <DialogTitle className="font-serif-bold text-xl">{t('fineli.sync')}</DialogTitle>
            <DialogDescription>{t('fineli.dialogText')}</DialogDescription>
          </DialogHeader>
            <Button variant="outline" size="sm" className="self-start" accessibilityRole="link" onPress={() => void Linking.openURL(FINELI_DOWNLOAD_URL[lang])}>
              <UiText>{t('fineli.openFineli')}</UiText><Icon as={ExternalLink} />
            </Button>
            <View style={styles.row}>
              <Button variant="outline" onPress={choose} disabled={busy}><Icon as={FileArchive} /><UiText>{t('fineli.chooseFile')}</UiText></Button>
              {picked && <Text style={styles.text}>{picked.name}</Text>}
            </View>
            {result?.status === 'succeeded' && <Text style={styles.ok}>{countsText(result)}</Text>}
            {error && <Text style={styles.err}>{error}</Text>}
            <DialogFooter>
              <Button accessibilityLabel={t('fineli.start')} onPress={start} disabled={!picked} busy={busy}><UiText>{busy ? t('fineli.syncing') : t('fineli.start')}</UiText></Button>
              <Button variant="outline" onPress={close} disabled={busy}><UiText>{t('app.close')}</UiText></Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.ink, fontFamily: fonts.serif },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  ok: { color: colors.ok },
  err: { color: colors.danger },
});
