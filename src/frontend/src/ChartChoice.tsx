import type { ChartId } from './chartIds'
import { chartNames, codesByName } from './messages'

interface Props {
  chosen: ChartId[]
  locked: boolean
  onChoose: (chart: ChartId) => void
}

// One checkbox for every chart. Locked with aria-disabled, never disabled, which takes the focus away.
function ChartChoice({ chosen, locked, onChoose }: Props) {
  return (
    <fieldset>
      <legend className="sr-only">Gráficos del panel</legend>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {codesByName(chartNames).map((chart) => (
          <label key={chart} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={chosen.includes(chart)}
              aria-disabled={locked}
              onChange={() => !locked && onChoose(chart)}
              className="accent-primary"
            />
            {chartNames[chart]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default ChartChoice
