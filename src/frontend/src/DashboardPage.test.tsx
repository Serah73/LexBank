import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { bankNames, categoryNames } from './messages'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

// The tests must not depend on how many categories or banks there are.
const categoryTotal = Object.keys(categoryNames).length
const bankTotal = Object.keys(bankNames).length

const emptyHistory = { months: [] }

const defaultCharts = ['HistoryAmounts', 'HistoryCounts']

// Each request gets its own answer: the dashboard asks for the history and for the charts the user chose.
function stubHistory(answer: () => Response | Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        url === '/api/transactions/history'
          ? answer()
          : url === '/api/dashboard-charts'
            ? Response.json({ charts: defaultCharts })
            : Response.json([]),
      ),
    ),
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

type Row = {
  month: string
  category: string
  bank: string
  outgoing?: number
  incoming?: number
  outgoingCount?: number
  incomingCount?: number
  flow?: string
  counted?: boolean
}

// The quick access of the charts watches what is on screen.
class NoIntersectionObserver {
  observe() {}
  disconnect() {}
}

function renderHistory(...rows: Row[]) {
  window.history.pushState({}, '', '/dashboard')
  vi.stubGlobal('ResizeObserver', SizedResizeObserver)
  vi.stubGlobal('IntersectionObserver', NoIntersectionObserver)
  const months = rows.map((row) => ({ outgoing: 0, incoming: 0, outgoingCount: 0, incomingCount: 0, ...row }))
  stubHistory(() => Response.json({ months }))
  render(<App />)
}

it('goes to the dashboard with the link of the layout', async () => {
  window.history.pushState({}, '', '/rules')
  stubHistory(() => Response.json(emptyHistory))
  render(<App />)

  fireEvent.click(await screen.findByRole('link', { name: 'Panel de control' }))

  await screen.findByRole('heading', { name: 'Panel de control' })
  expect(window.location.pathname).toBe('/dashboard')
})

it('lands on the dashboard when opening an address the app does not have', async () => {
  window.history.pushState({}, '', '/history')
  stubHistory(() => Response.json(emptyHistory))

  render(<App />)

  await screen.findByRole('heading', { name: 'Panel de control' })
  expect(window.location.pathname).toBe('/dashboard')
})

it('lists the dashboard first in the side menu, without the history', async () => {
  window.history.pushState({}, '', '/rules')
  stubHistory(() => Response.json(emptyHistory))

  render(<App />)

  await screen.findByRole('link', { name: 'Panel de control' })
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Panel de control',
    'Movimientos',
    'Gráficos',
    'Reglas',
  ])
})

it('lands on the log-in page when opening the dashboard without a session', async () => {
  window.history.pushState({}, '', '/dashboard')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(window.location.pathname).toBe('/login')
})

it('says there is nothing to show when there are no transactions', async () => {
  window.history.pushState({}, '', '/dashboard')
  stubHistory(() => Response.json(emptyHistory))

  render(<App />)

  await screen.findByText('Todavía no hay movimientos en el histórico')
})

