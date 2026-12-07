import { formatAmount, unitLabel, type Quantity, type Lang, type ConversionInfo } from '@recipes/shared';

export function formatQuantity(q: Quantity, info: ConversionInfo, lang: Lang): string {
  const portion = q.unit === 'portion' ? info.portions.find((p) => p.key === q.portionKey) : undefined;
  return `${formatAmount(q.amount, q.unit, lang)} ${unitLabel(q.unit, lang, portion)}`;
}
