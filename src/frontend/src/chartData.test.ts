import { expect, it } from 'vitest'
import { countByCategory, monthlyBalance, shares, spendingByCategory } from './chartData'
import type { MonthlyMovement } from './historyTotals'

function row(movement: Partial<MonthlyMovement> & Pick<MonthlyMovement, 'category' | 'flow'>): MonthlyMovement {
  return {
    month: '2026-01-01',
    bank: 'Ruralvia',
    outgoing: 0,
    incoming: 0,
    outgoingCount: 0,
    incomingCount: 0,
    counted: true,
    ...movement,
  }
}

it('adds up the spending of each category, less its refunds, and can be negative', () => {
  const rows = [
    row({ category: 'Groceries', flow: 'Spending', outgoing: 20, outgoingCount: 1 }),
    row({ category: 'Groceries', flow: 'Spending', outgoing: 30.5, bank: 'Revolut' }),
    row({ category: 'Clothing', flow: 'Spending', outgoing: 50, incoming: 70 }),
    row({ category: 'Restaurants', flow: 'Spending', outgoing: 80, incoming: 30, month: '2026-02-01' }),
  ]

  expect(spendingByCategory(rows)).toEqual([
    { category: 'Groceries', amount: 50.5 },
    { category: 'Clothing', amount: -20 },
    { category: 'Restaurants', amount: 50 },
  ])
})

it('leaves income and own account rows out of the spending of each category', () => {
  const rows = [
    row({ category: 'Salary', flow: 'Income', incoming: 1500 }),
    row({ category: 'Savings', flow: 'OwnAccounts', outgoing: 200 }),
    row({ category: 'TransfersOut', flow: 'Spending', outgoing: 10 }),
    row({ category: 'Uncategorized', flow: 'Income', incoming: 90 }),
    row({ category: 'Uncategorized', flow: 'Spending', outgoing: 35 }),
  ]

  expect(spendingByCategory(rows)).toEqual([
    { category: 'TransfersOut', amount: 10 },
    { category: 'Uncategorized', amount: 35 },
  ])
})

it('adds up the income, spending and difference of each month, in order', () => {
  const rows = [
    row({ category: 'Travel', flow: 'Spending', outgoing: 250, month: '2025-01-01' }),
    row({ category: 'Salary', flow: 'Income', incoming: 1500, month: '2025-12-01' }),
    row({ category: 'Home', flow: 'Spending', outgoing: 600, month: '2025-12-01' }),
    row({ category: 'Salary', flow: 'Income', incoming: 1000, month: '2026-01-01' }),
    row({ category: 'Groceries', flow: 'Spending', outgoing: 300, month: '2026-01-01' }),
  ]

  expect(monthlyBalance(rows)).toEqual([
    { month: '2025-01-01', income: 0, spending: 250, difference: -250 },
    { month: '2025-12-01', income: 1500, spending: 600, difference: 900 },
    { month: '2026-01-01', income: 1000, spending: 300, difference: 700 },
  ])
})

it('counts a negative income and a refund against their side of the month', () => {
  const rows = [
    row({ category: 'TransfersIn', flow: 'Income', incoming: 25, outgoing: 40 }),
    row({ category: 'Clothing', flow: 'Spending', outgoing: 80, incoming: 30 }),
  ]

  expect(monthlyBalance(rows)).toEqual([{ month: '2026-01-01', income: -15, spending: 50, difference: -65 }])
})

it('leaves own account rows out of every month', () => {
  const rows = [
    row({ category: 'Salary', flow: 'Income', incoming: 1500 }),
    row({ category: 'Savings', flow: 'OwnAccounts', outgoing: 200 }),
    row({ category: 'Savings', flow: 'OwnAccounts', outgoing: 300, month: '2026-02-01' }),
  ]

  expect(monthlyBalance(rows)).toEqual([{ month: '2026-01-01', income: 1500, spending: 0, difference: 1500 }])
})

it('counts the outgoing and incoming movements of each category, marking the own accounts', () => {
  const rows = [
    row({ category: 'Savings', flow: 'OwnAccounts', outgoingCount: 1 }),
    row({ category: 'Internal', flow: 'OwnAccounts', incomingCount: 1 }),
    row({ category: 'Groceries', flow: 'Spending', outgoingCount: 1 }),
    row({ category: 'Groceries', flow: 'Spending', outgoingCount: 1, incomingCount: 1, bank: 'Revolut' }),
  ]

  expect(countByCategory(rows)).toEqual([
    { category: 'Savings', outgoing: 1, incoming: 0, ownAccounts: true },
    { category: 'Internal', outgoing: 0, incoming: 1, ownAccounts: true },
    { category: 'Groceries', outgoing: 2, incoming: 1, ownAccounts: false },
  ])
})

it('leaves the rows that are not counted out of the counts', () => {
  const rows = [
    row({ category: 'TransfersOut', flow: 'Spending', outgoingCount: 1, counted: false }),
    row({ category: 'BizumIn', flow: 'Income', incomingCount: 1, counted: false }),
    row({ category: 'Groceries', flow: 'Spending', outgoingCount: 1 }),
  ]

  expect(countByCategory(rows)).toEqual([{ category: 'Groceries', outgoing: 1, incoming: 0, ownAccounts: false }])
})

it('splits the net of each category into the spending and the gain shares', () => {
  const rows = [
    row({ category: 'Salary', flow: 'Income', incoming: 1500 }),
    row({ category: 'Groceries', flow: 'Spending', outgoing: 80, incoming: 30 }),
    row({ category: 'Clothing', flow: 'Spending', outgoing: 50, incoming: 70 }),
    row({ category: 'Home', flow: 'Spending', outgoing: 30, incoming: 30 }),
    row({ category: 'TransfersIn', flow: 'Income', incoming: 25, outgoing: 40 }),
    row({ category: 'Savings', flow: 'OwnAccounts', outgoing: 200, incoming: 100 }),
  ]

  expect(shares(rows)).toEqual({
    spending: [
      { category: 'Groceries', amount: 50 },
      { category: 'TransfersIn', amount: 15 },
    ],
    gain: [
      { category: 'Salary', amount: 1500 },
      { category: 'Clothing', amount: 20 },
    ],
  })
})

it('puts the uncategorized amounts in both shares', () => {
  const rows = [
    row({ category: 'Uncategorized', flow: 'Spending', outgoing: 35 }),
    row({ category: 'Uncategorized', flow: 'Income', incoming: 90 }),
  ]

  expect(shares(rows)).toEqual({
    spending: [{ category: 'Uncategorized', amount: 35 }],
    gain: [{ category: 'Uncategorized', amount: 90 }],
  })
})
