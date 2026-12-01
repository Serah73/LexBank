import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Card, CardContent } from '@/components/ui/card'
import CategoryCountChart from './CategoryCountChart'
import CategoryShareChart from './CategoryShareChart'
import { countByCategory, monthlyBalance, shares, spendingByCategory } from './chartData'
import type { ChartId } from './chartIds'
import ChartNav from './ChartNav'
import FilterSummary from './FilterSummary'
import FiltersPanel from './FiltersPanel'
import { formatAmount } from './format'
import HistoryChart from './HistoryChart'
import HistoryFilter from './HistoryFilter'
import { addUp, monthsOf } from './historyTotals'
import type { MonthlyMovement } from './historyTotals'
import { ErrorMessage } from './Message'
import { bankNames, categoryNames, historyLoadErrorMessages } from './messages'
import type { Bank, Category, HistoryLoadError } from './messages'
import MonthlyBalanceChart from './MonthlyBalanceChart'
import MonthlyDifferenceChart from './MonthlyDifferenceChart'
import SpendingByCategoryChart from './SpendingByCategoryChart'

interface History {
  months: MonthlyMovement[]
}

function isHistory(value: Partial<History> | null): value is History {
  return Array.isArray(value?.months)
}

const allBanks = Object.keys(bankNames) as Bank[]

// A preference of this page: internal movements are rarely what one wants to follow.
// Savings stay chosen on purpose, although the charts also treat them as moves between own accounts.
const initialCategories: Category[] = (Object.keys(categoryNames) as Category[]).filter((category) => category !== 'Internal')

// The groups of charts, in the order of the page; each one is a wrapper the quick access scrolls to.
const groups: { id: string; label: string; className: string; charts: ChartId[] }[] = [
  { id: 'group-history', label: 'Evolución del año', className: 'flex flex-col gap-4', charts: ['history-amounts', 'history-counts'] },
  { id: 'group-share', label: 'Reparto', className: 'grid gap-4 xl:grid-cols-2', charts: ['spending-share', 'gain-share'] },
  { id: 'group-spending', label: 'Gasto por categoría', className: '', charts: ['spending-by-category'] },
  // Both read by month: side by side when the window is wide enough.
  { id: 'group-monthly', label: 'Balance por mes', className: 'grid gap-4 xl:grid-cols-2', charts: ['monthly-balance', 'monthly-difference'] },
  { id: 'group-count', label: 'Movimientos por categoría', className: '', charts: ['category-count'] },
]

