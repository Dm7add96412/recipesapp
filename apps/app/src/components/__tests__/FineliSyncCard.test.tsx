import { render, screen, fireEvent } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PortalHost } from '@rn-primitives/portal';
import * as DocumentPicker from 'expo-document-picker';
import { FineliSyncCard } from '../admin/FineliSyncCard';
import * as api from '../../lib/api';
import { i18n } from '../../lib/i18n';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn(), apiUpload: jest.fn() }));
const apiGet = api.apiGet as jest.Mock;
const apiUpload = api.apiUpload as jest.Mock;

const counts = { added: 4123, updated: 0, unchanged: 0, retired: 0, recipesRecalculated: 0 };
const ok = { id: 'a', startedAt: '2026-11-02T08:00:00.000Z', finishedAt: '2026-11-02T08:00:05.000Z', status: 'succeeded', fineliVersion: '20', sourceFilename: 'Fineli_Rel20.zip', counts, error: null };
const failed = { ...ok, id: 'b', startedAt: '2026-12-01T09:00:00.000Z', finishedAt: '2026-12-01T09:00:01.000Z', status: 'failed', counts: null, fineliVersion: null, error: 'Not a Fineli package' };

const fmt = (iso: string, locale: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
let client: QueryClient;
const renderCard = () => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><FineliSyncCard /><PortalHost /></QueryClientProvider>);
};
afterEach(() => { client?.clear(); });

beforeEach(async () => { apiGet.mockReset(); apiUpload.mockReset(); await i18n.changeLanguage('en'); });

it('shows the last successful sync time in the current language', async () => {
  await i18n.changeLanguage('fi');
  apiGet.mockResolvedValue({ lastSuccess: ok, history: [ok] });
  await renderCard();
  expect(await screen.findByText(`Viimeksi synkronoitu: ${fmt(ok.finishedAt, 'fi-FI')}`)).toBeTruthy();
  expect(fmt(ok.finishedAt, 'fi-FI')).not.toBe(fmt(ok.finishedAt, 'en-GB'));
  expect(screen.getByText('Julkaisu 20')).toBeTruthy();
});

it('a failed latest sync shows a banner but keeps last synced', async () => {
  apiGet.mockResolvedValue({ lastSuccess: ok, history: [failed, ok] });
  await renderCard();
  expect(await screen.findByText(`Last synced: ${fmt(ok.finishedAt, 'en-GB')}`)).toBeTruthy();
  expect(screen.getByText(`Last sync failed at ${fmt(failed.finishedAt, 'en-GB')}: Not a Fineli package`)).toBeTruthy();
});

it('shows Never synced when there is no history', async () => {
  apiGet.mockResolvedValue({ lastSuccess: null, history: [] });
  await renderCard();
  expect(await screen.findByText('Never synced')).toBeTruthy();
});

it('uploads the chosen file and shows counts', async () => {
  apiGet.mockResolvedValue({ lastSuccess: null, history: [] });
  const file = new File([new Uint8Array([80, 75, 3, 4])], 'Fineli_Rel20.zip', { type: 'application/zip' });
  (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ name: 'Fineli_Rel20.zip', uri: 'blob:x', mimeType: 'application/zip', file }] });
  apiUpload.mockResolvedValue(ok);
  await renderCard();
  await fireEvent.press(await screen.findByRole('button', { name: 'Sync with Fineli' }));
  expect(screen.getByText(/Fineli blocks automatic downloads/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Start sync' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Choose zip file' }));
  expect(await screen.findByText('Fineli_Rel20.zip')).toBeTruthy();
  apiGet.mockResolvedValue({ lastSuccess: ok, history: [ok] });
  await fireEvent.press(screen.getByRole('button', { name: 'Start sync' }));
  expect(apiUpload).toHaveBeenCalledWith('/api/admin/fineli/sync', expect.any(FormData), expect.anything());
  expect((apiUpload.mock.calls[0][1] as FormData).get('file')).toBeTruthy();
  expect((await screen.findAllByText(/Added 4123/)).length).toBeGreaterThan(0);
});
