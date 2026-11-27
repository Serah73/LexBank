import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
