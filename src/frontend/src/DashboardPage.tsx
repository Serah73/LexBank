import ChartBoard from './ChartBoard'
import type { ChartId } from './chartIds'

// What the dashboard shows until the user chooses.
const dashboardCharts: ChartId[] = ['history-amounts', 'history-counts']

function DashboardPage() {
  return (
    // The right padding keeps the quick access off the charts.
    <main className="flex flex-col gap-4 pr-8">
      <h1 className="text-2xl font-semibold">Panel de control</h1>
      <ChartBoard charts={dashboardCharts} />
    </main>
  )
}

export default DashboardPage
