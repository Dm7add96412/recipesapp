import { safeNext } from '../safeNext';

it('accepts same-site paths only', () => {
  expect(safeNext('/admin/products')).toBe('/admin/products');
  expect(safeNext(undefined)).toBe('/admin');
  expect(safeNext('https://evil.example')).toBe('/admin');
  expect(safeNext('//evil.example')).toBe('/admin');
  expect(safeNext('/\\evil.example')).toBe('/admin');
});
