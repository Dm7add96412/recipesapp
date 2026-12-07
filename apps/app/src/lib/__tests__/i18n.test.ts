import en from '../../locales/en.json';
import fi from '../../locales/fi.json';

const flatKeys = (o: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flatKeys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]));

it('en and fi locale files have the same keys', () => {
  expect(flatKeys(fi).sort()).toEqual(flatKeys(en).sort());
});
it('attribution text matches the required wording', () => {
  expect(en.footer.attribution).toBe('Nutrition data: Fineli, Finnish Institute for Health and Welfare (THL), CC BY 4.0');
  expect(fi.footer.attribution).toBe('Ravintosisältötiedot: Fineli, Terveyden ja hyvinvoinnin laitos (THL), CC BY 4.0');
});
