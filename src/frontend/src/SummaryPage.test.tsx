import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

const emptySummary = { spendingByCategory: [], byMonth: [], countByCategory: [] }

function stubSummary(answer: () => Response) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(url === '/api/transactions/summary' ? answer() : Response.json([]))),
  )
}

// jsdom has no layout: without a size, the charts draw nothing.
class SizedResizeObserver {
  callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }
  observe() {
    this.callback([{ contentRect: { width: 900, height: 600 } } as ResizeObserverEntry], this)
  }
  unobserve() {}
  disconnect() {}
}

async function renderSummary(summary: object) {
  window.history.pushState({}, '', '/summary')
  vi.stubGlobal('ResizeObserver', SizedResizeObserver)
  stubSummary(() => Response.json(summary))
  render(<App />)
}

async function findChart(name: string) {
  return within(await screen.findByRole('region', { name }))
}

it('goes to the summary page with the link of the layout', async () => {
  window.history.pushState({}, '', '/rules')
  stubSummary(() => Response.json(emptySummary))
  render(<App />)

  fireEvent.click(await screen.findByRole('link', { name: 'Resumen' }))

  await screen.findByRole('heading', { name: 'Resumen' })
  expect(window.location.pathname).toBe('/summary')
})

it('lands on the log-in page when opening the summary without a session', async () => {
  window.history.pushState({}, '', '/summary')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))

  render(<App />)

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(window.location.pathname).toBe('/login')
})

it('says there is nothing to show when there are no transactions', async () => {
  window.history.pushState({}, '', '/summary')
  stubSummary(() => Response.json(emptySummary))

  render(<App />)

  await screen.findByText('Todavía no hay movimientos que resumir')
})

it('shows the charts when there are only transfers', async () => {
  await renderSummary({
    spendingByCategory: [{ category: 'TransfersOut', amount: 30 }],
    byMonth: [{ month: '2026-01-01', income: 0, spending: 30, difference: -30 }],
    countByCategory: [],
  })

  await screen.findByRole('region', { name: 'Gasto por categoría' })
  expect(screen.queryByText('Todavía no hay movimientos que resumir')).toBeNull()
})

it.each([
  ['the network fails', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['the server answers an error', () => Promise.resolve(Response.json(emptySummary, { status: 500 }))],
  ['the answer is not a summary', () => Promise.resolve(Response.json({ countByCategory: [] }))],
  ['the answer is empty', () => Promise.resolve(Response.json(null))],
])('shows an error when the summary cannot be loaded because %s', async (_, answer) => {
  window.history.pushState({}, '', '/summary')
  vi.stubGlobal('fetch', vi.fn(answer))

  render(<App />)

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo cargar el resumen')
  expect(window.location.pathname).toBe('/summary')
})

it('shows the spending chart with the translated name of each category', async () => {
  await renderSummary({
    spendingByCategory: [
      { category: 'Groceries', amount: 50 },
      { category: 'Clothing', amount: -20 },
    ],
    byMonth: [],
    countByCategory: [{ category: 'Groceries', outgoing: 1, incoming: 0 }],
  })

  const chart = await findChart('Gasto por categoría')

  expect(await chart.findByText('Supermercado')).toBeDefined()
  expect(chart.getByText('Ropa')).toBeDefined()
  expect(chart.queryByText('Groceries')).toBeNull()
})

it('shows the monthly chart with each month in order and its income and spending series', async () => {
  await renderSummary({
    spendingByCategory: [],
    byMonth: [
      { month: '2025-12-01', income: 1500, spending: 600, difference: 900 },
      { month: '2026-01-01', income: 1000, spending: 1300, difference: -300 },
    ],
    countByCategory: [{ category: 'Salary', outgoing: 0, incoming: 2 }],
  })

  const chart = await findChart('Balance mensual')

  const months = await chart.findAllByText(/^[a-z]{3} \d{4}$/)
  expect(months.map((m) => m.textContent)).toEqual(['dic 2025', 'ene 2026'])
  for (const series of ['Ingresos', 'Gastos']) expect(chart.getByText(series)).toBeDefined()
  expect(chart.queryByText('Diferencia')).toBeNull()
})

it('shows the count chart with each category and its outgoing and incoming series', async () => {
  await renderSummary({
    spendingByCategory: [],
    byMonth: [],
    countByCategory: [
      { category: 'Savings', outgoing: 2, incoming: 0 },
      { category: 'Groceries', outgoing: 8, incoming: 1 },
    ],
  })

  const chart = await findChart('Movimientos por categoría')

  expect(await chart.findByText('Ahorro')).toBeDefined()
  expect(chart.getByText('Supermercado')).toBeDefined()
  expect(chart.getByText('Número de movimientos según si el dinero sale o entra en la cuenta del extracto')).toBeDefined()
  for (const series of ['Sale de la cuenta', 'Entra en la cuenta']) expect(chart.getByText(series)).toBeDefined()
})

it('shows the own account series in the count chart', async () => {
  await renderSummary({
    spendingByCategory: [],
    byMonth: [],
    countByCategory: [{ category: 'Savings', outgoing: 2, incoming: 1, ownAccounts: true }],
  })

  const chart = await findChart('Movimientos por categoría')

  for (const series of ['Sale de la cuenta (entre cuentas propias)', 'Entra en la cuenta (entre cuentas propias)']) {
    expect(await chart.findByText(series)).toBeDefined()
  }
})

it('shows the difference chart with each month in order', async () => {
  await renderSummary({
    spendingByCategory: [],
    byMonth: [
      { month: '2025-12-01', income: 1500, spending: 600, difference: 900 },
      { month: '2026-01-01', income: 1000, spending: 1300, difference: -300 },
    ],
    countByCategory: [{ category: 'Salary', outgoing: 0, incoming: 2 }],
  })

  const chart = await findChart('Superávit o déficit por mes')

  const months = await chart.findAllByText(/^[a-z]{3} \d{4}$/)
  expect(months.map((m) => m.textContent)).toEqual(['dic 2025', 'ene 2026'])
})
