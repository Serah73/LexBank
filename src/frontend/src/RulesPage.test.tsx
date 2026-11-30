import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

function stubRules(rules: unknown[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(url === '/api/rules' ? Response.json(rules) : new Response(null, { status: 401 })),
    ),
  )
}

it('lands on the log-in page when opening the rules page without a session', async () => {
  window.history.pushState({}, '', '/rules')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(window.location.pathname).toBe('/login')
})

// One row for each category: its name and its rules, as they are read on screen.
const ruleGroups = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => [
      within(row).getByRole('rowheader').textContent,
      within(row)
        .getAllByRole('listitem')
        .map((rule) => rule.querySelector('[aria-hidden]')!.textContent),
    ])

it('shows the rules of each category together in its row, the one that wins first at the start', async () => {
  window.history.pushState({}, '', '/rules')
  stubRules([
    { pattern: 'finca', sign: 'Expense', category: 'Restaurants' },
    { pattern: 'mercadona', sign: 'Expense', category: 'Groceries' },
    { pattern: 'cena', sign: 'Expense', category: 'Restaurants' },
    { pattern: 'lidl', sign: 'Expense', category: 'Groceries' },
    { pattern: 'bar', sign: 'Expense', category: 'Restaurants' },
  ])

  render(<App />)

  await screen.findByRole('table')
  expect(ruleGroups()).toEqual([
    ['Restaurantes', ['− finca', '− cena', '− bar']],
    ['Supermercado', ['− mercadona', '− lidl']],
  ])
})

it('shows each rule short, with its sign and the sides where its word may go on', async () => {
  window.history.pushState({}, '', '/rules')
  stubRules([
    { pattern: 'bar', sign: 'Expense', category: 'Restaurants' },
    { pattern: 'restaurante*', sign: 'Income', category: 'Restaurants' },
    { pattern: '*binter', sign: 'Any', category: 'Restaurants' },
    { pattern: '*mercadona*', sign: 'Any', category: 'Restaurants' },
  ])

  render(<App />)

  await screen.findByRole('table')
  expect(ruleGroups()).toEqual([['Restaurantes', ['− bar', '+ restaurante…', '± …binter', '± …mercadona…']]])
})

it('keeps the whole sentence of each rule on hover and for screen readers', async () => {
  window.history.pushState({}, '', '/rules')
  stubRules([{ pattern: '*mercadona*', sign: 'Any', category: 'Groceries' }])

  render(<App />)

  const sentence = 'Movimiento cuya descripción contiene «mercadona»'
  expect((await screen.findByTitle(sentence)).textContent).toContain(sentence)
})

it('explains the signs and the dots in a legend', async () => {
  window.history.pushState({}, '', '/rules')
  stubRules([{ pattern: 'bar', sign: 'Expense', category: 'Restaurants' }])

  render(<App />)

  const legend = await screen.findByRole('list', { name: 'Leyenda' })
  expect(within(legend).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    '− gasto',
    '+ ingreso',
    '± cualquier movimiento',
    'bar palabra exacta',
    'bar… empieza por',
    '…bar termina en',
    '…bar… contiene',
  ])
})

it('shows the categories in alphabetical order of their names', async () => {
  window.history.pushState({}, '', '/rules')
  stubRules([
    { pattern: 'viaje', sign: 'Expense', category: 'Travel' },
    { pattern: 'finca', sign: 'Expense', category: 'Restaurants' },
    { pattern: 'ikea', sign: 'Expense', category: 'Home' },
    { pattern: 'bizum', sign: 'Expense', category: 'BizumOut' },
  ])

  render(<App />)

  await screen.findByRole('table')
  expect(ruleGroups().map(([name]) => name)).toEqual(['Bizum enviados', 'Hogar', 'Restaurantes', 'Viajes'])
})

it('goes between the transactions and the rules pages with the links of the layout', async () => {
  window.history.pushState({}, '', '/transactions')
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(Response.json(url === '/api/rules' ? [{ pattern: 'finca', sign: 'Expense', category: 'Restaurants' }] : [])),
    ),
  )
  render(<App />)

  fireEvent.click(await screen.findByRole('link', { name: 'Reglas' }))

  await screen.findByRole('table')
  expect(window.location.pathname).toBe('/rules')
  fireEvent.click(screen.getByRole('link', { name: 'Movimientos' }))
  expect(await screen.findByRole('button', { name: 'Importar' })).toBeTruthy()
  expect(window.location.pathname).toBe('/transactions')
})

it('marks the current section in the side navigation', async () => {
  window.history.pushState({}, '', '/rules')
  stubRules([])

  render(<App />)

  const current = await screen.findByRole('link', { name: 'Reglas' })
  expect(current.getAttribute('aria-current')).toBe('page')
  expect(screen.getByRole('link', { name: 'Movimientos' }).getAttribute('aria-current')).toBeNull()
})

it('lands on the log-in page after logging out from the rules page', async () => {
  window.history.pushState({}, '', '/rules')
  const fetchMock = vi.fn((url: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : Response.json(url === '/api/rules' ? [{ pattern: 'finca', sign: 'Expense', category: 'Restaurants' }] : []),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('table')

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(window.location.pathname).toBe('/login')
  const [url] = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')!
  expect(url).toBe('/api/session')
})

it.each([
  ['the server answers an error', () => Promise.resolve(new Response(null, { status: 500 }))],
  ['the server is unreachable', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['the response is not a list', () => Promise.resolve(Response.json('unexpected'))],
  ['the response is empty', () => Promise.resolve(Response.json(null))],
])('shows an error and no rules when %s', async (_case, answer) => {
  window.history.pushState({}, '', '/rules')
  vi.stubGlobal('fetch', vi.fn(answer))

  render(<App />)

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudieron cargar las reglas')
  expect(screen.queryByRole('table')).toBeNull()
})
