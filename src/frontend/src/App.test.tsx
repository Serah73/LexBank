import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { trackedFailure, trackedResponse } from './trackedAnswers'

// The address the app falls back to is the dashboard: these tests are about the transactions page.
beforeEach(() => {
  window.history.pushState({}, '', '/transactions')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  window.history.pushState({}, '', '/')
})

// Imports one file and closes the window, which hides the page while it is open.
async function uploadFile() {
  await closeImportWindow(await importFiles('movimientos.xlsx'))
}

// Text of each cell; a cell with a selector shows the label of the selected option.
function cellTexts() {
  return screen
    .getAllByRole('cell')
    .map((c) => c.querySelector('select')?.selectedOptions[0].textContent ?? c.textContent)
}

// Answers each request of the page load with its own response: a body can only be read once.
function stubStored(transactions: unknown[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 0, total: 0 } : transactions)),
    ),
  )
}

// Opens the sign-up page and answers its request.
function stubSignUp(signUp: () => Promise<Response>) {
  window.history.pushState({}, '', '/signup')
  const fetchMock = vi.fn((url: string, _init?: RequestInit) =>
    url === '/api/users' ? signUp() : Promise.resolve(new Response(null, { status: 401 })),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function signUpForm() {
  return within(screen.getByRole('form', { name: 'Crear cuenta' }))
}

async function submitSignUp(email: string, password: string) {
  await screen.findByRole('form', { name: 'Crear cuenta' })
  fireEvent.change(signUpForm().getByLabelText('Correo electrónico'), { target: { value: email } })
  fireEvent.change(signUpForm().getByLabelText('Contraseña'), { target: { value: password } })
  fireEvent.click(signUpForm().getByRole('button', { name: 'Crear cuenta' }))
}

it('shows the log-in form when there is no session', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(screen.queryByRole('button', { name: 'Importar' })).toBeNull()
  expect(window.location.pathname).toBe('/login')
})

it('lands on the log-in page when opening a page without a session', async () => {
  window.history.pushState({}, '', '/transactions')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(window.location.pathname).toBe('/login')
})

it('shows only the log-in form with a link to create an account', async () => {
  window.history.pushState({}, '', '/login')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(screen.queryByRole('form', { name: 'Crear cuenta' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Crear cuenta' }).getAttribute('href')).toBe('/signup')
})

it('prefills the log-in form with the development account in development', async () => {
  vi.stubEnv('MODE', 'development')
  window.history.pushState({}, '', '/login')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  const form = within(await screen.findByRole('form', { name: 'Iniciar sesión' }))
  expect((form.getByLabelText('Correo electrónico') as HTMLInputElement).value).toBe('a@a.com')
  expect((form.getByLabelText('Contraseña') as HTMLInputElement).value).toBe('12345678')
})

it('leaves the log-in form empty outside development', async () => {
  vi.stubEnv('MODE', 'production')
  window.history.pushState({}, '', '/login')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))

  render(<App />)

  const form = within(await screen.findByRole('form', { name: 'Iniciar sesión' }))
  expect((form.getByLabelText('Correo electrónico') as HTMLInputElement).value).toBe('')
  expect((form.getByLabelText('Contraseña') as HTMLInputElement).value).toBe('')
})

it('opens the sign-up page from the log-in page', async () => {
  window.history.pushState({}, '', '/login')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))
  render(<App />)

  fireEvent.click(await screen.findByRole('link', { name: 'Crear cuenta' }))

  await screen.findByRole('form', { name: 'Crear cuenta' })
  expect(screen.queryByRole('form', { name: 'Iniciar sesión' })).toBeNull()
  expect(window.location.pathname).toBe('/signup')
})

it('goes back to the log-in page from the sign-up page', async () => {
  window.history.pushState({}, '', '/signup')
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))))
  render(<App />)

  fireEvent.click(await screen.findByRole('link', { name: 'Iniciar sesión' }))

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(screen.queryByRole('form', { name: 'Crear cuenta' })).toBeNull()
  expect(window.location.pathname).toBe('/login')
})

it('shows the importer and the stored transactions when there is a session', async () => {
  stubStored([{ date: '2025-01-10', description: 'COMPRA', amount: -23.45, balance: 1000 }])

  render(<App />)

  await screen.findByRole('table')
  expect(screen.getByRole('button', { name: 'Importar' })).toBeTruthy()
  expect(screen.queryByRole('form', { name: 'Iniciar sesión' })).toBeNull()
  expect(screen.queryByRole('form', { name: 'Crear cuenta' })).toBeNull()
})

it('shows the dashboard after logging in', async () => {
  let loggedIn = false
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/session' && init?.method === 'POST') {
      loggedIn = true
      return Promise.resolve(new Response(null, { status: 200 }))
    }
    if (!loggedIn) return Promise.resolve(new Response(null, { status: 401 }))
    return Promise.resolve(Response.json(url === '/api/transactions/history' ? { months: [] } : []))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  const form = within(await screen.findByRole('form', { name: 'Iniciar sesión' }))

  fireEvent.change(form.getByLabelText('Correo electrónico'), { target: { value: 'ana@example.com' } })
  fireEvent.change(form.getByLabelText('Contraseña'), { target: { value: 'a-long-password' } })
  fireEvent.click(form.getByRole('button', { name: 'Iniciar sesión' }))

  await screen.findByRole('heading', { name: 'Panel de control' })
  expect(screen.queryByRole('form', { name: 'Iniciar sesión' })).toBeNull()
  expect(window.location.pathname).toBe('/dashboard')
  const [, init] = fetchMock.mock.calls.find(([url]) => url === '/api/session')!
  expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
  expect(JSON.parse(init?.body as string)).toEqual({ email: 'ana@example.com', password: 'a-long-password' })
})

function stubLogIn(logIn: () => Promise<Response>) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) =>
    url === '/api/session' && init?.method === 'POST' ? logIn() : Promise.resolve(new Response(null, { status: 401 })),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function submitLogIn(email: string, password: string) {
  const form = within(await screen.findByRole('form', { name: 'Iniciar sesión' }))
  fireEvent.change(form.getByLabelText('Correo electrónico'), { target: { value: email } })
  fireEvent.change(form.getByLabelText('Contraseña'), { target: { value: password } })
  fireEvent.click(form.getByRole('button', { name: 'Iniciar sesión' }))
}

it('shows an error when the credentials are not valid', async () => {
  stubLogIn(() => Promise.resolve(Response.json({ error: 'InvalidCredentials' }, { status: 401 })))
  render(<App />)

  await submitLogIn('ana@example.com', 'not-the-password')

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('El correo electrónico o la contraseña no son válidos')
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.getByRole('form', { name: 'Iniciar sesión' })).not.toBeNull()
})

it('shows a generic error when logging in fails because the server is unreachable', async () => {
  stubLogIn(() => Promise.reject(new TypeError('Failed to fetch')))
  render(<App />)

  await submitLogIn('ana@example.com', 'a-long-password')

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('No se pudo iniciar sesión')
})

it('shows a generic error when the log-in response has an unknown error code or is not JSON', async () => {
  const responses = [Response.json({ error: 'SomethingElse' }, { status: 500 }), new Response('<html lang="en">Error</html>', { status: 500 })]
  stubLogIn(() => Promise.resolve(responses.shift()!))
  render(<App />)

  await submitLogIn('ana@example.com', 'a-long-password')
  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo iniciar sesión')
  cleanup()
  render(<App />)
  await submitLogIn('ana@example.com', 'a-long-password')

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo iniciar sesión')
})

it('shows the log-in form after logging out', async () => {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
    init?.method === 'DELETE'
      ? Promise.resolve(new Response(null, { status: 204 }))
      : Promise.resolve(Response.json([{ date: '2025-01-10', description: 'COMPRA', amount: -23.45, balance: 1000 }])),
  )
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('table')

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Importar' })).toBeNull()
  expect(window.location.pathname).toBe('/login')
  const [url] = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')!
  expect(url).toBe('/api/session')
})

it('shows a confirmation when the sign-up succeeds', async () => {
  stubSignUp(() => Promise.resolve(new Response(null, { status: 201 })))
  render(<App />)

  await submitSignUp('ana@example.com', 'a-long-password')

  const confirmation = await screen.findByRole('status')
  expect(confirmation.textContent).toBe('Cuenta creada correctamente')
})

it('sends the typed email and password when the sign-up form is submitted', async () => {
  const fetchMock = stubSignUp(() => Promise.resolve(new Response(null, { status: 201 })))
  render(<App />)

  await submitSignUp('ana@example.com', 'a-long-password')

  await screen.findByRole('status')
  const [, init] = fetchMock.mock.calls.find(([url]) => url === '/api/users')!
  expect(init?.method).toBe('POST')
  expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
  expect(JSON.parse(init?.body as string)).toEqual({ email: 'ana@example.com', password: 'a-long-password' })
})

it('shows that the email is already in use when the API reports it', async () => {
  stubSignUp(() => Promise.resolve(Response.json({ error: 'EmailAlreadyRegistered' }, { status: 409 })))
  render(<App />)

  await submitSignUp('ana@example.com', 'a-long-password')

  const message = await screen.findByText('Ese correo electrónico ya está en uso')
  const emailField = signUpForm().getByLabelText('Correo electrónico')
  expect(emailField.getAttribute('aria-invalid')).toBe('true')
  expect(emailField.getAttribute('aria-describedby')).toBe(message.id)
  expect(screen.queryByRole('status')).toBeNull()
})

it('shows that the email is invalid when the API reports it', async () => {
  stubSignUp(() => Promise.resolve(Response.json({ error: 'InvalidEmail' }, { status: 400 })))
  render(<App />)

  await submitSignUp('ana.example.com', 'a-long-password')

  const message = await screen.findByText('El correo electrónico no es válido')
  const emailField = signUpForm().getByLabelText('Correo electrónico')
  expect(emailField.getAttribute('aria-invalid')).toBe('true')
  expect(emailField.getAttribute('aria-describedby')).toBe(message.id)
  expect(screen.queryByRole('status')).toBeNull()
})

