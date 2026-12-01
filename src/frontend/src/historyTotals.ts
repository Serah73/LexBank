import { formatMonth } from './format'
import type { Bank, Category } from './messages'

export type Flow = 'Income' | 'Spending' | 'OwnAccounts'

export interface MonthlyMovement {
  month: string
  category: Category
  bank: Bank
  outgoing: number
  incoming: number
  outgoingCount: number
  incomingCount: number
  flow: Flow
  counted: boolean
}

export function addUp(rows: MonthlyMovement[]) {
  const total = { outgoing: 0, incoming: 0, outgoingCount: 0, incomingCount: 0 }
  for (const row of rows) {
    total.outgoing += row.outgoing
    total.incoming += row.incoming
    total.outgoingCount += row.outgoingCount
    total.incomingCount += row.incomingCount
  }
  return total
}

// The twelve months of the year, also those without movements.
export function monthsOf(year: string, rows: MonthlyMovement[]) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, '0')}-01`
    return { name: formatMonth(month), ...addUp(rows.filter((row) => row.month === month)) }
  })
}
