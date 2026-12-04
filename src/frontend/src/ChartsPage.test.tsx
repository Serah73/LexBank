import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import type { MonthlyMovement } from './historyTotals'

afterEach(() => {
  cleanup()
  observed.clear()
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

const emptyHistory = { months: [] }

// The charts the user chose for the dashboard: what is asked for and what is answered when saving.
interface Choice {
  get: () => Promise<Response>
  put: (body: unknown) => Promise<Response>
}

const defaultChoice: Choice = {
  get: () => Promise.resolve(Response.json({ charts: ['HistoryAmounts', 'HistoryCounts'] })),
  put: (body) => Promise.resolve(Response.json(body)),
}

function stubHistory(answer: () => Response, choice: Choice = defaultChoice) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/transactions/history') return Promise.resolve(answer())
    if (url !== '/api/dashboard-charts') return Promise.resolve(Response.json([]))
    return init?.method === 'PUT' ? choice.put(JSON.parse(init.body as string)) : choice.get()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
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

type Row = Partial<MonthlyMovement> & Pick<MonthlyMovement, 'category' | 'flow'>

function renderCharts(...rows: Row[]) {
  return renderChartsWith(defaultChoice, ...rows)
}

function renderChartsWith(choice: Choice, ...rows: Row[]) {
  window.history.pushState({}, '', '/charts')
  vi.stubGlobal('ResizeObserver', SizedResizeObserver)
  vi.stubGlobal('IntersectionObserver', StubIntersectionObserver)
  const months = rows.map((row) => ({
    month: '2026-01-01',
    bank: 'Ruralvia',
    outgoing: 0,
    incoming: 0,
    outgoingCount: 0,
    incomingCount: 0,
    counted: true,
    ...row,
  }))
  const fetchMock = stubHistory(() => Response.json({ months }), choice)
  render(<App />)
  return fetchMock
}

async function findChart(name: string) {
  return within(await screen.findByRole('region', { name }))
}

const quickAccess = async () => within(await screen.findByRole('navigation', { name: 'Acceso rápido a los gráficos' }))

it('keeps the quick access, and the name it shows, above the bar of controls', async () => {
  renderCharts(
    { category: 'Groceries', flow: 'Spending', outgoing: 10, outgoingCount: 1 },
    { category: 'Salary', flow: 'Income', incoming: 10, incomingCount: 1 },
  )
  const layerOf = (element: HTMLElement) => Number(/(?:^|\s)z-(\d+)(?:\s|$)/.exec(element.className)?.[1])

  const nav = await screen.findByRole('navigation', { name: 'Acceso rápido a los gráficos' })

  expect(layerOf(nav)).toBeGreaterThan(layerOf(screen.getByRole('toolbar').parentElement!))
})

it('goes to the charts page with the link of the layout', async () => {
  window.history.pushState({}, '', '/rules')
  stubHistory(() => Response.json(emptyHistory))
  render(<App />)

  fireEvent.click(await screen.findByRole('link', { name: 'Gráficos' }))

  await screen.findByRole('heading', { name: 'Gráficos' })
  expect(window.location.pathname).toBe('/charts')
})

it('lands on the log-in page when opening the charts without a session', async () => {
  window.history.pushState({}, '', '/charts')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(window.location.pathname).toBe('/login')
})

it('says there is nothing to show when there are no transactions', async () => {
  window.history.pushState({}, '', '/charts')
  stubHistory(() => Response.json(emptyHistory))

  render(<App />)

  await screen.findByText('Todavía no hay movimientos en el histórico')
})

it('shows the history charts, the totals and every other chart', async () => {
  renderCharts(
    { category: 'Salary', flow: 'Income', incoming: 1500, incomingCount: 1 },
    { category: 'Groceries', flow: 'Spending', outgoing: 50, outgoingCount: 1 },
  )

  for (const name of [
    'Gasto y ganancia',
    'Número de movimientos',
    'Reparto de gastos',
    'Reparto de ganancias',
    'Gasto por categoría',
    'Balance mensual',
    'Superávit o déficit por mes',
    'Movimientos por categoría',
  ]) {
    await findChart(name)
  }
  expect(screen.getByRole('status', { name: 'Gasto total' }).textContent).toBe('50,00 €')
})

it('shows the charts when there are only transfers', async () => {
  renderCharts({ category: 'TransfersOut', flow: 'Spending', outgoing: 30, outgoingCount: 1, counted: false })

  await findChart('Gasto por categoría')
  expect(screen.queryByText('Todavía no hay movimientos en el histórico')).toBeNull()
})

it('hides each chart that has nothing to show', async () => {
  renderCharts({ category: 'Savings', flow: 'OwnAccounts', outgoing: 200, outgoingCount: 2 })

  await findChart('Movimientos por categoría')

  for (const name of ['Gasto por categoría', 'Balance mensual', 'Superávit o déficit por mes', 'Reparto de gastos']) {
    expect(screen.queryByRole('region', { name })).toBeNull()
  }
  cleanup()
  renderCharts({ category: 'TransfersOut', flow: 'Spending', outgoing: 30, outgoingCount: 1, counted: false })

  await findChart('Gasto por categoría')
  expect(screen.queryByRole('region', { name: 'Movimientos por categoría' })).toBeNull()
})

it('updates every chart when another year is chosen', async () => {
  renderCharts(
    { month: '2025-03-01', category: 'Groceries', flow: 'Spending', outgoing: 40, outgoingCount: 1 },
    { month: '2026-03-01', category: 'Home', flow: 'Spending', outgoing: 30, outgoingCount: 1 },
  )
  const spending = await findChart('Gasto por categoría')
  const counts = await findChart('Movimientos por categoría')
  const shares = await findChart('Reparto de gastos')
  expect(await spending.findByText('Hogar')).toBeDefined()

  fireEvent.change(screen.getByRole('combobox', { name: 'Año' }), { target: { value: '2025' } })

  for (const chart of [spending, counts]) expect(await chart.findByText('Supermercado')).toBeDefined()
  await waitFor(() => expect(spending.queryByText('Hogar')).toBeNull())
  expect(shares.getByRole('status', { name: 'Total' }).textContent).toBe('40,00 €')
})

it('updates every chart when a category or a bank is unchosen', async () => {
  renderCharts(
    { category: 'Groceries', bank: 'Ruralvia', flow: 'Spending', outgoing: 50, outgoingCount: 1 },
    { category: 'Home', bank: 'Revolut', flow: 'Spending', outgoing: 30, outgoingCount: 1 },
  )
  const spending = await findChart('Gasto por categoría')
  const shares = await findChart('Reparto de gastos')
  expect(shares.getByRole('status', { name: 'Total' }).textContent).toBe('80,00 €')
  fireEvent.click(await screen.findByRole('button', { name: 'Filtros' }))

  fireEvent.click(screen.getByRole('checkbox', { name: 'Revolut' }))

  await waitFor(() => expect(shares.getByRole('status', { name: 'Total' }).textContent).toBe('50,00 €'))
  await waitFor(() => expect(spending.queryByText('Hogar')).toBeNull())
  expect(spending.getByText('Supermercado')).toBeDefined()
})

it('lists the legends in the order of the bars', async () => {
  renderCharts(
    { category: 'Salary', flow: 'Income', incoming: 1000, incomingCount: 1 },
    { category: 'Groceries', flow: 'Spending', outgoing: 300, outgoingCount: 1, incoming: 5, incomingCount: 1 },
  )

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

const salaryAndGroceries: Row[] = [
  { category: 'Salary', flow: 'Income', incoming: 1000, incomingCount: 1 },
  { category: 'Groceries', flow: 'Spending', outgoing: 50, outgoingCount: 1 },
]

it('shows a quick access for each chart on screen', async () => {
  renderCharts(...salaryAndGroceries)

  expect((await quickAccess()).getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Balance mensual',
    'Gasto por categoría',
    'Gasto y ganancia',
    'Movimientos por categoría',
    'Número de movimientos',
    'Reparto de ganancias',
    'Reparto de gastos',
    'Superávit o déficit por mes',
  ])
})

it('scrolls to a chart from its quick access', async () => {
  // jsdom does not implement scrolling.
  const scrollIntoView = vi.fn()
  Element.prototype.scrollIntoView = scrollIntoView
  renderCharts(...salaryAndGroceries)

  fireEvent.click((await quickAccess()).getByRole('button', { name: 'Balance mensual' }))

  expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  const target = scrollIntoView.mock.contexts[0] as HTMLElement
  expect(within(target).getByRole('region', { name: 'Balance mensual' })).toBeDefined()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

it('marks the quick access of the chart in view', async () => {
  renderCharts(...salaryAndGroceries)
  const access = await quickAccess()
  const current = () =>
    access.getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'true').map((b) => b.textContent)

  await scrollTo(await screen.findByRole('region', { name: 'Balance mensual' }))
  expect(current()).toEqual(['Balance mensual'])

  await scrollTo(screen.getByRole('region', { name: 'Reparto de gastos' }))
  expect(current()).toEqual(['Reparto de gastos'])
})

it('shows each share chart with its total', async () => {
  renderCharts(
    { category: 'Groceries', flow: 'Spending', outgoing: 50 },
    { category: 'Home', flow: 'Spending', outgoing: 30 },
    { category: 'Salary', flow: 'Income', incoming: 1500 },
  )

  const spent = await findChart('Reparto de gastos')
  const gained = await findChart('Reparto de ganancias')

  expect(spent.getByRole('status', { name: 'Total' }).textContent).toBe('80,00 €')
  expect(gained.getByRole('status', { name: 'Total' }).textContent).toBe('1500,00 €')
})

it('lists each category of a share chart with its amount and percentage', async () => {
  renderCharts(
    { category: 'Groceries', flow: 'Spending', outgoing: 50 },
    { category: 'Home', flow: 'Spending', outgoing: 30 },
  )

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
  renderCharts(...amounts.map(([category, outgoing]) => ({ category, flow: 'Spending' as const, outgoing })))

  const chart = await findChart('Reparto de gastos')

  expect(chart.getAllByRole('listitem').map((item) => item.firstElementChild?.nextElementSibling?.textContent)).toEqual([
    'Supermercado', 'Hogar', 'Salud', 'Viajes', 'Restaurantes', 'Transporte y vehículo', 'Ropa', 'Resto de categorías',
  ])
  expect(chart.getAllByRole('listitem').at(-1)?.textContent).toContain('3,00 €')
})

it('hides a share chart with nothing to split', async () => {
  renderCharts({ category: 'Groceries', flow: 'Spending', outgoing: 50 })

  await findChart('Reparto de gastos')

  expect(screen.queryByRole('region', { name: 'Reparto de ganancias' })).toBeNull()
})

it('shows the spending chart with the translated name of each category', async () => {
  renderCharts(
    { category: 'Groceries', flow: 'Spending', outgoing: 50, outgoingCount: 1 },
    { category: 'Clothing', flow: 'Spending', outgoing: 20, incoming: 40 },
  )

  const chart = await findChart('Gasto por categoría')

  expect(await chart.findByText('Supermercado')).toBeDefined()
  expect(chart.getByText('Ropa')).toBeDefined()
  expect(chart.queryByText('Groceries')).toBeNull()
})

const twoMonths: Row[] = [
  { month: '2026-01-01', category: 'Salary', flow: 'Income', incoming: 1500, incomingCount: 1 },
  { month: '2026-01-01', category: 'Home', flow: 'Spending', outgoing: 600, outgoingCount: 1 },
  { month: '2026-02-01', category: 'Salary', flow: 'Income', incoming: 1000, incomingCount: 1 },
  { month: '2026-02-01', category: 'Home', flow: 'Spending', outgoing: 1300, outgoingCount: 1 },
]

it('shows the monthly chart with each month in order and its income and spending series', async () => {
  renderCharts(...twoMonths)

  const chart = await findChart('Balance mensual')

  const months = await chart.findAllByText(/^[a-z]{3} \d{4}$/)
  expect(months.map((m) => m.textContent)).toEqual(['ene 2026', 'feb 2026'])
  for (const series of ['Ingresos', 'Gastos']) expect(chart.getByText(series)).toBeDefined()
  expect(chart.queryByText('Diferencia')).toBeNull()
})

it('shows the difference chart with each month in order', async () => {
  renderCharts(...twoMonths)

  const chart = await findChart('Superávit o déficit por mes')

  const months = await chart.findAllByText(/^[a-z]{3} \d{4}$/)
  expect(months.map((m) => m.textContent)).toEqual(['ene 2026', 'feb 2026'])
})

it('shows the count chart with each category and its outgoing and incoming series', async () => {
  renderCharts(
    { category: 'Savings', flow: 'OwnAccounts', outgoing: 100, outgoingCount: 2 },
    { category: 'Groceries', flow: 'Spending', outgoing: 80, outgoingCount: 8, incoming: 5, incomingCount: 1 },
  )

  const chart = await findChart('Movimientos por categoría')

  expect(await chart.findByText('Ahorro')).toBeDefined()
  expect(chart.getByText('Supermercado')).toBeDefined()
  expect(chart.getByText('Número de movimientos según si el dinero sale o entra en la cuenta del extracto')).toBeDefined()
  for (const series of ['Sale de la cuenta', 'Entra en la cuenta']) expect(chart.getByText(series)).toBeDefined()
})

it('shows the own account series in the count chart', async () => {
  renderCharts({ category: 'Savings', flow: 'OwnAccounts', outgoing: 100, outgoingCount: 2, incoming: 50, incomingCount: 1 })

  const chart = await findChart('Movimientos por categoría')

  for (const series of ['Sale de la cuenta (entre cuentas propias)', 'Entra en la cuenta (entre cuentas propias)']) {
    expect(await chart.findByText(series)).toBeDefined()
  }
})

it.each(['Gasto por categoría', 'Movimientos por categoría'])(
  'lists the categories of the chart "%s" alphabetically, with "Sin categoría" first',
  async (title) => {
    const categories = ['Travel', 'Restaurants', 'Uncategorized', 'Home'] as const
    renderCharts(...categories.map((category) => ({ category, flow: 'Spending' as const, outgoing: 10, outgoingCount: 1 })))

    const chart = await findChart(title)

    const ticks = await chart.findAllByText(/^(Viajes|Restaurantes|Sin categoría|Hogar)$/)
    expect(ticks.map((tick) => tick.textContent)).toEqual(['Sin categoría', 'Hogar', 'Restaurantes', 'Viajes'])
  },
)

const saves = (fetchMock: ReturnType<typeof stubHistory>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => JSON.parse(init!.body as string))

const balanceAndSpending: Row[] = [
  { category: 'Salary', flow: 'Income', incoming: 1000, incomingCount: 1 },
  { category: 'Groceries', flow: 'Spending', outgoing: 50, outgoingCount: 1 },
]

it('adds a chart to the dashboard from the chart itself', async () => {
  const fetchMock = renderCharts(...balanceAndSpending)

  fireEvent.click(await screen.findByRole('button', { name: 'Añadir al panel: Balance mensual' }))

  expect(await screen.findByRole('button', { name: 'Quitar del panel: Balance mensual' })).toBeDefined()
  expect(saves(fetchMock)).toEqual([{ charts: ['HistoryAmounts', 'HistoryCounts', 'MonthlyBalance'] }])
})

it('removes a chart from the dashboard from the chart itself', async () => {
  const fetchMock = renderCharts(...balanceAndSpending)

  fireEvent.click(await screen.findByRole('button', { name: 'Quitar del panel: Gasto y ganancia' }))

  expect(await screen.findByRole('button', { name: 'Añadir al panel: Gasto y ganancia' })).toBeDefined()
  expect(saves(fetchMock)).toEqual([{ charts: ['HistoryCounts'] }])
})

it('restores the pin and shows an error when saving fails', async () => {
  renderChartsWith({ ...defaultChoice, put: () => Promise.resolve(new Response(null, { status: 500 })) }, ...balanceAndSpending)

  fireEvent.click(await screen.findByRole('button', { name: 'Añadir al panel: Balance mensual' }))

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo guardar la elección de gráficos')
  expect(screen.getByRole('button', { name: 'Añadir al panel: Balance mensual' })).toBeDefined()
})

it('allows no other change while a pin is being saved', async () => {
  let answer: (response: Response) => void = () => {}
  const fetchMock = renderChartsWith(
    { ...defaultChoice, put: () => new Promise<Response>((resolve) => (answer = resolve)) },
    ...balanceAndSpending,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Añadir al panel: Balance mensual' }))
  const other = await screen.findByRole('button', { name: 'Añadir al panel: Reparto de gastos' })
  await vi.waitFor(() => expect(other.getAttribute('aria-disabled')).toBe('true'))

  fireEvent.click(other)

  expect(saves(fetchMock)).toHaveLength(1)
  act(() => answer(Response.json({ charts: ['HistoryAmounts', 'HistoryCounts', 'MonthlyBalance'] })))
  await vi.waitFor(() => expect(other.getAttribute('aria-disabled')).toBe('false'))
})

it('shows the charts without pins when the choice cannot be loaded', async () => {
  renderChartsWith({ ...defaultChoice, get: () => Promise.resolve(new Response(null, { status: 500 })) }, ...balanceAndSpending)

  await findChart('Balance mensual')

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo cargar la elección de gráficos')
  expect(screen.queryByRole('button', { name: /panel: / })).toBeNull()
})

it('shows the charts alphabetically whatever the order chosen for the dashboard', async () => {
  renderChartsWith(
    { ...defaultChoice, get: () => Promise.resolve(Response.json({ charts: ['HistoryAmounts', 'MonthlyBalance'] })) },
    ...balanceAndSpending,
  )

  const amounts = await screen.findByRole('region', { name: 'Gasto y ganancia' })
  const balance = await screen.findByRole('region', { name: 'Balance mensual' })

  expect(balance.compareDocumentPosition(amounts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
