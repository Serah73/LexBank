import ChartBoard from './ChartBoard'
import { chartIds } from './chartIds'

function ChartsPage() {
  return (
    // The right padding keeps the quick access off the charts.
    <main className="flex flex-col gap-4 pr-8">
      <h1 className="text-2xl font-semibold">Gráficos</h1>
      <ChartBoard charts={[...chartIds]} />
    </main>
  )
}

export default ChartsPage
