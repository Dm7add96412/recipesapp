import { renderHook, act } from '@testing-library/react-native';
import { useRecipeFilters } from '../useRecipeFilters';

const mockSetParams = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  router: { setParams: (p: Record<string, string | undefined>) => mockSetParams(p) },
}));

beforeEach(() => { mockSetParams.mockReset(); mockParams = {}; });

it('reads the filter from URL search mockParams', async () => {
  mockParams = { kcalMax: '300', noCooking: '1', excludeGroups: 'bad' };
  const { result } = await renderHook(() => useRecipeFilters());
  expect(result.current[0]).toEqual({ kcalMax: 300, noCooking: true });
});
it('writes the filter to URL mockParams and clears removed keys', async () => {
  mockParams = { kcalMax: '300' };
  const { result } = await renderHook(() => useRecipeFilters());
  await act(async () => { result.current[1]({ carbsMax: 12.5, equipment: ['oven', 'blender'] }); });
  expect(mockSetParams).toHaveBeenCalledWith({ kcalMax: undefined, carbsMax: '12.5', equipment: 'oven,blender' });
});
