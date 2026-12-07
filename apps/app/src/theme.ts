export const colors = {
  parchment: '#F3E9D2',
  parchmentDeep: '#EADBB8',
  ink: '#3B2A1A',
  inkSoft: '#6B5843',
  rule: '#8B3A2B',
  paper: '#FFFDF7',
  line: '#D8C7A3',
  danger: '#A12D1F',
  ok: '#3E6B35',
} as const;

export const fonts = {
  serif: 'LibreBaskerville_400Regular',
  serifBold: 'LibreBaskerville_700Bold',
} as const;

export const space = (n: number) => n * 4;