it('shows that the password is too short when the API reports it', async () => {
  stubSignUp(() => Promise.resolve(Response.json({ error: 'InvalidPassword' }, { status: 400 })))
  render(<App />)

  await submitSignUp('ana@example.com', '1234567')

  const message = await screen.findByText('La contraseña debe tener entre 8 y 128 caracteres')
  const passwordField = signUpForm().getByLabelText('Contraseña')
  expect(passwordField.getAttribute('aria-invalid')).toBe('true')
  expect(passwordField.getAttribute('aria-describedby')).toBe(message.id)
  expect(signUpForm().getByLabelText('Correo electrónico').getAttribute('aria-invalid')).not.toBe('true')
  expect(screen.queryByRole('status')).toBeNull()
})

it('shows a generic error when the sign-up fails with an unknown code', async () => {
  stubSignUp(() => Promise.resolve(Response.json({ error: 'SomethingElse' }, { status: 500 })))
  render(<App />)

  await submitSignUp('ana@example.com', 'a-long-password')

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('No se pudo crear la cuenta')
  expect(signUpForm().getByLabelText('Correo electrónico').getAttribute('aria-invalid')).not.toBe('true')
  expect(signUpForm().getByLabelText('Contraseña').getAttribute('aria-invalid')).not.toBe('true')
  expect(screen.queryByRole('status')).toBeNull()
})

it('shows a generic error when the sign-up request fails because the server is unreachable', async () => {
  stubSignUp(() => Promise.reject(new TypeError('Failed to fetch')))
  render(<App />)

  await submitSignUp('ana@example.com', 'a-long-password')

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('No se pudo crear la cuenta')
  expect(screen.queryByRole('status')).toBeNull()
})

it('shows a generic error when the sign-up response is not JSON', async () => {
  stubSignUp(() => Promise.resolve(new Response('<html lang="en">Internal Server Error</html>', { status: 500 })))
  render(<App />)

  await submitSignUp('ana@example.com', 'a-long-password')

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('No se pudo crear la cuenta')
})

it('clears the previous error when the sign-up form is submitted again and succeeds', async () => {
  const responses = [Response.json({ error: 'EmailAlreadyRegistered' }, { status: 409 }), new Response(null, { status: 201 })]
  stubSignUp(() => Promise.resolve(responses.shift()!))
  render(<App />)
  await submitSignUp('ana@example.com', 'a-long-password')
  await screen.findByText('Ese correo electrónico ya está en uso')

  await submitSignUp('luis@example.com', 'a-long-password')

  await screen.findByRole('status')
  expect(screen.queryByText('Ese correo electrónico ya está en uso')).toBeNull()
  expect(signUpForm().getByLabelText('Correo electrónico').getAttribute('aria-invalid')).not.toBe('true')
})

it('clears the previous confirmation when the sign-up form is submitted again and fails', async () => {
  const responses = [new Response(null, { status: 201 }), Response.json({ error: 'EmailAlreadyRegistered' }, { status: 409 })]
  stubSignUp(() => Promise.resolve(responses.shift()!))
  render(<App />)
  await submitSignUp('ana@example.com', 'a-long-password')
  await screen.findByRole('status')

  await submitSignUp('ana@example.com', 'a-long-password')

  await screen.findByText('Ese correo electrónico ya está en uso')
  expect(screen.queryByRole('status')).toBeNull()
})

it('sends only one request while a sign-up is in progress and enables the button again afterwards', async () => {
  let finish!: (response: Response) => void
  const fetchMock = stubSignUp(() => new Promise<Response>((resolve) => (finish = resolve)))
  render(<App />)
  const button = (await screen.findByRole('button', { name: 'Crear cuenta' })) as HTMLButtonElement

  await submitSignUp('ana@example.com', 'a-long-password')
  await submitSignUp('ana@example.com', 'a-long-password')

  expect(button.disabled).toBe(true)
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/users')).toHaveLength(1)

  finish(new Response(null, { status: 201 }))

  await screen.findByRole('status')
  expect(button.disabled).toBe(false)
})

it('clears the file input after reading so the same file can be picked again', async () => {
  stubImport()
  render(<App />)
  await openImportWindow()
  const input = screen.getByLabelText('Ficheros de extracto') as HTMLInputElement
  Object.defineProperty(input, 'value', { writable: true, value: 'movimientos.xlsx' })

  chooseFiles('movimientos.xlsx')

  await waitFor(() => expect(input.value).toBe(''))
})

it('shows the transactions table without the balance', async () => {
  stubStored([
    { date: '2025-01-10', description: 'COMPRA', amount: -23.45, balance: 1000 },
  ])
  render(<App />)

  await screen.findByRole('table')
  const headers = screen.getAllByRole('columnheader').map((h) => h.textContent)
  expect(headers).toEqual(['Fecha', 'Descripción', 'Importe', 'Banco', 'Categoría', 'Regla'])
})

it('shows the bank name of each transaction in the table', async () => {
  stubStored([
    { date: '2025-01-10', description: 'COMPRA', amount: -23.45, balance: 1000, bank: 'Ruralvia' },
    { date: '2025-01-09', description: 'CAFE', amount: -2, balance: 998, bank: 'Revolut' },
  ])
  render(<App />)

  await screen.findByRole('table')
  expect(screen.getByRole('columnheader', { name: 'Banco' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: 'Ruralvía' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: 'Revolut' })).toBeTruthy()
})

it('shows the Spanish name of the category of each transaction in the table', async () => {
  stubStored([
    { date: '2025-01-10', description: 'COMPRA', amount: -23.45, balance: 1000, bank: 'Ruralvia', category: 'Groceries' },
    { date: '2025-01-09', description: 'A EUR Cuenta Remunerada', amount: -910, balance: 90, bank: 'Revolut', category: 'Savings' },
  ])
  render(<App />)

  await screen.findByRole('table')
  expect(screen.getByRole('columnheader', { name: 'Categoría' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: 'Supermercado' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: 'Ahorro' })).toBeTruthy()
})

it.each([
  ['a whole word', 'bar', 'Expense', 'Gasto con la palabra «bar»'],
  ['the start of a word', 'hotel*', 'Expense', 'Gasto con una palabra que empieza por «hotel»'],
  ['the end of a word', '*canarias', 'Expense', 'Gasto con una palabra que termina en «canarias»'],
  ['a text inside the description', '*mercadona*', 'Expense', 'Gasto cuya descripción contiene «mercadona»'],
  ['an income', 'bizum', 'Income', 'Ingreso con la palabra «bizum»'],
  ['any amount', 'traspaso', 'Any', 'Movimiento con la palabra «traspaso»'],
])('shows a Spanish description of the rule of each transaction (%s)', async (_case, pattern, sign, description) => {
  stubStored([
    {
      date: '2025-01-10',
      description: 'COMPRA',
      amount: -23.45,
      balance: 1000,
      bank: 'Ruralvia',
      category: 'Groceries',
      rule: { pattern, category: 'Groceries', sign, priority: 6 },
    },
  ])
  render(<App />)

  await screen.findByRole('table')
  expect(screen.getByRole('columnheader', { name: 'Regla' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: description })).toBeTruthy()
})

it('shows "Sin categoría" for a transaction without category', async () => {
  stubStored([
    { date: '2025-01-10', description: 'TJ-FAUCA', amount: -4.8, balance: 100, bank: 'Ruralvia', category: 'Uncategorized', rule: null },
  ])
  render(<App />)

  await screen.findByRole('table')
  expect(screen.getByRole('cell', { name: 'Sin categoría' })).toBeTruthy()
})

it('leaves the rule cell empty for a transaction without rule', async () => {
  stubStored([
    { date: '2025-01-10', description: 'TJ-FAUCA', amount: -4.8, balance: 100, bank: 'Ruralvia', category: 'Uncategorized', rule: null },
  ])
  render(<App />)

  await screen.findByRole('table')
  const cells = cellTexts()
  expect(cells.slice(-2)).toEqual(['Sin categoría', ''])
})

it('shows the stored transactions when the page loads', async () => {
  stubStored([
    { date: '2025-01-10', description: 'COMPRA', amount: -23.45, balance: 1000, bank: 'Ruralvia', category: 'Uncategorized', rule: null },
  ])

  render(<App />)

  await screen.findByRole('table')
  const cells = cellTexts()
  expect(cells).toEqual(['10/01/2025', 'COMPRA', '-23,45\u00a0€', 'Ruralvía', 'Sin categoría', ''])
})

it('shows dates and amounts of the transactions in Spanish format', async () => {
  stubStored([
    { date: '2025-03-04', description: 'ALQUILER', amount: -1234567.5, balance: 12.3, bank: 'Ruralvia', category: 'Home', rule: null },
  ])

  render(<App />)

  await screen.findByRole('table')
  // Intl separates the amount and the euro sign with a non-breaking space.
  expect(cellTexts().slice(0, 3)).toEqual(['04/03/2025', 'ALQUILER', '-1.234.567,50\u00a0€'])
})

it('shows income with a plus sign so it does not rely on color', async () => {
  stubStored([
    { date: '2025-03-05', description: 'NOMINA', amount: 1500, balance: 2500, bank: 'Ruralvia', category: 'Salary', rule: null },
  ])

  render(<App />)

  await screen.findByRole('table')
  expect(cellTexts()[2]).toBe('+1500,00\u00a0€')
})

// The list of the page load stays pending; the one read after importing answers with `reloaded`.
function stubALateInitialLoad(reloaded: unknown[], upload: () => Response = () => uploadAnswer()) {
  let resolveStored!: (response: Response) => void
  const pending = new Promise<Response>((resolve) => (resolveStored = resolve))
  let lists = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/statements') return Promise.resolve(upload())
      if (url === '/api/transactions/accuracy') return Promise.resolve(Response.json({ hits: 0, total: 0 }))
      return ++lists === 1 ? pending : Promise.resolve(Response.json(reloaded))
    }),
  )
  return resolveStored
}

it('does not replace the list read after an import with a late response to the initial load', async () => {
  const resolveStored = stubALateInitialLoad([storedTransaction({ description: 'IMPORTADA' })])
  render(<App />)
  await uploadFile()
  await screen.findByText('IMPORTADA')

  const stored = trackedResponse([storedTransaction({ description: 'ANTERIOR' })])
  resolveStored(stored.response)
  await stored.processed()

  expect(screen.getByText('IMPORTADA')).toBeTruthy()
  expect(screen.queryByText('ANTERIOR')).toBeNull()
})

