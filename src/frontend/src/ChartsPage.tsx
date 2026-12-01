import ChartBoard from './ChartBoard'
import { ErrorMessage } from './Message'
import { chartNames, codesByName, dashboardChartsErrorMessages } from './messages'
import { useDashboardCharts } from './useDashboardCharts'

function ChartsPage() {
  const choice = useDashboardCharts()

  return (
    // The right padding keeps the quick access off the charts.
    <main className="flex flex-col gap-4 pr-8">
      <h1 className="text-2xl font-semibold">Gráficos</h1>
      {choice.error && <ErrorMessage role="alert">{dashboardChartsErrorMessages[choice.error]}</ErrorMessage>}
      <ChartBoard
        charts={codesByName(chartNames)}
        pin={choice.charts ? { chosen: choice.charts, locked: choice.saving, onToggle: choice.toggle } : undefined}
      />
    </main>
  )
}

export default ChartsPage
