import type { MonthlyMovement } from './historyTotals'

// Adds up the amount of every group, keeping the groups in the order they first appear.
function sumBy<T>(items: T[], key: (item: T) => string, amount: (item: T) => number) {
  const totals = new Map<string, { item: T; amount: number }>()
  for (const item of items) {
    const total = totals.get(key(item)) ?? { item, amount: 0 }
    total.amount += amount(item)
    totals.set(key(item), total)
  }
  return [...totals.values()]
}

// Spending less refunds: a category refunded beyond its spending is negative.
export function spendingByCategory(rows: MonthlyMovement[]) {
  return sumBy(
    rows.filter((row) => row.flow === 'Spending'),
    (row) => row.category,
    (row) => row.outgoing - row.incoming,
  ).map(({ item, amount }) => ({ category: item.category, amount }))
}

export function monthlyBalance(rows: MonthlyMovement[]) {
  const income = (row: MonthlyMovement) => (row.flow === 'Income' ? row.incoming - row.outgoing : 0)
  const spending = (row: MonthlyMovement) => (row.flow === 'Spending' ? row.outgoing - row.incoming : 0)
  const months = [...new Set(rows.filter((row) => row.flow !== 'OwnAccounts').map((row) => row.month))].sort()
  return months.map((month) => {
    const ofMonth = rows.filter((row) => row.month === month)
    const monthIncome = ofMonth.reduce((total, row) => total + income(row), 0)
    const monthSpending = ofMonth.reduce((total, row) => total + spending(row), 0)
    return { month, income: monthIncome, spending: monthSpending, difference: monthIncome - monthSpending }
  })
}

export function countByCategory(rows: MonthlyMovement[]) {
  const counted = rows.filter((row) => row.counted)
  const categories = [...new Set(counted.map((row) => row.category))]
  return categories.map((category) => {
    const ofCategory = counted.filter((row) => row.category === category)
    return {
      category,
      outgoing: ofCategory.reduce((total, row) => total + row.outgoingCount, 0),
      incoming: ofCategory.reduce((total, row) => total + row.incomingCount, 0),
      ownAccounts: ofCategory.some((row) => row.flow === 'OwnAccounts'),
    }
  })
}

// The net of a category splits into spending (negative) and gain (positive); a category netting zero is in neither.
export function shares(rows: MonthlyMovement[]) {
  const nets = sumBy(
    rows.filter((row) => row.flow !== 'OwnAccounts'),
    // Grouping by flow too keeps the two signs of Uncategorized apart.
    (row) => `${row.category}/${row.flow}`,
    (row) => row.incoming - row.outgoing,
  ).map(({ item, amount }) => ({ category: item.category, amount }))
  return {
    spending: nets.filter((net) => net.amount < 0).map((net) => ({ ...net, amount: -net.amount })),
    gain: nets.filter((net) => net.amount > 0),
  }
}
