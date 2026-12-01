import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import ChartBoard from './ChartBoard'
import ChartChoice from './ChartChoice'
import { chartIds } from './chartIds'
import type { ChartId } from './chartIds'
import FiltersPanel from './FiltersPanel'
import { ErrorMessage } from './Message'
import { dashboardChartsErrorMessages } from './messages'
import type { DashboardChartsError } from './messages'

interface Choice {
  charts: ChartId[]
}

function isChoice(value: Partial<Choice> | null): value is Choice {
  return Array.isArray(value?.charts) && value.charts.every((chart) => chartIds.includes(chart))
}

function DashboardPage() {
  const navigate = useNavigate()
  const [charts, setCharts] = useState<ChartId[] | null>(null)
  const [error, setError] = useState<DashboardChartsError | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/dashboard-charts')
      .then(async (response) => {
        if (response.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        const loaded = response.ok ? await response.json() : null
        if (!isChoice(loaded)) throw new Error('The choice of charts was not loaded')
        setCharts(loaded.charts)
      })
      .catch(() => setError('DashboardChartsLoadFailed'))
  }, [navigate])

  // The choice is saved as soon as it changes; until the answer arrives no other change is accepted.
  async function choose(chart: ChartId) {
    if (!charts) return
    const previous = charts
    const next = chartIds.filter((id) => (id === chart ? !previous.includes(id) : previous.includes(id)))
    setCharts(next)
    setSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/dashboard-charts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ charts: next }),
      })
      const saved = response.ok ? await response.json() : null
      if (!isChoice(saved)) throw new Error('The choice of charts was not saved')
      setCharts(saved.charts)
    } catch {
      setCharts(previous)
      setError('DashboardChartsSaveFailed')
    } finally {
      setSaving(false)
    }
  }

  return (
    // The right padding keeps the quick access off the charts.
    <main className="flex flex-col gap-4 pr-8">
      <h1 className="text-2xl font-semibold">Panel de control</h1>
      {error && <ErrorMessage role="alert">{dashboardChartsErrorMessages[error]}</ErrorMessage>}
      {charts && (
        <>
          <FiltersPanel title="Personalizar">
            <ChartChoice chosen={charts} locked={saving} onChoose={choose} />
          </FiltersPanel>
          {charts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay ningún gráfico elegido para el panel</p>
          ) : (
            <ChartBoard charts={charts} />
          )}
        </>
      )}
    </main>
  )
}

export default DashboardPage