it('does not show stored transactions from a late initial load after a rejected upload', async () => {
  // The stored list is empty after the rejected upload; the late answer is the only one with a transaction.
  const resolveStored = stubALateInitialLoad([], () => Response.json({ error: 'UnsupportedStatement' }, { status: 400 }))
  render(<App />)
  await uploadFile()
  await screen.findByText('0 movimientos')

  const stored = trackedResponse([storedTransaction()])
  resolveStored(stored.response)
  await stored.processed()

  expect(screen.queryByRole('table')).toBeNull()
})

it('keeps the page usable when the stored transactions cannot be loaded', async () => {
  const stored = trackedFailure()
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url === '/api/transactions/accuracy' ? Promise.resolve(Response.json({ hits: 0, total: 0 })) : stored.failure,
    ),
  )

  render(<App />)
  await stored.processed()

  expect(screen.getByRole('button', { name: 'Importar' })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('does not show the table when there are no stored transactions', async () => {
  const stored = trackedResponse([])
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(url === '/api/transactions/accuracy' ? Response.json({ hits: 0, total: 0 }) : stored.response),
    ),
  )

  render(<App />)
  await stored.processed()

  expect(screen.queryByRole('table')).toBeNull()
})

it('lists every category in the selector of each transaction, "Sin categoría" first and the rest alphabetically', async () => {
  stubStored([
    { id: 1, date: '2025-01-10', description: 'COMPRA', amount: -23.45, balance: 1000, bank: 'Ruralvia', category: 'Groceries', rule: null, corrected: false },
  ])

  render(<App />)

  const selector = await screen.findByRole('combobox', { name: 'Categoría de COMPRA' })
  expect((selector as HTMLSelectElement).value).toBe('Groceries')
  expect(within(selector).getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Sin categoría',
    'Ahorro',
    'Bizum enviados',
    'Bizum recibidos',
    'Calzado',
    'Efectivo',
    'Hogar',
    'Intereses',
    'Joyería',
    'Mascotas',
    'Movimientos internos',
    'Nómina',
    'Restaurantes',
    'Ropa',
    'Salida del ahorro',
    'Salud',
    'Supermercado',
    'Transferencias enviadas',
    'Transferencias recibidas',
    'Transporte y vehículo',
    'Viajes',
  ])
})

const groceriesRule = { pattern: '*mercadona*', category: 'Groceries', sign: 'Expense', priority: 6 }

function storedTransaction(overrides: object = {}) {
  return {
    id: 7,
    date: '2025-01-10',
    description: 'COMPRA',
    amount: -23.45,
    balance: 1000,
    bank: 'Ruralvia',
    category: 'Groceries',
    rule: groceriesRule,
    corrected: false,
    ...overrides,
  }
}

function stubCorrection(correction: () => Promise<Response>, stored: unknown[] = [storedTransaction()]) {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
    init?.method === 'PUT' ? correction() : Promise.resolve(Response.json(stored)),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

it('saves the chosen category and marks the row as corrected', async () => {
  const fetchMock = stubCorrection(() =>
    Promise.resolve(Response.json({ transaction: storedTransaction({ category: 'Restaurants', corrected: true }) })),
  )
  render(<App />)
  const selector = await screen.findByRole('combobox', { name: 'Categoría de COMPRA' })

  fireEvent.change(selector, { target: { value: 'Restaurants' } })

  await waitForSaved()
  expect((screen.getByRole('combobox', { name: 'Categoría de COMPRA' }) as HTMLSelectElement).value).toBe('Restaurants')
  const [url, init] = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
  expect(url).toBe('/api/transactions/7/category')
  expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
  expect(JSON.parse(init?.body as string)).toEqual({ category: 'Restaurants' })
})

it('shows the rule that applies also for a corrected transaction', async () => {
  stubCorrection(() => Promise.reject(new Error('no correction expected')), [
    storedTransaction({ category: 'Restaurants', corrected: true }),
    storedTransaction({ id: 8, description: 'OTRA', amount: -5 }),
  ])

  render(<App />)

  await screen.findByRole('table')
  const ruleCells = screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').at(-1)!.textContent)
  expect(ruleCells).toEqual(['Gasto cuya descripción contiene «mercadona»', 'Gasto cuya descripción contiene «mercadona»'])
})

it('restores the previous category and shows a message when saving fails', async () => {
  stubCorrection(() => Promise.resolve(new Response(null, { status: 500 })))
  render(<App />)
  const selector = await screen.findByRole('combobox', { name: 'Categoría de COMPRA' })

  fireEvent.change(selector, { target: { value: 'Restaurants' } })

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo guardar la categoría')
  expect((screen.getByRole('combobox', { name: 'Categoría de COMPRA' }) as HTMLSelectElement).value).toBe('Groceries')
})

it('restores the previous category and shows a message when the server is unreachable while saving', async () => {
  stubCorrection(() => Promise.reject(new TypeError('Failed to fetch')))
  render(<App />)
  const selector = await screen.findByRole('combobox', { name: 'Categoría de COMPRA' })

  fireEvent.change(selector, { target: { value: 'Restaurants' } })

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo guardar la categoría')
  expect((screen.getByRole('combobox', { name: 'Categoría de COMPRA' }) as HTMLSelectElement).value).toBe('Groceries')
})

async function failACorrection(container: HTMLElement, others: (url: string, init?: RequestInit) => Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) =>
      init?.method === 'PUT'
        ? Promise.resolve(new Response(null, { status: 500 }))
        : init?.method
          ? others(url, init)
          : Promise.resolve(Response.json([storedTransaction()])),
    ),
  )
  render(<App />, { container })
  fireEvent.change(await screen.findByRole('combobox', { name: 'Categoría de COMPRA' }), { target: { value: 'Restaurants' } })
  await screen.findByRole('alert')
}

it('hides the saving error after a successful upload', async () => {
  const container = document.body.appendChild(document.createElement('div'))
  await failACorrection(container, () =>
    Promise.resolve(uploadAnswer()),
  )

  await uploadFile()

  expect(screen.queryByRole('alert')).toBeNull()
})

it('hides the saving error after logging out', async () => {
  const container = document.body.appendChild(document.createElement('div'))
  await failACorrection(container, () => Promise.resolve(new Response(null, { status: 204 })))

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(screen.queryByRole('alert')).toBeNull()
})

function stubRules(createRule: () => Promise<Response>, stored: unknown[] = [storedTransaction({ description: 'TJ-MERCADONA FINCA' })]) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      const category = JSON.parse(init.body as string).category
      return Promise.resolve(Response.json({ transaction: { ...(stored[0] as object), category, corrected: true } }))
    }
    if (url === '/api/rules' && init?.method === 'POST') return createRule()
    return Promise.resolve(Response.json(stored))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function correctTo(category: string, description = 'TJ-MERCADONA FINCA') {
  fireEvent.change(await screen.findByRole('combobox', { name: `Categoría de ${description}` }), { target: { value: category } })
}

function ruleForm() {
  return screen.findByRole('form', { name: 'Crear regla' })
}

it('offers to create a rule after a correction, with the description as pattern', async () => {
  stubRules(() => Promise.reject(new Error('no rule expected')))
  render(<App />)

  await correctTo('Restaurants')

  const form = within(await ruleForm())
  expect((form.getByRole('textbox', { name: 'Patrón' }) as HTMLInputElement).value).toBe('TJ-MERCADONA FINCA')
  expect(form.getByText(/Restaurantes/)).toBeTruthy()
  expect(form.getByText(/Gasto/)).toBeTruthy()
})

it('does not offer a rule when the new category is "Sin categoría"', async () => {
  stubRules(() => Promise.reject(new Error('no rule expected')))
  render(<App />)

  await correctTo('Uncategorized')

  await waitForSaved()
  expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull()
})

it.each([
  ['an expense', -23.45, 'Expense'],
  ['an income', 1500, 'Income'],
  ['a movement of zero', 0, 'Any'],
])('creates the rule with the edited pattern, the chosen category and the sign of the amount (%s)', async (_case, amount, sign) => {
  const fetchMock = stubRules(() => Promise.resolve(Response.json({}, { status: 201 })), [
    storedTransaction({ description: 'TJ-MERCADONA FINCA', amount }),
  ])
  render(<App />)
  await correctTo('Restaurants')
  const form = within(await ruleForm())

  fireEvent.change(form.getByRole('textbox', { name: 'Patrón' }), { target: { value: '*mercadona*' } })
  fireEvent.click(form.getByRole('button', { name: 'Crear regla' }))

  await waitFor(() => expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull())
  const [, init] = fetchMock.mock.calls.find(([url, init]) => url === '/api/rules' && init?.method === 'POST')!
  expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
  expect(JSON.parse(init?.body as string)).toEqual({ pattern: '*mercadona*', category: 'Restaurants', sign })
})

it('closes the offer without creating anything when declined', async () => {
  const fetchMock = stubRules(() => Promise.reject(new Error('no rule expected')))
  render(<App />)
  await correctTo('Restaurants')

  fireEvent.click(within(await ruleForm()).getByRole('button', { name: 'Ahora no' }))

  expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull()
  expect(fetchMock.mock.calls.some(([url, init]) => url === '/api/rules' && init?.method === 'POST')).toBe(false)
})

it('applies the rules after creating a rule, says how many transactions changed and marks them as updated', async () => {
  let applied = false
  const corrected = storedTransaction({ id: 7, description: 'TJ-MERCADONA FINCA', category: 'Restaurants', corrected: true })
  const other = (category: string) => storedTransaction({ id: 8, description: 'TJ-MERCADONA CENTRO', category })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/rules' && init?.method === 'POST') return Promise.resolve(Response.json({}, { status: 201 }))
      if (url === '/api/transactions/apply-rules' && init?.method === 'POST') {
        applied = true
        return Promise.resolve(Response.json({ changed: 1, changedIds: [8], accuracy: { hits: 2, total: 2 } }))
      }
      if (init?.method === 'PUT') return Promise.resolve(Response.json({ transaction: corrected }))
      return Promise.resolve(Response.json([applied ? corrected : { ...corrected, category: 'Groceries', corrected: false }, other(applied ? 'Restaurants' : 'Groceries')]))
    }),
  )
  render(<App />)
  await correctTo('Restaurants')
  fireEvent.click(within(await ruleForm()).getByRole('button', { name: 'Crear regla' }))

  expect((await screen.findByRole('status')).textContent).toBe('Reglas aplicadas: 1 movimiento cambió de categoría')
  expect((await screen.findAllByText('Actualizada')).length).toBe(1)
  expect(
    (screen.getByRole('combobox', { name: 'Categoría de TJ-MERCADONA CENTRO' }) as HTMLSelectElement).value,
  ).toBe('Restaurants')
  expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull()
})