it.each([
  ['the network fails', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['the server answers an error', () => Promise.resolve(Response.json(emptyHistory, { status: 500 }))],
  ['the answer is not a history', () => Promise.resolve(Response.json({ months: 'none' }))],
  ['the answer is empty', () => Promise.resolve(Response.json(null))],
])('shows an error when the history cannot be loaded because %s', async (_, answer) => {
  window.history.pushState({}, '', '/dashboard')
  stubHistory(answer)

  render(<App />)

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo cargar el histórico')
  expect(window.location.pathname).toBe('/dashboard')
})

it('shows every month of the most recent year in both charts', async () => {
  renderHistory(
    { month: '2025-05-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 },
    { month: '2026-03-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 20, outgoingCount: 1 },
  )

  for (const name of ['Gasto y ganancia', 'Número de movimientos']) {
    const chart = within(await screen.findByRole('region', { name }))
    const months = await chart.findAllByText(/^[a-z]{3,4} \d{4}$/)
    expect(months.map((m) => m.textContent)).toEqual(
      ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'].map((m) => `${m} 2026`),
    )
  }
})

function totals() {
  return ['Gasto total', 'Ganancia total', 'Total de movimientos'].map(
    (name) => screen.getByRole('status', { name }).textContent,
  )
}

it('shows the totals of the chosen year and switches to another year with transactions', async () => {
  renderHistory(
    { month: '2024-05-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 },
    { month: '2026-01-01', category: 'Salary', bank: 'Ruralvia', incoming: 1500, incomingCount: 1 },
    { month: '2026-03-01', category: 'Groceries', bank: 'Revolut', outgoing: 20.5, incoming: 5, outgoingCount: 2, incomingCount: 1 },
  )

  const year = (await screen.findByRole('combobox', { name: 'Año' })) as HTMLSelectElement
  expect(within(year).getAllByRole('option').map((o) => o.textContent)).toEqual(['2026', '2024'])
  expect(year.value).toBe('2026')
  expect(totals()).toEqual(['20,50\u00a0€', '1505,00\u00a0€', '4'])

  fireEvent.change(year, { target: { value: '2024' } })

  expect(totals()).toEqual(['10,00\u00a0€', '0,00\u00a0€', '1'])
  expect(await screen.findAllByText('may 2024')).not.toHaveLength(0)
})

const filtersToggle = () => screen.getByRole('button', { name: 'Filtros' })

async function openFilters() {
  fireEvent.click(await screen.findByRole('button', { name: 'Filtros' }))
}

function checkboxes(group: string) {
  return within(screen.getByRole('group', { name: group })).getAllByRole('checkbox') as HTMLInputElement[]
}

function uncheckedNames(group: string) {
  return checkboxes(group)
    .filter((box) => !box.checked)
    .map((box) => box.labels?.[0].textContent)
}

it('chooses every bank and every category except internal movements at first', async () => {
  renderHistory(
    { month: '2026-01-01', category: 'Savings', bank: 'Revolut', outgoing: 100, outgoingCount: 1 },
    { month: '2026-01-01', category: 'Internal', bank: 'Ruralvia', outgoing: 40, outgoingCount: 1 },
    { month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 },
  )

  await openFilters()

  expect(checkboxes('Categorías')).toHaveLength(categoryTotal)
  expect(uncheckedNames('Categorías')).toEqual(['Movimientos internos'])
  expect(checkboxes('Bancos')).toHaveLength(bankTotal)
  expect(uncheckedNames('Bancos')).toEqual([])
  expect(totals()).toEqual(['110,00\u00a0€', '0,00\u00a0€', '2'])
})

it('shows the totals of the chosen categories and banks only', async () => {
  renderHistory(
    { month: '2026-01-01', category: 'TransfersOut', bank: 'Ruralvia', outgoing: 100, outgoingCount: 1 },
    { month: '2026-02-01', category: 'TransfersOut', bank: 'Revolut', outgoing: 30, outgoingCount: 2 },
    { month: '2026-02-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 },
    { month: '2026-03-01', category: 'Internal', bank: 'Ruralvia', incoming: 40, incomingCount: 1 },
  )
  await openFilters()
  const check = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }))
  expect(totals()).toEqual(['140,00\u00a0€', '0,00\u00a0€', '4'])

  check('Supermercado')
  check('Revolut')

  expect(totals()).toEqual(['100,00\u00a0€', '0,00\u00a0€', '1'])

  check('Movimientos internos')
  check('Revolut')

  expect(totals()).toEqual(['130,00\u00a0€', '40,00\u00a0€', '4'])
})

it('names the amounts as spending and gain', async () => {
  renderHistory({ month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })

  for (const name of ['Gasto y ganancia', 'Número de movimientos']) {
    const chart = within(await screen.findByRole('region', { name }))
    // Recharts may draw the legend a moment after the chart.
    const legend = await chart.findAllByRole('listitem')
    expect(legend.map((item) => item.textContent)).toEqual(['Gasto', 'Ganancia'])
  }
})

it('lists the filters alphabetically, with "Sin categoría" first', async () => {
  renderHistory({ month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })
  await openFilters()
  // A few names out of each list, so that the test does not depend on the size of the catalogs.
  const listed = (title: string, names: string[]) =>
    checkboxes(title)
      .map((checkbox) => checkbox.closest('label')!.textContent!)
      .filter((name) => names.includes(name))

  expect(checkboxes('Categorías')[0].closest('label')!.textContent).toBe('Sin categoría')
  expect(listed('Categorías', ['Viajes', 'Ahorro', 'Supermercado', 'Hogar'])).toEqual(['Ahorro', 'Hogar', 'Supermercado', 'Viajes'])
  expect(listed('Bancos', ['Ruralvía', 'Revolut'])).toEqual(['Revolut', 'Ruralvía'])
})

it('chooses every category or none at once', async () => {
  renderHistory(
    { month: '2026-01-01', category: 'Internal', bank: 'Ruralvia', outgoing: 40, outgoingCount: 1 },
    { month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 },
  )
  await openFilters()
  const group = within(screen.getByRole('group', { name: 'Categorías' }))

  fireEvent.click(group.getByRole('button', { name: 'Ninguna' }))

  expect(uncheckedNames('Categorías')).toHaveLength(checkboxes('Categorías').length)
  expect(totals()).toEqual(['0,00\u00a0€', '0,00\u00a0€', '0'])

  fireEvent.click(group.getByRole('button', { name: 'Todas' }))

  expect(uncheckedNames('Categorías')).toEqual([])
  expect(totals()).toEqual(['50,00\u00a0€', '0,00\u00a0€', '2'])
})

it('chooses every bank or none at once', async () => {
  renderHistory(
    { month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 },
    { month: '2026-01-01', category: 'Groceries', bank: 'Revolut', outgoing: 5, outgoingCount: 1 },
  )
  await openFilters()
  const group = within(screen.getByRole('group', { name: 'Bancos' }))

  fireEvent.click(group.getByRole('button', { name: 'Ninguno' }))

  expect(uncheckedNames('Bancos')).toHaveLength(checkboxes('Bancos').length)
  expect(totals()).toEqual(['0,00\u00a0€', '0,00\u00a0€', '0'])

  fireEvent.click(group.getByRole('button', { name: 'Todos' }))

  expect(uncheckedNames('Bancos')).toEqual([])
  expect(totals()).toEqual(['15,00\u00a0€', '0,00\u00a0€', '2'])
})

it('opens and closes the filters', async () => {
  renderHistory({ month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })
  const toggle = await screen.findByRole('button', { name: 'Filtros' })

  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('group', { name: 'Categorías' })).toBeNull()

  fireEvent.click(toggle)

  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('group', { name: 'Categorías' })).toBeDefined()
  expect(screen.getByRole('group', { name: 'Bancos' })).toBeDefined()

  fireEvent.click(toggle)

  expect(screen.queryByRole('group', { name: 'Categorías' })).toBeNull()
})

