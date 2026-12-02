export const chartIds = [
  'HistoryAmounts',
  'HistoryCounts',
  'SpendingShare',
  'GainShare',
  'SpendingByCategory',
  'MonthlyBalance',
  'MonthlyDifference',
  'CategoryCount',
] as const

export type ChartId = (typeof chartIds)[number]