async function submitRule(createRule: () => Promise<Response>) {
  stubRules(createRule)
  render(<App />)
  await correctTo('Restaurants')
  const form = within(await ruleForm())
  fireEvent.click(form.getByRole('button', { name: 'Crear regla' }))
  return form
}

it.each([
  ['InvalidRulePattern', 400, 'El patrón no es válido: necesita una letra o un número, como mucho 100 caracteres y un «*» en cada extremo'],
  ['RuleAlreadyExists', 409, 'Ya existe una regla con ese patrón y ese signo'],
])('shows the %s error under the pattern field and keeps the offer open', async (error, status, message) => {
  const form = await submitRule(() => Promise.resolve(Response.json({ error }, { status })))

  await waitFor(() => expect(form.getByRole('textbox', { name: 'Patrón' }).getAttribute('aria-invalid')).toBe('true'))
  const field = form.getByRole('textbox', { name: 'Patrón' })
  expect(document.getElementById(field.getAttribute('aria-describedby')!)!.textContent).toBe(message)
  expect(screen.getByRole('form', { name: 'Crear regla' })).toBeTruthy()
})

it.each([
  ['the server answers an unknown error', () => Promise.resolve(Response.json({ error: 'Other' }, { status: 500 }))],
  ['the response is not JSON', () => Promise.resolve(new Response('<html></html>', { status: 500 }))],
  ['the server is unreachable', () => Promise.reject(new TypeError('Failed to fetch'))],
])('shows a generic message and keeps the offer open when %s', async (_case, createRule) => {
  await submitRule(createRule)

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo crear la regla')
  expect(screen.getByRole('form', { name: 'Crear regla' })).toBeTruthy()
})

it('closes the rule offer when logging out', async () => {
  stubRules(() => Promise.reject(new Error('no rule expected')))
  render(<App />)
  await correctTo('Restaurants')
  await ruleForm()

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull()
})

it('closes the previous rule offer when another correction fails', async () => {
  const stored = [
    storedTransaction({ id: 1, description: 'PRIMERA' }),
    storedTransaction({ id: 2, description: 'SEGUNDA' }),
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) =>
      init?.method !== 'PUT'
        ? Promise.resolve(Response.json(stored))
        : url === '/api/transactions/1/category'
          ? Promise.resolve(Response.json({ transaction: { ...stored[0], category: 'Restaurants', corrected: true } }))
          : Promise.resolve(new Response(null, { status: 500 })),
    ),
  )
  render(<App />)
  await correctTo('Restaurants', 'PRIMERA')
  await ruleForm()

  await correctTo('Restaurants', 'SEGUNDA')

  await screen.findByRole('alert')
  expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull()
})

it('closes the rule offer when a statement is uploaded', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT')
        return Promise.resolve(Response.json({ transaction: storedTransaction({ category: 'Restaurants', corrected: true }) }))
      if (init?.method === 'POST') return Promise.resolve(Response.json({ transactions: [storedTransaction()], failedRows: [] }))
      return Promise.resolve(Response.json([storedTransaction()]))
    }),
  )
  render(<App />)
  await correctTo('Restaurants', 'COMPRA')
  await ruleForm()

  await uploadFile()

  await waitFor(() => expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull())
})

const existingRule = { id: 7, pattern: 'TJ-MERCADONA FINCA', category: 'Groceries', sign: 'Expense', priority: 2006 }

function stubReplacement(
  existing: unknown,
  replaceRule: () => Promise<Response> = () => Promise.resolve(Response.json({ ...existingRule, category: 'Restaurants' })),
) {
  const stored = [storedTransaction({ description: 'TJ-MERCADONA FINCA' })]
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/rules/7/category' && init?.method === 'PUT') return replaceRule()
    if (init?.method === 'PUT') return Promise.resolve(Response.json({ transaction: { ...stored[0], category: 'Restaurants', corrected: true } }))
    if (url === '/api/rules' && init?.method === 'POST')
      return Promise.resolve(Response.json({ error: 'RuleAlreadyExists', rule: existing }, { status: 409 }))
    return Promise.resolve(Response.json(stored))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function submitRuleThatAlreadyExists(existing: unknown, replaceRule?: () => Promise<Response>) {
  const fetchMock = stubReplacement(existing, replaceRule)
  render(<App />)
  await correctTo('Restaurants')
  fireEvent.click(within(await ruleForm()).getByRole('button', { name: 'Crear regla' }))
  return { fetchMock, form: within(screen.getByRole('form', { name: 'Crear regla' })) }
}

it('asks to replace the category showing the current one when the rule already exists with another category', async () => {
  const { form } = await submitRuleThatAlreadyExists(existingRule)

  await form.findByText(/categorizada como «Supermercado».*¿Reemplazar su categoría por «Restaurantes»\?/)
  expect(form.getByRole('button', { name: 'Reemplazar' })).toBeTruthy()
  expect(form.getByRole('button', { name: 'No reemplazar' })).toBeTruthy()
  expect(form.queryByText('Ya existe una regla con ese patrón y ese signo')).toBeNull()
})

it('changes the category of the existing rule and closes the offer when confirming', async () => {
  const { fetchMock, form } = await submitRuleThatAlreadyExists(existingRule)

  fireEvent.click(await form.findByRole('button', { name: 'Reemplazar' }))

  await waitFor(() => expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull())
  const [, init] = fetchMock.mock.calls.find(([url]) => url === '/api/rules/7/category')!
  expect(init?.method).toBe('PUT')
  expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
  expect(JSON.parse(init?.body as string)).toEqual({ category: 'Restaurants' })
})

it('goes back to the form without changing anything when declining the replacement', async () => {
  const { fetchMock, form } = await submitRuleThatAlreadyExists(existingRule)

  fireEvent.click(await form.findByRole('button', { name: 'No reemplazar' }))

  expect(form.getByRole('textbox', { name: 'Patrón' })).toBeTruthy()
  expect(form.getByRole('button', { name: 'Crear regla' })).toBeTruthy()
  expect(form.queryByRole('button', { name: 'Reemplazar' })).toBeNull()
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/rules/7/category')).toBe(false)
})

it('still says the rule already exists when it has the offered category', async () => {
  const { fetchMock, form } = await submitRuleThatAlreadyExists({ ...existingRule, category: 'Restaurants' })

  const field = form.getByRole('textbox', { name: 'Patrón' })
  await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'))
  expect(document.getElementById(field.getAttribute('aria-describedby')!)!.textContent).toBe(
    'Ya existe una regla con ese patrón y ese signo',
  )
  expect(form.queryByRole('button', { name: 'Reemplazar' })).toBeNull()
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/rules/7/category')).toBe(false)
})

it.each([
  ['the server answers an error', () => Promise.resolve(new Response(null, { status: 500 }))],
  ['the server is unreachable', () => Promise.reject(new TypeError('Failed to fetch'))],
])('shows a general error and keeps the question open when %s', async (_case, replaceRule) => {
  const { form } = await submitRuleThatAlreadyExists(existingRule, replaceRule)

  fireEvent.click(await form.findByRole('button', { name: 'Reemplazar' }))

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo cambiar la categoría de la regla')
  expect(form.getByRole('button', { name: 'Reemplazar' })).toBeTruthy()
})

it('applies the rules, shows how many transactions changed and reloads the list', async () => {
  let applied = false
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/transactions/apply-rules' && init?.method === 'POST') {
      applied = true
      return Promise.resolve(Response.json({ changed: 2 }))
    }
    return Promise.resolve(Response.json([storedTransaction({ category: applied ? 'Health' : 'Groceries' })]))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('table')

  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))

  expect((await screen.findByRole('status')).textContent).toBe('Reglas aplicadas: 2 movimientos cambiaron de categoría')
  await waitFor(() => expect(cellTexts()).toContain('Salud'))
})

// The descriptions of the transactions marked as updated.
const updatedRows = () =>
  screen
    .getAllByRole('row')
    .filter((row) => within(row).queryByText('Actualizada') !== null)
    .map((row) => within(row).getAllByRole('cell')[1].textContent)

// Two transactions; applying the rules changes the first one, and nothing the next time.
async function applyRulesChangingTheFirstRow() {
  const stored = [storedTransaction({ id: 7, description: 'FINCA' }), storedTransaction({ id: 8, description: 'COMPRA' })]
  const answers = [{ changed: 1, changedIds: [7] }, { changed: 0, changedIds: [] }]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/transactions/apply-rules') return Promise.resolve(Response.json(answers.shift()))
      if (init?.method === 'PUT') {
        return Promise.resolve(
          Response.json({ transaction: storedTransaction({ id: 7, description: 'FINCA', category: 'Health', corrected: true }) }),
        )
      }
      if (init?.method === 'POST') return Promise.resolve(Response.json({ transactions: stored, failedRows: [] }))
      return Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 0, total: 0 } : stored))
    }),
  )
  const view = render(<App />)
  await screen.findByRole('table')

  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))

  await screen.findByText('Actualizada')
  return view
}

it('marks the rows whose category changed when applying the rules', async () => {
  await applyRulesChangingTheFirstRow()

  expect(updatedRows()).toEqual(['FINCA'])
})

it('removes only the mark of a row when its category is corrected', async () => {
  const stored = [storedTransaction({ id: 7, description: 'FINCA' }), storedTransaction({ id: 8, description: 'COMPRA' })]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/transactions/apply-rules') return Promise.resolve(Response.json({ changed: 2, changedIds: [7, 8] }))
      if (init?.method === 'PUT') {
        return Promise.resolve(
          Response.json({ transaction: storedTransaction({ id: 7, description: 'FINCA', category: 'Health', corrected: true }) }),
        )
      }
      return Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 0, total: 0 } : stored))
    }),
  )
  render(<App />)
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))
  await waitFor(() => expect(updatedRows()).toEqual(['FINCA', 'COMPRA']))

  fireEvent.change(screen.getByRole('combobox', { name: 'Categoría de FINCA' }), { target: { value: 'Health' } })

  await waitForSaved()
  expect(updatedRows()).toEqual(['COMPRA'])
})