it('keeps the choice after closing the filters', async () => {
  renderHistory(
    { month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 },
    { month: '2026-01-01', category: 'Home', bank: 'Ruralvia', outgoing: 5, outgoingCount: 1 },
  )
  await openFilters()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Supermercado' }))

  fireEvent.click(filtersToggle())

  expect(totals()).toEqual(['5,00\u00a0€', '0,00\u00a0€', '1'])

  fireEvent.click(filtersToggle())

  expect(uncheckedNames('Categorías')).toEqual(['Movimientos internos', 'Supermercado'])
})

const activeFilters = () =>
  within(screen.getByRole('list', { name: 'Filtros activos' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

it('shows how much is chosen while the filters are closed', async () => {
  renderHistory({ month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })
  await screen.findByRole('button', { name: 'Filtros' })

  expect(activeFilters()).toContain(`${categoryTotal - 1} de ${categoryTotal} categorías`)

  fireEvent.click(filtersToggle())

  expect(screen.queryByRole('list', { name: 'Filtros activos' })).toBeNull()
})

it('shows a tag for each choice when there are three or fewer', async () => {
  renderHistory({ month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })
  await openFilters()
  const check = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }))
  fireEvent.click(screen.getByRole('button', { name: 'Ninguna' }))
  for (const name of ['Viajes', 'Supermercado', 'Hogar']) check(name)

  fireEvent.click(filtersToggle())

  expect(activeFilters()).toEqual(['Hogar', 'Supermercado', 'Viajes', 'Revolut', 'Ruralvía'])

  fireEvent.click(filtersToggle())
  check('Mascotas')
  fireEvent.click(filtersToggle())

  expect(activeFilters()).toEqual([`4 de ${categoryTotal} categorías`, 'Revolut', 'Ruralvía'])
})

