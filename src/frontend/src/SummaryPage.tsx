import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import CategoryCountChart from './CategoryCountChart'
import CategoryShareChart from './CategoryShareChart'
import ChartNav from './ChartNav'
import MonthlyBalanceChart from './MonthlyBalanceChart'
import MonthlyDifferenceChart from './MonthlyDifferenceChart'
import SpendingByCategoryChart from './SpendingByCategoryChart'
import { ErrorMessage } from './Message'
import { summaryLoadErrorMessages } from './messages'
import type { Category, SummaryLoadError } from './messages'

interface Summary {
  spendingByCategory: { category: Category; amount: number }[]
  byMonth: { month: string; income: number; spending: number; difference: number }[]
  countByCategory: { category: Category; outgoing: number; incoming: number; ownAccounts: boolean }[]
  spendingShare: { category: Category; amount: number }[]
  gainShare: { category: Category; amount: number }[]
}

function isSummary(value: Partial<Summary> | null): value is Summary {
  const lists = [value?.spendingByCategory, value?.byMonth, value?.countByCategory, value?.spendingShare, value?.gainShare]
  return lists.every(Array.isArray)
}

// Any list may be empty on its own: transfers are not counted and own accounts are in no month.
function isEmpty(summary: Summary) {
  return [summary.spendingByCategory, summary.byMonth, summary.countByCategory].every((list) => list.length === 0)
}

// The groups of charts on screen, in the order of the page.
function chartGroups(summary: Summary) {
  return [
    { id: 'group-share', label: 'Reparto', shown: summary.spendingShare.length + summary.gainShare.length > 0 },
    { id: 'group-spending', label: 'Gasto por categoría', shown: summary.spendingByCategory.length > 0 },
    { id: 'group-monthly', label: 'Balance por mes', shown: summary.byMonth.length > 0 },
    { id: 'group-count', label: 'Movimientos por categoría', shown: summary.countByCategory.length > 0 },
  ].filter((group) => group.shown)
}

function SummaryPage() {
  const navigate = useNavigate()
  const [summary, setSummary] = useState<Summary | null>(null)
  const [error, setError] = useState<SummaryLoadError | null>(null)

  useEffect(() => {
    fetch('/api/transactions/summary')
      .then(async (response) => {
        if (response.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        const loaded = response.ok ? await response.json() : null
        if (!isSummary(loaded)) throw new Error('The summary was not loaded')
        setSummary(loaded)
      })
      .catch(() => setError('SummaryLoadFailed'))
  }, [navigate])

  return (
    // The right padding keeps the quick access off the charts.
    <main className="flex flex-col gap-4 pr-8">
      <h1 className="text-2xl font-semibold">Resumen</h1>
      {error && <ErrorMessage role="alert">{summaryLoadErrorMessages[error]}</ErrorMessage>}
      {summary && isEmpty(summary) && (
        <p className="text-sm text-muted-foreground">Todavía no hay movimientos que resumir</p>
      )}
      {summary && !isEmpty(summary) && (
        <>
          <ChartNav groups={chartGroups(summary)} />
          <div id="group-share" className="grid gap-4 xl:grid-cols-2">
            <CategoryShareChart id="spending-share" title="Reparto de gastos" share={summary.spendingShare} />
            <CategoryShareChart id="gain-share" title="Reparto de ganancias" share={summary.gainShare} />
          </div>
          {summary.spendingByCategory.length > 0 && (
            <div id="group-spending">
              <SpendingByCategoryChart spending={summary.spendingByCategory} />
            </div>
          )}
          {/* Both read by month: side by side when the window is wide enough. */}
          {summary.byMonth.length > 0 && (
            <div id="group-monthly" className="grid gap-4 xl:grid-cols-2">
              <MonthlyBalanceChart months={summary.byMonth} />
              <MonthlyDifferenceChart months={summary.byMonth} />
            </div>
          )}
          {summary.countByCategory.length > 0 && (
            <div id="group-count">
              <CategoryCountChart counts={summary.countByCategory} />
            </div>
          )}
        </>
      )}
    </main>
  )
}

export default SummaryPage