it('removes the marks when a file is imported', async () => {
  await applyRulesChangingTheFirstRow()

  await uploadFile()

  await waitFor(() => expect(updatedRows()).toEqual([]))
})

it('removes the marks when the rules are applied again', async () => {
  await applyRulesChangingTheFirstRow()

  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))

  await screen.findByText(/0 movimientos/)
  await waitFor(() => expect(updatedRows()).toEqual([]))
})

it('removes the marks when the rules are applied again, also if it fails', async () => {
  await applyRulesChangingTheFirstRow()
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 500 }))))

  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))

  await screen.findByRole('alert')
  expect(updatedRows()).toEqual([])
})

// A page with the transaction "ANTERIOR". The answer chosen to be late arrives only when the test releases it.
it.each([
  ['the server answers an error', () => Promise.resolve(new Response(null, { status: 500 }))],
  ['the server is unreachable', () => Promise.reject(new TypeError('Failed to fetch'))],
])('shows a general error when applying the rules fails because %s', async (_case, failure) => {
  const answers = [() => Promise.resolve(Response.json({ changed: 1 })), failure]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url === '/api/transactions/apply-rules' ? answers.shift()!() : Promise.resolve(Response.json([storedTransaction()])),
    ),
  )
  render(<App />)
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))
  await screen.findByRole('status')

  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudieron aplicar las reglas')
  expect(screen.queryByRole('status')).toBeNull()
})

async function applyRulesAndWaitForTheMessage() {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/transactions/apply-rules') return Promise.resolve(Response.json({ changed: 1 }))
      if (url === '/api/statements') return Promise.resolve(Response.json({ transactions: [], failedRows: [], skippedTransactions: 0 }))
      return Promise.resolve(Response.json(init?.method === 'PUT' ? { transaction: storedTransaction({ category: 'Health' }) } : [storedTransaction()]))
    }),
  )
  const rendered = render(<App />)
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))
  await screen.findByRole('status')
  return rendered
}

it('uses the singular when applying the rules changes one transaction', async () => {
  await applyRulesAndWaitForTheMessage()

  expect(screen.getByRole('status').textContent).toBe('Reglas aplicadas: 1 movimiento cambió de categoría')
})

it('removes the applied rules message when a statement is uploaded', async () => {
  await applyRulesAndWaitForTheMessage()

  await uploadFile()

  await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
})

it('removes the applied rules message when a category is corrected', async () => {
  await applyRulesAndWaitForTheMessage()

  fireEvent.change(screen.getByRole('combobox', { name: 'Categoría de COMPRA' }), { target: { value: 'Health' } })

  expect(screen.queryByText(/Reglas aplicadas/)).toBeNull()
})

// The first load of the list works; the one after applying the rules answers with `reload`.
async function applyRulesAndReload(reload: () => Promise<Response>) {
  const lists = [() => Promise.resolve(Response.json([storedTransaction()])), reload]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/transactions/apply-rules') return Promise.resolve(Response.json({ changed: 2 }))
      if (url === '/api/transactions/accuracy') return Promise.resolve(Response.json({ hits: 1, total: 1 }))
      return lists.shift()!()
    }),
  )
  render(<App />)
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))
}

it.each([
  ['the server answers an error', () => Promise.resolve(Response.json({ title: 'Error' }, { status: 500 }))],
  ['the server is unreachable', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['the response is not a list', () => Promise.resolve(Response.json({ title: 'Unexpected' }))],
])('keeps the applied rules message and the table when the reload fails because %s', async (_case, reload) => {
  await applyRulesAndReload(reload)

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudieron recargar los movimientos')
  expect(screen.getByRole('status').textContent).toBe('Reglas aplicadas: 2 movimientos cambiaron de categoría')
  expect(cellTexts()).toContain('Supermercado')
})

it('lands on the log-in page when the session ends before the list is reloaded', async () => {
  await applyRulesAndReload(() => Promise.resolve(new Response(null, { status: 401 })))

  await screen.findByRole('form', { name: 'Iniciar sesión' })
  expect(window.location.pathname).toBe('/login')
})

async function failToApplyRules() {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/transactions/apply-rules') return Promise.resolve(new Response(null, { status: 500 }))
      if (url === '/api/statements') return Promise.resolve(Response.json({ transactions: [], failedRows: [], skippedTransactions: 0 }))
      return Promise.resolve(Response.json(init?.method === 'PUT' ? { transaction: storedTransaction({ category: 'Health' }) } : [storedTransaction()]))
    }),
  )
  const rendered = render(<App />)
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))
  await screen.findByRole('alert')
  return rendered
}

it('removes the apply rules error when a statement is uploaded', async () => {
  await failToApplyRules()

  await uploadFile()

  await waitFor(() => expect(screen.queryByText('No se pudieron aplicar las reglas')).toBeNull())
})

it('removes the apply rules error when a category is corrected', async () => {
  await failToApplyRules()

  fireEvent.change(screen.getByRole('combobox', { name: 'Categoría de COMPRA' }), { target: { value: 'Health' } })

  expect(screen.queryByText('No se pudieron aplicar las reglas')).toBeNull()
})

it.each([
  ['100 % with a miss', 199, 200, 'Aciertos del motor: 99 % (199 de 200)'],
  ['0 % with a hit', 1, 300, 'Aciertos del motor: 1 % (1 de 300)'],
])('does not round the accuracy to %s', async (_case, hits, total, expected) => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits, total } : [storedTransaction()])),
    ),
  )
  render(<App />)

  expect(await screen.findByText(expected)).toBeTruthy()
})

it('shows the accuracy of the engine as a whole percentage with hits and total', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 2, total: 3 } : [storedTransaction()])),
    ),
  )
  render(<App />)

  expect(await screen.findByText('Aciertos del motor: 67 % (2 de 3)')).toBeTruthy()
})

it('shows no accuracy when there are no transactions', async () => {
  const accuracy = trackedResponse({ hits: 0, total: 0 })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(url === '/api/transactions/accuracy' ? accuracy.response : Response.json([])),
    ),
  )
  render(<App />)
  await accuracy.processed()

  expect(screen.queryByText(/Aciertos del motor/)).toBeNull()
})

it('updates the accuracy from the correction response without asking for it again', async () => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      const transaction = storedTransaction({ category: 'Restaurants', corrected: true })
      return Promise.resolve(Response.json({ transaction, accuracy: { hits: 0, total: 1 } }))
    }
    return Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 1, total: 1 } : [storedTransaction()]))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByText('Aciertos del motor: 100 % (1 de 1)')

  await correctTo('Restaurants', 'COMPRA')

  expect(await screen.findByText('Aciertos del motor: 0 % (0 de 1)')).toBeTruthy()
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/transactions/accuracy')).toHaveLength(1)
})

it('updates the accuracy from the apply rules response without asking for it again', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/api/transactions/apply-rules') {
      return Promise.resolve(Response.json({ changed: 1, accuracy: { hits: 1, total: 1 } }))
    }
    return Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 0, total: 1 } : [storedTransaction()]))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByText('Aciertos del motor: 0 % (0 de 1)')

  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))

  expect(await screen.findByText('Aciertos del motor: 100 % (1 de 1)')).toBeTruthy()
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/transactions/accuracy')).toHaveLength(1)
})

it('updates the accuracy from the apply rules response after creating a rule, without asking for it again', async () => {
  const stored = [storedTransaction({ description: 'TJ-MERCADONA FINCA' })]
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/rules' && init?.method === 'POST') return Promise.resolve(Response.json({}, { status: 201 }))
    if (url === '/api/transactions/apply-rules')
      return Promise.resolve(Response.json({ changed: 0, changedIds: [], accuracy: { hits: 2, total: 2 } }))
    if (init?.method === 'PUT')
      return Promise.resolve(
        Response.json({ transaction: { ...stored[0], category: 'Restaurants', corrected: true }, accuracy: { hits: 1, total: 2 } }),
      )
    return Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 0, total: 2 } : stored))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await correctTo('Restaurants')
  await screen.findByText('Aciertos del motor: 50 % (1 de 2)')

  fireEvent.click(within(await ruleForm()).getByRole('button', { name: 'Crear regla' }))

  expect(await screen.findByText('Aciertos del motor: 100 % (2 de 2)')).toBeTruthy()
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/transactions/accuracy')).toHaveLength(1)
})

it('says the rule will apply to future imports when creating it changes no transaction', async () => {
  const stored = [storedTransaction({ description: 'TJ-MERCADONA FINCA' })]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/rules' && init?.method === 'POST') return Promise.resolve(Response.json({}, { status: 201 }))
      if (url === '/api/transactions/apply-rules')
        return Promise.resolve(Response.json({ changed: 0, changedIds: [], accuracy: { hits: 1, total: 1 } }))
      if (init?.method === 'PUT')
        return Promise.resolve(Response.json({ transaction: { ...stored[0], category: 'Restaurants', corrected: true } }))
      return Promise.resolve(Response.json(stored))
    }),
  )
  render(<App />)
  await correctTo('Restaurants')

  fireEvent.click(within(await ruleForm()).getByRole('button', { name: 'Crear regla' }))

  expect((await screen.findByRole('status')).textContent).toBe(
    'Regla guardada: ningún otro movimiento coincide, se aplicará a las próximas importaciones',
  )
  expect(screen.queryByText(/Reglas aplicadas/)).toBeNull()
})

it.each([
  ['cutting a word',`${'PALABRA '.repeat(12)}SUPERMERCADO`, 'PALABRA '.repeat(12).trim()],
  ['cutting a word that follows a sign', `${'PALABRA '.repeat(11)}TJ-SUPERMERCADO`, `${'PALABRA '.repeat(11)}TJ`],
  ['ending a word at the limit', `${'A'.repeat(94)} FINCA MADRID`, `${'A'.repeat(94)} FINCA`],
])('suggests a pattern of at most 100 characters made of whole words when %s', async (_case, description, expected) => {
  stubRules(() => Promise.reject(new Error('no rule expected')), [storedTransaction({ description })])
  render(<App />)

  await correctTo('Restaurants', description)

  const form = within(await ruleForm())
  expect((form.getByRole('textbox', { name: 'Patrón' }) as HTMLInputElement).value).toBe(expected)
})

// Cells of each body row of the table with that name.
function tableRows(name: string) {
  return within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))
}

