import ChartBoard from './ChartBoard'
import { chartIds } from './chartIds'
import { ErrorMessage } from './Message'
import { dashboardChartsErrorMessages } from './messages'
import { useDashboardCharts } from './useDashboardCharts'

function ChartsPage() {
  const choice = useDashboardCharts()

  return (
    // The right padding keeps the quick access off the charts.
    <main className="flex flex-col gap-4 pr-8">
      <h1 className="text-2xl font-semibold">Gráficos</h1>
      {choice.error && <ErrorMessage role="alert">{dashboardChartsErrorMessages[choice.error]}</ErrorMessage>}
      <ChartBoard
        charts={[...chartIds]}
        pin={choice.charts ? { chosen: choice.charts, locked: choice.saving, onToggle: choice.toggle } : undefined}
      />
    </main>
  )
}

export default ChartsPage
