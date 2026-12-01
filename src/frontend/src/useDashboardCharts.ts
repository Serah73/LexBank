import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { chartIds } from './chartIds'
import type { ChartId } from './chartIds'
import type { DashboardChartsError } from './messages'

interface Choice {
  charts: ChartId[]
}

function isChoice(value: Partial<Choice> | null): value is Choice {
  return Array.isArray(value?.charts) && value.charts.every((chart) => chartIds.includes(chart))
}

// The charts the user chose for the dashboard. Null until they are loaded.
export function useDashboardCharts() {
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
  async function toggle(chart: ChartId) {
    if (!charts || saving) return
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

  return { charts, error, saving, toggle }
}
