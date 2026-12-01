export const chartIds = [
  'history-amounts',
  'history-counts',
  'spending-share',
  'gain-share',
  'spending-by-category',
  'monthly-balance',
  'monthly-difference',
  'category-count',
] as const

export type ChartId = (typeof chartIds)[number]