it('shows the accuracy by bank with whole percentages, the banks in alphabetical order', async () => {
  const accuracy = {
    hits: 3,
    total: 5,
    byBank: [{ bank: 'Ruralvia', hits: 1, total: 2 }, { bank: 'Revolut', hits: 2, total: 3 }],
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? accuracy : [storedTransaction()]))),
  )
  render(<App />)

  await screen.findByRole('table', { name: 'Por banco' })

  expect(tableRows('Por banco')).toEqual([['Revolut', '67 % (2 de 3)'], ['Ruralvía', '50 % (1 de 2)']])
})

it('updates the breakdown from the correction response', async () => {
  const breakdown = (hits: number) => ({
    hits,
    total: 1,
    byBank: [{ bank: 'Ruralvia', hits, total: 1 }],
  })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        const transaction = storedTransaction({ category: 'Restaurants', corrected: true })
        return Promise.resolve(Response.json({ transaction, accuracy: breakdown(0) }))
      }
      return Promise.resolve(
        Response.json(url === '/api/transactions/accuracy' ? breakdown(1) : [storedTransaction()]),
      )
    }),
  )
  render(<App />)
  await screen.findByRole('table', { name: 'Por banco' })

  await correctTo('Restaurants', 'COMPRA')

  await waitFor(() => expect(tableRows('Por banco')).toEqual([['Ruralvía', '0 % (0 de 1)']]))
})

it('shows no breakdown when there are no transactions', async () => {
  const accuracy = trackedResponse({ hits: 0, total: 0, byBank: [] })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(url === '/api/transactions/accuracy' ? accuracy.response : Response.json([])),
    ),
  )
  render(<App />)
  await accuracy.processed()

  expect(screen.queryByRole('table')).toBeNull()
})

async function openImportWindow() {
  fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))
  return screen.findByRole('dialog', { name: 'Importar extractos' })
}

it('opens the import window with the focus inside when "Importar" is pressed', async () => {
  stubStored([])
  render(<App />)

  const dialog = await openImportWindow()

  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
})

it('closes the import window with Esc and returns the focus to "Importar"', async () => {
  stubStored([])
  render(<App />)
  const button = await screen.findByRole('button', { name: 'Importar' })
  button.focus()
  const dialog = await openImportWindow()
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))

  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(button))
})

function uploadAnswer(overrides: object = {}) {
  return Response.json({ transactions: [], failedRows: [], skippedTransactions: 0, addedIds: [], ...overrides })
}

// Answers each upload by the name of its file; any other request reads the stored list or the accuracy.
function stubImport(
  upload: (fileName: string) => Promise<Response> = () => Promise.resolve(uploadAnswer()),
  stored: () => unknown[] = () => [],
  accuracy: () => object = () => ({ hits: 0, total: 0 }),
) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/statements') return upload(((init!.body as FormData).get('file') as File).name)
    return Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? accuracy() : stored()))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const statementFiles = (names: string[]) => names.map((name) => new File(['content'], name))

function chooseFiles(...names: string[]) {
  fireEvent.change(screen.getByLabelText('Ficheros de extracto'), { target: { files: statementFiles(names) } })
}

const pressImport = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole('button', { name: 'Importar' }))

async function importFiles(...names: string[]) {
  const dialog = await openImportWindow()
  chooseFiles(...names)
  pressImport(dialog)
  return dialog
}

const uploadedNames = (fetchMock: ReturnType<typeof stubImport>) =>
  fetchMock.mock.calls
    .filter(([url]) => url === '/api/statements')
    .map(([, init]) => ((init!.body as FormData).get('file') as File).name)

it('imports every file chosen in the import window', async () => {
  const fetchMock = stubImport()
  render(<App />)

  await importFiles('enero.xlsx', 'febrero.csv')

  await waitFor(() => expect(uploadedNames(fetchMock)).toEqual(['enero.xlsx', 'febrero.csv']))
})

it('imports every file dropped on the drop zone', async () => {
  const fetchMock = stubImport()
  render(<App />)
  const dialog = await openImportWindow()

  fireEvent.drop(screen.getByText('Arrastra aquí tus extractos'), {
    dataTransfer: { files: statementFiles(['enero.xlsx', 'febrero.csv']) },
  })
  pressImport(dialog)

  await waitFor(() => expect(uploadedNames(fetchMock)).toEqual(['enero.xlsx', 'febrero.csv']))
})

it('sends every file at the same time', async () => {
  const fetchMock = stubImport(() => new Promise<Response>(() => {}))
  render(<App />)

  await importFiles('enero.xlsx', 'febrero.csv')

  await waitFor(() => expect(uploadedNames(fetchMock)).toEqual(['enero.xlsx', 'febrero.csv']))
})

const fileResult = (name: string) => screen.findByRole('region', { name })

it('shows for each file by name how many transactions were imported and skipped and its unreadable rows', async () => {
  stubImport((name) =>
    Promise.resolve(
      name === 'enero.xlsx'
        ? uploadAnswer({ addedIds: [1, 2], skippedTransactions: 1, failedRows: [{ rowNumber: 8, reason: 'InvalidDate' }] })
        : uploadAnswer({ addedIds: [3], skippedTransactions: 4 }),
    ),
  )
  render(<App />)

  await importFiles('enero.xlsx', 'febrero.csv')

  const january = within(await fileResult('enero.xlsx'))
  expect(january.getByText('Importados: 2')).toBeTruthy()
  expect(january.getByText('Omitidos por estar ya importados: 1')).toBeTruthy()
  expect(january.getByText('Fila 8: Fecha no válida')).toBeTruthy()
  const february = within(await fileResult('febrero.csv'))
  expect(february.getByText('Importados: 1')).toBeTruthy()
  expect(february.getByText('Omitidos por estar ya importados: 4')).toBeTruthy()
  expect(february.queryByText(/Fila/)).toBeNull()
})

it.each([
  ['the format is not supported', () => Promise.resolve(Response.json({ error: 'UnsupportedStatement' }, { status: 400 })), 'El formato del fichero no es compatible'],
  ['the error code is unknown', () => Promise.resolve(Response.json({ title: 'Bad Request' }, { status: 400 })), 'No se pudo procesar el fichero'],
  ['the response is not JSON', () => Promise.resolve(new Response('<html></html>', { status: 500 })), 'No se pudo procesar el fichero'],
  ['the response has an unexpected shape', () => Promise.resolve(Response.json({})), 'No se pudo procesar el fichero'],
  ['the server is unreachable', () => Promise.reject(new TypeError('Failed to fetch')), 'No se pudo procesar el fichero'],
])('shows why a file failed next to its name when %s, keeping the results of the other files', async (_case, failure, message) => {
  stubImport((name) => (name === 'malo.xlsx' ? failure() : Promise.resolve(uploadAnswer({ addedIds: [1] }))))
  render(<App />)

  await importFiles('malo.xlsx', 'bueno.xlsx')

  expect(within(await fileResult('malo.xlsx')).getByRole('alert').textContent).toBe(message)
  expect(within(await fileResult('bueno.xlsx')).getByText('Importados: 1')).toBeTruthy()
})