it('says when nothing is chosen', async () => {
  renderHistory({ month: '2026-01-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })
  await openFilters()
  fireEvent.click(screen.getByRole('button', { name: 'Ninguna' }))
  fireEvent.click(screen.getByRole('button', { name: 'Ninguno' }))

  fireEvent.click(filtersToggle())

  expect(activeFilters()).toEqual(['Ninguna categoría', 'Ningún banco'])
})

// Focusing a chart with the keyboard opens the tooltip of its first month.
async function focusChart(name: string) {
  const chart = within(await screen.findByRole('region', { name }))
  fireEvent.focus(await chart.findByRole('application'))
  return chart
}

it('says the chosen filters leave a month without movements', async () => {
  renderHistory({ month: '2026-03-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })

  const chart = await focusChart('Gasto y ganancia')

  expect(await chart.findByText('Sin movimientos con los filtros elegidos')).toBeDefined()
})

it('announces the notice of an empty month to screen readers', async () => {
  renderHistory({ month: '2026-03-01', category: 'Groceries', bank: 'Ruralvia', outgoing: 10, outgoingCount: 1 })

  const chart = await focusChart('Gasto y ganancia')

  const notice = await chart.findByRole('status')
  expect(notice.textContent).toContain('Sin movimientos con los filtros elegidos')
  expect(notice.getAttribute('aria-live')).toBe('assertive')
})

const spendingAndIncome: Row[] = [
  { month: '2026-01-01', category: 'Salary', bank: 'Ruralvia', incoming: 1500, incomingCount: 1, flow: 'Income', counted: true },
  { month: '2026-01-01', category: 'Home', bank: 'Ruralvia', outgoing: 600, outgoingCount: 1, flow: 'Spending', counted: true },
]

// Answers the history and the charts the user chose; every save is kept to be answered by the test.
function stubChoice(
  charts: string[] | Promise<Response>,
  save: (body: unknown) => Promise<Response> = (body) => Promise.resolve(Response.json(body)),
  months: Row[] = spendingAndIncome,
) {
  window.history.pushState({}, '', '/dashboard')
  vi.stubGlobal('ResizeObserver', SizedResizeObserver)
  vi.stubGlobal('IntersectionObserver', NoIntersectionObserver)
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/transactions/history') return Promise.resolve(Response.json({ months }))
    if (url !== '/api/dashboard-charts') return Promise.resolve(Response.json([]))
    if (init?.method === 'PUT') return save(JSON.parse(init.body as string))
    return Array.isArray(charts) ? Promise.resolve(Response.json({ charts })) : charts
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const saves = (fetchMock: ReturnType<typeof stubChoice>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => JSON.parse(init!.body as string))

async function openCustomization() {
  fireEvent.click(await screen.findByRole('button', { name: 'Personalizar' }))
  return within(screen.getByRole('group', { name: 'Gráficos del panel' }))
}

it('shows only the charts chosen for the dashboard', async () => {
  stubChoice(['MonthlyBalance'])

  render(<App />)

  await screen.findByRole('region', { name: 'Balance mensual' })
  for (const name of ['Gasto y ganancia', 'Número de movimientos', 'Gasto por categoría']) {
    expect(screen.queryByRole('region', { name })).toBeNull()
  }
})

it('lists every chart in the customization alphabetically, the shown ones checked', async () => {
  stubChoice(defaultCharts)
  render(<App />)

  const charts = (await openCustomization()).getAllByRole('checkbox') as HTMLInputElement[]

  expect(charts.map((box) => box.labels?.[0].textContent)).toEqual([
    'Balance mensual',
    'Gasto por categoría',
    'Gasto y ganancia',
    'Movimientos por categoría',
    'Número de movimientos',
    'Reparto de ganancias',
    'Reparto de gastos',
    'Superávit o déficit por mes',
  ])
  expect(charts.filter((box) => box.checked).map((box) => box.labels?.[0].textContent)).toEqual([
    'Gasto y ganancia',
    'Número de movimientos',
  ])
})

it('saves the choice as soon as a chart is checked or unchecked', async () => {
  const fetchMock = stubChoice(defaultCharts)
  render(<App />)
  const customization = await openCustomization()

  fireEvent.click(customization.getByRole('checkbox', { name: 'Balance mensual' }))

  await screen.findByRole('region', { name: 'Balance mensual' })
  expect(saves(fetchMock)).toEqual([{ charts: ['HistoryAmounts', 'HistoryCounts', 'MonthlyBalance'] }])
  await vi.waitFor(() => expect(customization.getByRole('checkbox', { name: 'Gasto y ganancia' }).getAttribute('aria-disabled')).toBe('false'))

  fireEvent.click(customization.getByRole('checkbox', { name: 'Gasto y ganancia' }))

  await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'Gasto y ganancia' })).toBeNull())
  expect(saves(fetchMock).at(-1)).toEqual({ charts: ['HistoryCounts', 'MonthlyBalance'] })
})

it('allows no other change while a choice is being saved', async () => {
  let answer: (response: Response) => void = () => {}
  const fetchMock = stubChoice(defaultCharts, () => new Promise<Response>((resolve) => (answer = resolve)))
  render(<App />)
  const customization = await openCustomization()
  fireEvent.click(customization.getByRole('checkbox', { name: 'Balance mensual' }))

  await vi.waitFor(() => expect(customization.getByRole('checkbox', { name: 'Reparto de gastos' }).getAttribute('aria-disabled')).toBe('true'))
  fireEvent.click(customization.getByRole('checkbox', { name: 'Reparto de gastos' }))

  expect(saves(fetchMock)).toHaveLength(1)
  expect((customization.getByRole('checkbox', { name: 'Reparto de gastos' }) as HTMLInputElement).checked).toBe(false)
  act(() => answer(Response.json({ charts: ['HistoryAmounts', 'HistoryCounts', 'MonthlyBalance'] })))
  await vi.waitFor(() => expect(customization.getByRole('checkbox', { name: 'Reparto de gastos' }).getAttribute('aria-disabled')).toBe('false'))
})

it('restores the previous choice and shows an error when saving fails', async () => {
  stubChoice(defaultCharts, () => Promise.resolve(new Response(null, { status: 500 })))
  render(<App />)
  const customization = await openCustomization()

  fireEvent.click(customization.getByRole('checkbox', { name: 'Balance mensual' }))

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo guardar la elección de gráficos')
  expect((customization.getByRole('checkbox', { name: 'Balance mensual' }) as HTMLInputElement).checked).toBe(false)
  expect(screen.queryByRole('region', { name: 'Balance mensual' })).toBeNull()
})

it('says no chart is chosen when the choice is empty', async () => {
  stubChoice([])

  render(<App />)

  await screen.findByText('No hay ningún gráfico elegido para el panel')
  expect(screen.getByRole('button', { name: 'Personalizar' })).toBeTruthy()
})

it('shows an error when the choice of charts cannot be loaded', async () => {
  stubChoice(Promise.resolve(new Response(null, { status: 500 })))

  render(<App />)

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo cargar la elección de gráficos')
})

it('keeps the year, the filters and the customization in one toolbar', async () => {
  stubChoice(defaultCharts)
  render(<App />)

  const toolbar = within(await screen.findByRole('toolbar', { name: 'Controles de los gráficos' }))

  expect(toolbar.getByRole('combobox', { name: 'Año' })).toBeDefined()
  expect(toolbar.getByRole('button', { name: 'Filtros' })).toBeDefined()
  expect(toolbar.getByRole('button', { name: 'Personalizar' })).toBeDefined()
})

it('opens one panel at a time', async () => {
  stubChoice(defaultCharts)
  render(<App />)
  const filters = await screen.findByRole('button', { name: 'Filtros' })
  const customization = screen.getByRole('button', { name: 'Personalizar' })

  fireEvent.click(filters)
  fireEvent.click(customization)

  expect(filters.getAttribute('aria-expanded')).toBe('false')
  expect(customization.getAttribute('aria-expanded')).toBe('true')
  expect(screen.queryByRole('group', { name: 'Categorías' })).toBeNull()
  expect(screen.getByRole('group', { name: 'Gráficos del panel' })).toBeDefined()
})

it('removes a chart from the dashboard from the chart itself', async () => {
  const fetchMock = stubChoice(defaultCharts)
  render(<App />)

  fireEvent.click(await screen.findByRole('button', { name: 'Quitar del panel: Número de movimientos' }))

  await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'Número de movimientos' })).toBeNull())
  expect(saves(fetchMock)).toEqual([{ charts: ['HistoryAmounts'] }])
  expect(screen.getByRole('region', { name: 'Gasto y ganancia' })).toBeDefined()
})