function YearTotals({ rows }: { rows: MonthlyMovement[] }) {
  const total = addUp(rows)
  const figures = [
    ['Gasto total', formatAmount(total.outgoing)],
    ['Ganancia total', formatAmount(total.incoming)],
    ['Total de movimientos', String(total.outgoingCount + total.incomingCount)],
  ]

  return (
    <div className="grid grid-cols-3 gap-4">
      {figures.map(([label, value]) => (
        <Card key={label}>
          <CardContent className="flex flex-col gap-1">
            <span aria-hidden className="text-sm text-muted-foreground">
              {label}
            </span>
            <output aria-label={label} className="text-xl font-semibold tabular-nums">
              {value}
            </output>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// The year, the filters, the totals and the given charts, all computed from the same movements of the year.
function ChartBoard({ charts }: { charts: ChartId[] }) {
  const navigate = useNavigate()
  const [history, setHistory] = useState<History | null>(null)
  const [error, setError] = useState<HistoryLoadError | null>(null)
  const [chosenYear, setChosenYear] = useState<string | null>(null)
  const [categories, setCategories] = useState(initialCategories)
  const [banks, setBanks] = useState(allBanks)

  useEffect(() => {
    fetch('/api/transactions/history')
      .then(async (response) => {
        if (response.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        const loaded = response.ok ? await response.json() : null
        if (!isHistory(loaded)) throw new Error('The history was not loaded')
        setHistory(loaded)
      })
      .catch(() => setError('HistoryLoadFailed'))
  }, [navigate])

  // The most recent year first; it is the one shown until the user picks another.
  const years = [...new Set(history?.months.map((m) => m.month.slice(0, 4)))].sort().reverse()
  const year = chosenYear ?? years[0]
  const rows =
    history?.months.filter(
      (m) => m.month.startsWith(year ?? '') && categories.includes(m.category) && banks.includes(m.bank),
    ) ?? []

  const months = monthsOf(year ?? '', rows).map((m) => ({ ...m, movements: m.outgoingCount + m.incomingCount }))
  const share = shares(rows)
  const spending = spendingByCategory(rows)
  const balance = monthlyBalance(rows)
  const counts = countByCategory(rows)
  const chart: Record<ChartId, { shown: boolean; element: ReactNode }> = {
    'history-amounts': {
      shown: true,
      element: (
        <HistoryChart
          id="history-amounts"
          title="Gasto y ganancia"
          months={months.map((m) => ({ name: m.name, movements: m.movements, out: m.outgoing, in: m.incoming }))}
          format={formatAmount}
        />
      ),
    },
    'history-counts': {
      shown: true,
      element: (
        <HistoryChart
          id="history-counts"
          title="Número de movimientos"
          months={months.map((m) => ({ name: m.name, movements: m.movements, out: m.outgoingCount, in: m.incomingCount }))}
          format={String}
        />
      ),
    },
    'spending-share': {
      shown: share.spending.length > 0,
      element: <CategoryShareChart id="spending-share" title="Reparto de gastos" share={share.spending} />,
    },
    'gain-share': {
      shown: share.gain.length > 0,
      element: <CategoryShareChart id="gain-share" title="Reparto de ganancias" share={share.gain} />,
    },
    'spending-by-category': { shown: spending.length > 0, element: <SpendingByCategoryChart spending={spending} /> },
    'monthly-balance': { shown: balance.length > 0, element: <MonthlyBalanceChart months={balance} /> },
    'monthly-difference': { shown: balance.length > 0, element: <MonthlyDifferenceChart months={balance} /> },
    'category-count': { shown: counts.length > 0, element: <CategoryCountChart counts={counts} /> },
  }
  const shownGroups = groups
    .map((group) => ({ ...group, charts: group.charts.filter((id) => charts.includes(id) && chart[id].shown) }))
    .filter((group) => group.charts.length > 0)

  return (
    <>
      {error && <ErrorMessage role="alert">{historyLoadErrorMessages[error]}</ErrorMessage>}
      {history?.months.length === 0 && (
        <p className="text-sm text-muted-foreground">Todavía no hay movimientos en el histórico</p>
      )}
      {year && (
        <>
          <label className="flex items-center gap-2 self-start text-sm">
            Año
            <select
              value={year}
              onChange={(event) => setChosenYear(event.target.value)}
              className="rounded-md border border-input bg-card px-2 py-1"
            >
              {years.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <FiltersPanel
            summary={
              <FilterSummary
                groups={[
                  { names: categoryNames, chosen: categories, plural: 'categorías', none: 'Ninguna categoría' },
                  { names: bankNames, chosen: banks, plural: 'bancos', none: 'Ningún banco' },
                ]}
              />
            }
          >
            <HistoryFilter
              title="Categorías"
              allLabel="Todas"
              noneLabel="Ninguna"
              names={categoryNames}
              chosen={categories}
              onChange={setCategories}
              className="grid grid-cols-2 gap-2 lg:grid-cols-4"
            />
            <hr className="my-4" />
            <HistoryFilter
              title="Bancos"
              allLabel="Todos"
              noneLabel="Ninguno"
              names={bankNames}
              chosen={banks}
              onChange={setBanks}
              className="flex gap-6"
            />
          </FiltersPanel>
          <YearTotals rows={rows} />
          {shownGroups.length > 1 && <ChartNav groups={shownGroups} />}
          {shownGroups.map((group) => (
            <div key={group.id} id={group.id} className={group.className}>
              {group.charts.map((id) => (
                <div key={id} className="contents">
                  {chart[id].element}
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </>
  )
}

export default ChartBoard
