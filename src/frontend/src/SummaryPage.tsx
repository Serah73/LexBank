import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import CategoryCountChart from './CategoryCountChart'
import MonthlyBalanceChart from './MonthlyBalanceChart'
import MonthlyDifferenceChart from './MonthlyDifferenceChart'
import SpendingByCategoryChart from './SpendingByCategoryChart'
import { ErrorMessage } from './Message'
import { summaryLoadErrorMessages } from './messages'
import type { Category, SummaryLoadError } from './messages'

interface Summary {
  spendingByCategory: { category: Category; amount: number }[]
  byMonth: { month: string; income: number; spending: number; difference: number }[]
  countByCategory: { category: Category; outgoing: number; incoming: number }[]
}

function isSummary(value: Partial<Summary> | null): value is Summary {
  return [value?.spendingByCategory, value?.byMonth, value?.countByCategory].every(Array.isArray)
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
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Resumen</h1>
      {error && <ErrorMessage role="alert">{summaryLoadErrorMessages[error]}</ErrorMessage>}
      {summary?.countByCategory.length === 0 && (
        <p className="text-sm text-muted-foreground">Todavía no hay movimientos que resumir</p>
      )}
      {summary && summary.countByCategory.length > 0 && (
        <>
          <SpendingByCategoryChart spending={summary.spendingByCategory} />
          {/* Both read by month: side by side when the window is wide enough. */}
          <div className="grid gap-4 xl:grid-cols-2">
            <MonthlyBalanceChart months={summary.byMonth} />
            <MonthlyDifferenceChart months={summary.byMonth} />
          </div>
          <CategoryCountChart counts={summary.countByCategory} />
        </>
      )}
    </main>
  )
}

export default SummaryPage