// True when the first element comes before the second one on the page.
const isBefore = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)

const orderOf = (order: { getAllByRole: (role: string) => HTMLElement[] }) =>
  order.getAllByRole('listitem').map((item) => item.textContent)

async function openOrder() {
  fireEvent.click(await screen.findByRole('button', { name: 'Personalizar' }))
  return within(screen.getByRole('list', { name: 'Orden de los gráficos' }))
}

it('shows the charts of the dashboard in the order chosen', async () => {
  stubChoice(['MonthlyBalance', 'HistoryAmounts'])
  render(<App />)

  const amounts = await screen.findByRole('region', { name: 'Gasto y ganancia' })
  const balance = await screen.findByRole('region', { name: 'Balance mensual' })

  expect(isBefore(balance, amounts)).toBe(true)
})

it('lists the charts of the dashboard in the order chosen, to change it', async () => {
  stubChoice(['MonthlyBalance', 'HistoryAmounts'])
  render(<App />)

  expect(orderOf(await openOrder())).toEqual(['Balance mensual', 'Gasto y ganancia'])
})

it('shows the choice of charts before the order, so the order growing does not move the choice', async () => {
  stubChoice(defaultCharts)
  render(<App />)
  const order = (await openOrder()).getAllByRole('listitem')[0]

  expect(isBefore(screen.getByRole('group', { name: 'Gráficos del panel' }), order)).toBe(true)
})

