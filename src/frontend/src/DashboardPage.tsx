import ChartBoard from './ChartBoard'
import ChartChoice from './ChartChoice'
import ChartOrder from './ChartOrder'
import { ErrorMessage } from './Message'
import { dashboardChartsErrorMessages } from './messages'
import { useDashboardCharts } from './useDashboardCharts'

function DashboardPage() {
  const choice = useDashboardCharts()

  return (
    // The right padding keeps the quick access off the charts.
    <main className="flex flex-col gap-4 pr-8">
      <h1 className="text-2xl font-semibold">Panel de control</h1>
      {choice.error && <ErrorMessage role="alert">{dashboardChartsErrorMessages[choice.error]}</ErrorMessage>}
      {choice.charts && (
        <ChartBoard
          charts={choice.charts}
          customization={
            <>
              <ChartChoice chosen={choice.charts} locked={choice.saving} onChoose={choice.toggle} />
              {choice.charts.length > 0 && <hr className="my-4" />}
              <ChartOrder charts={choice.charts} locked={choice.saving} onReorder={choice.reorder} />
            </>
          }
          pin={{ chosen: choice.charts, locked: choice.saving, onToggle: choice.toggle }}
        />
      )}
    </main>
  )
}

export default DashboardPage