it('shows that the import is in progress and cannot choose or drop files, nor close the window, until every file has answered', async () => {
  const answers = new Map<string, () => void>()
  const fetchMock = stubImport(
    (name) => new Promise<Response>((resolve) => answers.set(name, () => resolve(uploadAnswer({ addedIds: [1] })))),
  )
  render(<App />)
  const dialog = await importFiles('enero.xlsx', 'febrero.csv')
  const picker = () => screen.getByLabelText('Ficheros de extracto') as HTMLInputElement
  const close = () => within(dialog).getByRole('button', { name: 'Cerrar' }) as HTMLButtonElement
  const dropZone = () => screen.getByText('Arrastra aquí tus extractos')
  await waitFor(() => expect(answers.size).toBe(2))

  await act(async () => answers.get('enero.xlsx')!())

  expect(within(dialog).getByRole('status').textContent).toBe('Importando…')
  expect(picker().disabled).toBe(true)
  expect(close().disabled).toBe(true)
  expect((within(dialog).getByRole('button', { name: 'Importar' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.drop(dropZone(), { dataTransfer: { files: statementFiles(['marzo.xlsx']) } })
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(uploadedNames(fetchMock)).toEqual(['enero.xlsx', 'febrero.csv'])

  await act(async () => answers.get('febrero.csv')!())

  await waitFor(() => expect(within(dialog).queryByRole('status')).toBeNull())
  expect(picker().disabled).toBe(false)
  fireEvent.click(close())
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

async function closeImportWindow(dialog: HTMLElement) {
  const close = within(dialog).getByRole('button', { name: 'Cerrar' }) as HTMLButtonElement
  await waitFor(() => expect(close.disabled).toBe(false))
  fireEvent.click(close)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

// One transaction stored before the import, and a new one once the file is uploaded.
function stubImportOfOneTransaction(accuracy?: () => object) {
  const old = storedTransaction({ id: 7, description: 'ANTIGUA' })
  let uploaded = false
  return stubImport(
    () => {
      uploaded = true
      return Promise.resolve(uploadAnswer({ addedIds: [9], accuracy: { hits: 0, total: 9 } }))
    },
    () => (uploaded ? [storedTransaction({ id: 9, description: 'RECIENTE' }), old] : [old]),
    accuracy && (() => accuracy()),
  )
}

const newRows = () =>
  screen
    .getAllByRole('row')
    .filter((row) => within(row).queryByText('Nueva') !== null)
    .map((row) => within(row).getAllByRole('cell')[1].textContent)

it('shows the stored transactions with the new ones marked "Nueva" after closing the import window', async () => {
  stubImportOfOneTransaction()
  render(<App />)
  await screen.findByText('ANTIGUA')

  await closeImportWindow(await importFiles('enero.xlsx'))

  await screen.findByText('Nueva')
  expect(screen.getByText('ANTIGUA')).toBeTruthy()
  expect(newRows()).toEqual(['RECIENTE'])
})

it('shows the total of stored transactions next to the title, also after an import', async () => {
  stubImportOfOneTransaction()
  render(<App />)
  expect(await screen.findByText('1 movimiento')).toBeTruthy()

  await closeImportWindow(await importFiles('enero.xlsx'))

  expect(await screen.findByText('2 movimientos')).toBeTruthy()
})

it('shows the accuracy of everything stored once the whole import has ended', async () => {
  let requests = 0
  const fetchMock = stubImportOfOneTransaction(() => (++requests === 1 ? { hits: 0, total: 1 } : { hits: 1, total: 2 }))
  render(<App />)
  await screen.findByText('Aciertos del motor: 0 % (0 de 1)')

  await closeImportWindow(await importFiles('enero.xlsx', 'febrero.xlsx'))

  expect(await screen.findByText('Aciertos del motor: 50 % (1 de 2)')).toBeTruthy()
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/transactions/accuracy')).toHaveLength(2)
})

const pendingFiles = (dialog: HTMLElement) =>
  within(dialog)
    .queryAllByRole('listitem')
    .map((item) => item.textContent)

it('opens the file picker when clicking anywhere on the drop zone', async () => {
  stubImport()
  render(<App />)
  await openImportWindow()
  let opened = 0
  screen.getByLabelText('Ficheros de extracto').addEventListener('click', () => opened++)

  fireEvent.click(screen.getByText('Arrastra aquí tus extractos'))
  fireEvent.click(screen.getByText('o haz clic en este recuadro para elegirlos'))

  expect(opened).toBe(2)
})

it('lists the chosen files, adding the later ones, without sending them until "Importar" is pressed', async () => {
  const fetchMock = stubImport()
  render(<App />)
  const dialog = await openImportWindow()
  const importButton = () => within(dialog).getByRole('button', { name: 'Importar' }) as HTMLButtonElement
  expect(importButton().disabled).toBe(true)

  chooseFiles('enero.xlsx')
  chooseFiles('febrero.csv')

  expect(pendingFiles(dialog)).toEqual(['enero.xlsx', 'febrero.csv'])
  expect(importButton().disabled).toBe(false)
  expect(uploadedNames(fetchMock)).toEqual([])
})

it('imports only the files left after removing one', async () => {
  const fetchMock = stubImport()
  render(<App />)
  const dialog = await openImportWindow()
  chooseFiles('enero.xlsx', 'error.xlsx', 'febrero.csv')

  fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar error.xlsx' }))
  pressImport(dialog)

  await waitFor(() => expect(uploadedNames(fetchMock)).toEqual(['enero.xlsx', 'febrero.csv']))
})

it('imports nothing and forgets the chosen files with "Cancelar"', async () => {
  const fetchMock = stubImport()
  render(<App />)
  const dialog = await openImportWindow()
  chooseFiles('enero.xlsx')

  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(pendingFiles(await openImportWindow())).toEqual([])
  expect(uploadedNames(fetchMock)).toEqual([])
})


it('ignores a file that is already in the list, saying so, and imports the others', async () => {
  const fetchMock = stubImport()
  render(<App />)
  const dialog = await openImportWindow()
  const file = (name: string, content = 'content') => new File([content], name, { lastModified: 1000 })
  const choose = (...files: File[]) =>
    fireEvent.change(screen.getByLabelText('Ficheros de extracto'), { target: { files } })
  choose(file('enero.xlsx'))

  // The same file again, a new one, and a different file that only shares the name.
  choose(file('enero.xlsx'), file('febrero.csv'), file('enero.xlsx', 'other content'))

  expect(pendingFiles(dialog)).toEqual(['enero.xlsx', 'febrero.csv', 'enero.xlsx'])
  expect(within(dialog).getByRole('status').textContent).toBe('Ya estaba en la lista: enero.xlsx')
  pressImport(dialog)
  await waitFor(() => expect(uploadedNames(fetchMock)).toEqual(['enero.xlsx', 'febrero.csv', 'enero.xlsx']))
  await waitFor(() => expect(within(dialog).queryByRole('status')).toBeNull())
})

const limitReached = () => Promise.resolve(Response.json({ error: 'RuleLimitReached' }, { status: 409 }))

it('says that the maximum number of rules has been reached when creating a rule', async () => {
  await submitRule(limitReached)

  expect((await screen.findByRole('alert')).textContent).toBe('Has alcanzado el máximo de reglas')
})

it('says that the maximum number of rules has been reached when replacing a category', async () => {
  const { form } = await submitRuleThatAlreadyExists(existingRule, limitReached)

  fireEvent.click(await form.findByRole('button', { name: 'Reemplazar' }))

  expect((await screen.findByRole('alert')).textContent).toBe('Has alcanzado el máximo de reglas')
})

const requestsTo = (fetchMock: ReturnType<typeof stubRules>, path: string) =>
  fetchMock.mock.calls.filter(([url]) => url === path)

const isDisabled = (button: HTMLElement) => (button as HTMLButtonElement).disabled

it('creates the rule once when "Crear regla" is pressed twice', async () => {
  const fetchMock = stubRules(() => new Promise<Response>(() => {}))
  render(<App />)
  await correctTo('Restaurants')
  const form = within(await ruleForm())
  const create = form.getByRole('button', { name: 'Crear regla' })

  fireEvent.click(create)
  fireEvent.click(create)

  expect(requestsTo(fetchMock, '/api/rules')).toHaveLength(1)
  expect(isDisabled(create)).toBe(true)
  expect(isDisabled(form.getByRole('button', { name: 'Ahora no' }))).toBe(true)
})

it('replaces the category once when "Reemplazar" is pressed twice', async () => {
  const { fetchMock, form } = await submitRuleThatAlreadyExists(existingRule, () => new Promise<Response>(() => {}))
  const replace = await form.findByRole('button', { name: 'Reemplazar' })

  fireEvent.click(replace)
  fireEvent.click(replace)

  expect(requestsTo(fetchMock, '/api/rules/7/category')).toHaveLength(1)
  expect(isDisabled(replace)).toBe(true)
  expect(isDisabled(form.getByRole('button', { name: 'No reemplazar' }))).toBe(true)
})

it.each([
  ['creating a rule', 'create'],
  ['replacing a category', 'replace'],
])('allows no other action from sending the rule until the list is reloaded when %s', async (_case, action) => {
  const save = held()
  const reload = held()
  let lists = 0
  const stored = [
    storedTransaction({ id: 7, description: 'TJ-MERCADONA FINCA' }),
    storedTransaction({ id: 8, description: 'COMPRA' }),
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/rules' && init?.method === 'POST')
        return action === 'create'
          ? save.answer
          : Promise.resolve(Response.json({ error: 'RuleAlreadyExists', rule: existingRule }, { status: 409 }))
      if (url === '/api/rules/7/category') return save.answer
      if (url === '/api/transactions/apply-rules')
        return Promise.resolve(Response.json({ changed: 1, changedIds: [8], accuracy: { hits: 1, total: 2 } }))
      if (init?.method === 'PUT')
        return Promise.resolve(Response.json({ transaction: { ...stored[0], category: 'Restaurants', corrected: true } }))
      if (url === '/api/transactions/accuracy') return Promise.resolve(Response.json({ hits: 0, total: 0 }))
      return ++lists === 1 ? Promise.resolve(Response.json(stored)) : reload.answer
    }),
  )
  render(<App />)
  await correctTo('Restaurants')
  const form = within(await ruleForm())

  fireEvent.click(form.getByRole('button', { name: 'Crear regla' }))
  if (action === 'replace') fireEvent.click(await form.findByRole('button', { name: 'Reemplazar' }))

  expectOtherActions(false)
  save.send(Response.json(action === 'create' ? {} : { ...existingRule, category: 'Restaurants' }, { status: action === 'create' ? 201 : 200 }))
  await screen.findByRole('status')
  expectOtherActions(false)
  reload.send(Response.json(stored))
  await screen.findByText('Actualizada')
  await waitFor(() => expectOtherActions(true))
})

it('applies the rules after replacing the category of a rule and shows the replaced rule and the new accuracy', async () => {
  let applied = false
  const replaced = { ...existingRule, category: 'Restaurants' }
  const corrected = storedTransaction({ id: 7, description: 'TJ-MERCADONA FINCA', category: 'Restaurants', corrected: true })
  const stored = () => [
    corrected,
    applied ? storedTransaction({ id: 8, category: 'Restaurants', rule: replaced }) : storedTransaction({ id: 8 }),
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/rules' && init?.method === 'POST')
        return Promise.resolve(Response.json({ error: 'RuleAlreadyExists', rule: existingRule }, { status: 409 }))
      if (url === '/api/rules/7/category') return Promise.resolve(Response.json(replaced))
      if (url === '/api/transactions/apply-rules') {
        applied = true
        return Promise.resolve(Response.json({ changed: 1, changedIds: [8], accuracy: { hits: 2, total: 2 } }))
      }
      if (init?.method === 'PUT') return Promise.resolve(Response.json({ transaction: corrected, accuracy: { hits: 1, total: 2 } }))
      return Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 0, total: 2 } : stored()))
    }),
  )
  render(<App />)
  await correctTo('Restaurants')
  fireEvent.click(within(await ruleForm()).getByRole('button', { name: 'Crear regla' }))

  fireEvent.click(await screen.findByRole('button', { name: 'Reemplazar' }))

  expect((await screen.findByRole('status')).textContent).toBe('Reglas aplicadas: 1 movimiento cambió de categoría')
  expect(await screen.findByText('Gasto con la palabra «TJ-MERCADONA FINCA»')).toBeTruthy()
  expect(screen.getByText('Actualizada')).toBeTruthy()
  expect(screen.getByText('Aciertos del motor: 100 % (2 de 2)')).toBeTruthy()
})

// A correction is saved when the page lets the user act again.
const waitForSaved = () => waitFor(() => expectOtherActions(true))

it.each([
  ['creating a rule', 'create'],
  ['replacing a category', 'replace'],
])('closes the offer and says the rule was saved but not applied when applying fails after %s', async (_case, action) => {
  const stored = [storedTransaction({ id: 7, description: 'TJ-MERCADONA FINCA' })]
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/rules' && init?.method === 'POST')
        return Promise.resolve(
          action === 'create'
            ? Response.json({}, { status: 201 })
            : Response.json({ error: 'RuleAlreadyExists', rule: existingRule }, { status: 409 }),
        )
      if (url === '/api/rules/7/category') return Promise.resolve(Response.json({ ...existingRule, category: 'Restaurants' }))
      if (url === '/api/transactions/apply-rules') return Promise.resolve(new Response(null, { status: 500 }))
      if (init?.method === 'PUT')
        return Promise.resolve(Response.json({ transaction: { ...stored[0], category: 'Restaurants', corrected: true } }))
      return Promise.resolve(Response.json(stored))
    }),
  )
  render(<App />)
  await correctTo('Restaurants')
  const form = within(await ruleForm())

  fireEvent.click(form.getByRole('button', { name: 'Crear regla' }))
  if (action === 'replace') fireEvent.click(await form.findByRole('button', { name: 'Reemplazar' }))

  expect((await screen.findByRole('alert')).textContent).toBe(
    'La regla se guardó, pero no se pudo aplicar: usa «Aplicar reglas»',
  )
  expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull()
  await waitFor(() => expectOtherActions(true))
})