it('moves a chart down and up from the order list, saving the order', async () => {
  const fetchMock = stubChoice(defaultCharts)
  render(<App />)
  const order = await openOrder()

  fireEvent.click(order.getByRole('button', { name: 'Bajar: Gasto y ganancia' }))

  await vi.waitFor(() => expect(orderOf(order)).toEqual(['Número de movimientos', 'Gasto y ganancia']))
  expect(saves(fetchMock)).toEqual([{ charts: ['HistoryCounts', 'HistoryAmounts'] }])
  const amounts = screen.getByRole('region', { name: 'Gasto y ganancia' })
  expect(isBefore(screen.getByRole('region', { name: 'Número de movimientos' }), amounts)).toBe(true)
  await vi.waitFor(() => expect(order.getByRole('button', { name: 'Subir: Gasto y ganancia' }).getAttribute('aria-disabled')).toBe('false'))

  fireEvent.click(order.getByRole('button', { name: 'Subir: Gasto y ganancia' }))

  await vi.waitFor(() => expect(orderOf(order)).toEqual(['Gasto y ganancia', 'Número de movimientos']))
  expect(saves(fetchMock).at(-1)).toEqual({ charts: ['HistoryAmounts', 'HistoryCounts'] })
})

it('cannot move the first chart up nor the last one down', async () => {
  stubChoice(defaultCharts)
  render(<App />)
  const order = await openOrder()

  expect(order.getByRole('button', { name: 'Subir: Gasto y ganancia' }).getAttribute('aria-disabled')).toBe('true')
  expect(order.getByRole('button', { name: 'Bajar: Número de movimientos' }).getAttribute('aria-disabled')).toBe('true')
})

