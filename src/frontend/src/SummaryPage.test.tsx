import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  observed.clear()
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

const emptySummary = { spendingByCategory: [], byMonth: [], countByCategory: [], spendingShare: [], gainShare: [] }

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

// jsdom does not tell what is on screen: the tests say which element came into view.
const observed = new Map<Element, IntersectionObserverCallback>()

class StubIntersectionObserver {
  callback: IntersectionObserverCallback
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
  }
  observe(element: Element) {
    observed.set(element, this.callback)
  }
  disconnect() {}
}

async function scrollTo(region: HTMLElement) {
  // The charts are observed in an effect, which may run after the quick access shows up.
  const [target, callback] = await vi.waitFor(() => {
    const entry = [...observed].find(([element]) => element.contains(region))
    if (!entry) throw new Error('The chart is not observed yet')
    return entry
  })
  act(() => callback([{ target, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
}

async function renderSummary(summary: object) {
  window.history.pushState({}, '', '/summary')
  vi.stubGlobal('ResizeObserver', SizedResizeObserver)
  vi.stubGlobal('IntersectionObserver', StubIntersectionObserver)
  stubSummary(() => Response.json({ ...emptySummary, ...summary }))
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
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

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

it('hides each chart that has nothing to show', async () => {
  await renderSummary({ countByCategory: [{ category: 'Savings', outgoing: 2, incoming: 0, ownAccounts: true }] })

  await findChart('Movimientos por categoría')

  for (const name of ['Gasto por categoría', 'Balance mensual', 'Superávit o déficit por mes']) {
    expect(screen.queryByRole('region', { name })).toBeNull()
  }
  cleanup()
  await renderSummary({ spendingByCategory: [{ category: 'TransfersOut', amount: 30 }] })

  await findChart('Gasto por categoría')
  expect(screen.queryByRole('region', { name: 'Movimientos por categoría' })).toBeNull()
})

it('lists the legends in the order of the bars', async () => {
  await renderSummary({
    byMonth: [{ month: '2026-01-01', income: 1000, spending: 300, difference: 700 }],
    countByCategory: [{ category: 'Groceries', outgoing: 1, incoming: 1, ownAccounts: false }],
  })

  const balance = await findChart('Balance mensual')
  const counts = await findChart('Movimientos por categoría')

  // Recharts may draw the legend a moment after the chart.
  const legend = async (chart: typeof balance) => (await chart.findAllByRole('listitem')).map((item) => item.textContent)
  expect(await legend(balance)).toEqual(['Ingresos', 'Gastos'])
  expect(await legend(counts)).toEqual([
    'Sale de la cuenta',
    'Entra en la cuenta',
    'Sale de la cuenta (entre cuentas propias)',
    'Entra en la cuenta (entre cuentas propias)',
  ])
})

it('shows a quick access for each group of charts on screen', async () => {
  await renderSummary({
    spendingShare: [{ category: 'Groceries', amount: 50 }],
    byMonth: [{ month: '2026-01-01', income: 1000, spending: 50, difference: 950 }],
    countByCategory: [{ category: 'Groceries', outgoing: 1, incoming: 0, ownAccounts: false }],
  })

  const quickAccess = within(await screen.findByRole('navigation', { name: 'Acceso rápido a los gráficos' }))

  expect(quickAccess.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Reparto',
    'Balance por mes',
    'Movimientos por categoría',
  ])
})

it('scrolls to a chart from its quick access', async () => {
  // jsdom does not implement scrolling.
  const scrollIntoView = vi.fn()
  Element.prototype.scrollIntoView = scrollIntoView
  await renderSummary({
    spendingShare: [{ category: 'Groceries', amount: 50 }],
    byMonth: [{ month: '2026-01-01', income: 1000, spending: 50, difference: 950 }],
  })
  const quickAccess = within(await screen.findByRole('navigation', { name: 'Acceso rápido a los gráficos' }))

  fireEvent.click(quickAccess.getByRole('button', { name: 'Balance por mes' }))

  expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  const target = scrollIntoView.mock.contexts[0] as HTMLElement
  expect(within(target).getByRole('region', { name: 'Balance mensual' })).toBeDefined()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

it('marks the quick access of the chart in view', async () => {
  await renderSummary({
    spendingShare: [{ category: 'Groceries', amount: 50 }],
    byMonth: [{ month: '2026-01-01', income: 1000, spending: 50, difference: 950 }],
  })
  const quickAccess = within(await screen.findByRole('navigation', { name: 'Acceso rápido a los gráficos' }))
  const current = () =>
    quickAccess.getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'true').map((b) => b.textContent)

  await scrollTo(screen.getByRole('region', { name: 'Balance mensual' }))
  expect(current()).toEqual(['Balance por mes'])

  await scrollTo(screen.getByRole('region', { name: 'Reparto de gastos' }))
  expect(current()).toEqual(['Reparto'])
})

it.each([
  ['the network fails', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['the server answers an error', () => Promise.resolve(Response.json(emptySummary, { status: 500 }))],
  ['the answer is not a summary', () => Promise.resolve(Response.json({ countByCategory: [] }))],
  ['the answer is empty', () => Promise.resolve(Response.json(null))],
  ['the answer lacks the shares', () => Promise.resolve(Response.json({ spendingByCategory: [], byMonth: [], countByCategory: [] }))],
])('shows an error when the summary cannot be loaded because %s', async (_, answer) => {
  window.history.pushState({}, '', '/summary')
  vi.stubGlobal('fetch', vi.fn(answer))

  render(<App />)

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo cargar el resumen')
  expect(window.location.pathname).toBe('/summary')
})

it('shows each share chart with its total', async () => {
  await renderSummary({
    spendingByCategory: [{ category: 'Groceries', amount: 50 }],
    spendingShare: [
      { category: 'Groceries', amount: 50 },
      { category: 'Home', amount: 30 },
    ],
    gainShare: [{ category: 'Salary', amount: 1500 }],
  })

  const spent = await findChart('Reparto de gastos')
  const gained = await findChart('Reparto de ganancias')

  expect(spent.getByRole('status', { name: 'Total' }).textContent).toBe('80,00 €')
  expect(gained.getByRole('status', { name: 'Total' }).textContent).toBe('1500,00 €')
})

it('lists each category of a share chart with its amount and percentage', async () => {
  await renderSummary({
    spendingShare: [
      { category: 'Groceries', amount: 50 },
      { category: 'Home', amount: 30 },
    ],
    spendingByCategory: [{ category: 'Groceries', amount: 50 }],
  })

  const chart = await findChart('Reparto de gastos')

  expect(chart.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Supermercado50,00 €62,5 %',
    'Hogar30,00 €37,5 %',
  ])
})

it('groups the smallest categories of a share chart', async () => {
  const amounts = [
    ['Pets', 2], ['Groceries', 40], ['Home', 30], ['Cash', 1], ['Health', 10],
    ['Travel', 6], ['Restaurants', 5], ['Transport', 4], ['Clothing', 3],
  ] as const
  await renderSummary({
    spendingShare: amounts.map(([category, amount]) => ({ category, amount })),
    spendingByCategory: [{ category: 'Groceries', amount: 40 }],
  })

  const chart = await findChart('Reparto de gastos')

  expect(chart.getAllByRole('listitem').map((item) => item.firstElementChild?.nextElementSibling?.textContent)).toEqual([
    'Supermercado', 'Hogar', 'Salud', 'Viajes', 'Restaurantes', 'Transporte y vehículo', 'Ropa', 'Resto de categorías',
  ])
  expect(chart.getAllByRole('listitem').at(-1)?.textContent).toContain('3,00 €')
})

it('hides a share chart with nothing to split', async () => {
  await renderSummary({
    spendingShare: [{ category: 'Groceries', amount: 50 }],
    spendingByCategory: [{ category: 'Groceries', amount: 50 }],
  })

  await findChart('Reparto de gastos')

  expect(screen.queryByRole('region', { name: 'Reparto de ganancias' })).toBeNull()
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

it.each([
  ['Gasto por categoría', 'spendingByCategory'],
  ['Movimientos por categoría', 'countByCategory'],
])('lists the categories of the chart "%s" alphabetically, with "Sin categoría" first', async (title, list) => {
  const categories = ['Travel', 'Restaurants', 'Uncategorized', 'Home']
  await renderSummary({
    [list]: categories.map((category) => ({ category, amount: 10, outgoing: 1, incoming: 0, ownAccounts: false })),
  })

  const chart = await findChart(title)

  const ticks = await chart.findAllByText(/^(Viajes|Restaurantes|Sin categoría|Hogar)$/)
  expect(ticks.map((tick) => tick.textContent)).toEqual(['Sin categoría', 'Hogar', 'Restaurantes', 'Viajes'])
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