// An answer the test sends when it wants to.
function held() {
  let send!: (response: Response) => void
  const answer = new Promise<Response>((resolve) => (send = resolve))
  return { answer, send }
}

const categorySelector = (description: string) =>
  screen.getByRole('combobox', { name: `Categoría de ${description}` }) as HTMLSelectElement

function expectOtherActions(allowed: boolean) {
  expect(isDisabled(screen.getByRole('button', { name: 'Aplicar reglas' }))).toBe(!allowed)
  expect(isDisabled(screen.getByRole('button', { name: 'Importar' }))).toBe(!allowed)
  // Not disabled: that would take the focus away from a selector used with the keyboard.
  for (const selector of screen.getAllByRole('combobox')) expect(selector.getAttribute('aria-disabled')).toBe(String(!allowed))
}

const twoStored = () => [storedTransaction({ id: 7, description: 'FINCA' }), storedTransaction({ id: 8, description: 'COMPRA' })]

it('allows no other action while a correction is being saved', async () => {
  const correction = held()
  const fetchMock = stubCorrection(() => correction.answer, twoStored())
  render(<App />)
  await screen.findByRole('table')

  fireEvent.change(categorySelector('FINCA'), { target: { value: 'Health' } })

  expectOtherActions(false)
  fireEvent.change(categorySelector('COMPRA'), { target: { value: 'Home' } })
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(1)
  expect(categorySelector('COMPRA').value).toBe('Groceries')
  correction.send(Response.json({ transaction: storedTransaction({ id: 7, description: 'FINCA', category: 'Health', corrected: true }) }))
  await waitForSaved()
})

it('allows no other action until the list is reloaded after applying the rules', async () => {
  const reload = held()
  let lists = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/transactions/apply-rules') return Promise.resolve(Response.json({ changed: 1, changedIds: [7] }))
      if (url === '/api/transactions/accuracy') return Promise.resolve(Response.json({ hits: 0, total: 0 }))
      return ++lists === 1 ? Promise.resolve(Response.json(twoStored())) : reload.answer
    }),
  )
  render(<App />)
  await screen.findByRole('table')

  fireEvent.click(screen.getByRole('button', { name: 'Aplicar reglas' }))

  await screen.findByRole('status')
  expectOtherActions(false)
  reload.send(Response.json(twoStored()))
  await screen.findByText('Actualizada')
  expectOtherActions(true)
})

it('allows no other action until the list is reloaded after an import', async () => {
  const reload = held()
  let lists = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/statements') return Promise.resolve(uploadAnswer({ addedIds: [7] }))
      if (url === '/api/transactions/accuracy') return Promise.resolve(Response.json({ hits: 0, total: 0 }))
      return ++lists === 1 ? Promise.resolve(Response.json(twoStored())) : reload.answer
    }),
  )
  render(<App />)
  await screen.findByRole('table')

  await uploadFile()

  expectOtherActions(false)
  reload.send(Response.json(twoStored()))
  await screen.findByText('Nueva')
  await waitFor(() => expectOtherActions(true))
})

it('does not replace the list with a late initial load after applying the rules', async () => {
  const resolveStored = held()
  let lists = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/transactions/apply-rules') return Promise.resolve(Response.json({ changed: 1, changedIds: [] }))
      if (url === '/api/transactions/accuracy') return Promise.resolve(Response.json({ hits: 0, total: 0 }))
      return ++lists === 1 ? resolveStored.answer : Promise.resolve(Response.json([storedTransaction({ description: 'APLICADA' })]))
    }),
  )
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Aplicar reglas' }))
  await screen.findByText('APLICADA')

  const stored = trackedResponse([storedTransaction({ description: 'ANTERIOR' })])
  resolveStored.send(stored.response)
  await stored.processed()

  expect(screen.getByText('APLICADA')).toBeTruthy()
  expect(screen.queryByText('ANTERIOR')).toBeNull()
})

it('does not replace the accuracy of a correction with a late one of the initial load', async () => {
  const initial = held()
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        const transaction = storedTransaction({ category: 'Restaurants', corrected: true })
        return Promise.resolve(Response.json({ transaction, accuracy: { hits: 0, total: 1 } }))
      }
      return url === '/api/transactions/accuracy' ? initial.answer : Promise.resolve(Response.json([storedTransaction()]))
    }),
  )
  render(<App />)
  await correctTo('Restaurants', 'COMPRA')
  await screen.findByText('Aciertos del motor: 0 % (0 de 1)')

  const late = trackedResponse({ hits: 1, total: 1 })
  initial.send(late.response)
  await late.processed()

  expect(screen.getByText('Aciertos del motor: 0 % (0 de 1)')).toBeTruthy()
})

// A selector of a stored transaction, in "Groceries", and the corrections it sends.
async function renderACategorySelector() {
  const fetchMock = stubCorrection(() =>
    Promise.resolve(Response.json({ transaction: storedTransaction({ category: 'Health', corrected: true }) })),
  )
  render(<App />)
  await screen.findByRole('table')
  const saved = () =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => JSON.parse(init!.body as string).category)
  return { selector: categorySelector('COMPRA'), saved }
}

// What a browser does when a key changes the choice of a closed selector.
function moveWithTheKeyboard(selector: HTMLSelectElement, category: string, key = 'ArrowDown') {
  fireEvent.keyDown(selector, { key })
  fireEvent.change(selector, { target: { value: category } })
}

it('does not save while moving through the categories with the keyboard', async () => {
  const { selector, saved } = await renderACategorySelector()

  moveWithTheKeyboard(selector, 'Home')
  moveWithTheKeyboard(selector, 'Health')

  expect(selector.value).toBe('Health')
  expect(saved()).toEqual([])
})

it('saves once the category chosen with the keyboard on Enter', async () => {
  const { selector, saved } = await renderACategorySelector()
  moveWithTheKeyboard(selector, 'Home')
  moveWithTheKeyboard(selector, 'Health')

  fireEvent.keyDown(selector, { key: 'Enter' })
  await waitForSaved()
  fireEvent.blur(selector)

  expect(saved()).toEqual(['Health'])
})

it('restores the previous category when leaving the field without pressing Enter', async () => {
  const { selector, saved } = await renderACategorySelector()
  moveWithTheKeyboard(selector, 'Health')

  fireEvent.keyDown(selector, { key: 'Tab' })
  fireEvent.blur(selector)

  expect(selector.value).toBe('Groceries')
  expect(saved()).toEqual([])
})

it('restores the previous category on Esc', async () => {
  const { selector, saved } = await renderACategorySelector()
  moveWithTheKeyboard(selector, 'Health')

  fireEvent.keyDown(selector, { key: 'Escape' })
  fireEvent.blur(selector)

  expect(selector.value).toBe('Groceries')
  expect(saved()).toEqual([])
})

it('saves at once a category chosen with the mouse after using the keyboard', async () => {
  const { selector, saved } = await renderACategorySelector()
  fireEvent.keyDown(selector, { key: 'Escape' })
  fireEvent.keyDown(selector, { key: 'ArrowDown' })

  fireEvent.pointerDown(selector)
  fireEvent.change(selector, { target: { value: 'Health' } })

  await waitForSaved()
  expect(saved()).toEqual(['Health'])
})

it('does not open the list when Enter confirms the choice made with the keyboard', async () => {
  const { selector } = await renderACategorySelector()
  moveWithTheKeyboard(selector, 'Health')

  // fireEvent answers false when the default action of the browser, here opening the list, has been cancelled.
  expect(fireEvent.keyDown(selector, { key: 'Enter' })).toBe(false)
  await waitForSaved()
  expect(fireEvent.keyDown(selector, { key: 'Enter' })).toBe(true)
})

// Corrects a category from its selector, which has the focus, as with the keyboard.
async function openTheRuleOfferFromItsSelector() {
  stubRules(() => Promise.resolve(new Response(null, { status: 201 })))
  render(<App />)
  await screen.findByRole('table')
  const selector = categorySelector('TJ-MERCADONA FINCA')
  selector.focus()
  fireEvent.change(selector, { target: { value: 'Restaurants' } })
  const form = within(await ruleForm())
  return { selector, form, pattern: form.getByRole('textbox', { name: 'Patrón' }) }
}

it('moves the focus to the pattern field when the rule offer opens', async () => {
  const { pattern } = await openTheRuleOfferFromItsSelector()

  expect(document.activeElement).toBe(pattern)
})

it.each([
  ['with Esc', () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' })],
  ['with "Ahora no"', () => fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }))],
  ['after creating the rule', () => fireEvent.click(screen.getByRole('button', { name: 'Crear regla' }))],
])('closes the rule offer %s and returns the focus to the corrected selector', async (_case, close) => {
  const { selector } = await openTheRuleOfferFromItsSelector()

  close()

  await waitFor(() => expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull())
  expect(document.activeElement).toBe(selector)
})

it('keeps the focus in the offer when it asks to replace the category, and Esc closes it', async () => {
  const { form } = await submitRuleThatAlreadyExists(existingRule)

  const replace = await form.findByRole('button', { name: 'Reemplazar' })
  expect(document.activeElement).toBe(replace)
  fireEvent.keyDown(replace, { key: 'Escape' })
  expect(screen.queryByRole('form', { name: 'Crear regla' })).toBeNull()
})

it.each([
  ['the server answers an error', () => Promise.resolve(new Response(null, { status: 500 }))],
  ['the server is unreachable', () => Promise.reject(new TypeError('Failed to fetch'))],
])('stays on the page and shows a message when logging out fails because %s', async (_case, failure) => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) =>
      init?.method === 'DELETE'
        ? failure()
        : Promise.resolve(Response.json(url === '/api/transactions/accuracy' ? { hits: 0, total: 0 } : [])),
    ),
  )
  render(<App />)

  fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

  expect((await screen.findByRole('alert')).textContent).toBe('No se pudo cerrar la sesión')
  expect(window.location.pathname).toBe('/transactions')
})