it('moves a chart by dragging its row onto another one, saving the order', async () => {
  const fetchMock = stubChoice(['HistoryAmounts', 'HistoryCounts', 'MonthlyBalance'])
  render(<App />)
  const order = await openOrder()
  const [first, , last] = order.getAllByRole('listitem')

  fireEvent.dragStart(last)
  fireEvent.dragOver(first)
  fireEvent.drop(first)

  await vi.waitFor(() => expect(orderOf(order)).toEqual(['Balance mensual', 'Gasto y ganancia', 'Número de movimientos']))
  expect(saves(fetchMock)).toEqual([{ charts: ['MonthlyBalance', 'HistoryAmounts', 'HistoryCounts'] }])
})

it('saves nothing when a row is dropped onto itself', async () => {
  const fetchMock = stubChoice(defaultCharts)
  render(<App />)
  const [first] = (await openOrder()).getAllByRole('listitem')

  fireEvent.dragStart(first)
  fireEvent.drop(first)

  expect(saves(fetchMock)).toEqual([])
})

it('restores the previous order and shows an error when saving the order fails', async () => {
  stubChoice(defaultCharts, () => Promise.resolve(new Response(null, { status: 500 })))
  render(<App />)
  const order = await openOrder()

  fireEvent.click(order.getByRole('button', { name: 'Bajar: Gasto y ganancia' }))

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo guardar la elección de gráficos')
  expect(orderOf(order)).toEqual(['Gasto y ganancia', 'Número de movimientos'])
})

it('says the chosen charts have nothing to show when the filters leave them without data', async () => {
  stubChoice(['MonthlyBalance'])
  render(<App />)
  await screen.findByRole('region', { name: 'Balance mensual' })
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))

  fireEvent.click(within(screen.getByRole('group', { name: 'Categorías' })).getByRole('button', { name: 'Ninguna' }))

  await screen.findByText('Ninguno de los gráficos elegidos tiene datos con los filtros actuales')
  expect(screen.queryByRole('region', { name: 'Balance mensual' })).toBeNull()
})

it('lets the user choose charts before there are any movements', async () => {
  stubChoice(defaultCharts, undefined, [])
  render(<App />)

  await screen.findByText('Todavía no hay movimientos en el histórico')
  fireEvent.click(screen.getByRole('button', { name: 'Personalizar' }))

  expect(screen.getByRole('group', { name: 'Gráficos del panel' })).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Filtros' })).toBeNull()
})
