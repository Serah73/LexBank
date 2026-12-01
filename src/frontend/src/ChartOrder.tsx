import { useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import type { ChartId } from './chartIds'
import { chartNames } from './messages'

interface Props {
  charts: ChartId[]
  locked: boolean
  onReorder: (charts: ChartId[]) => void
}

// The chart at `from` goes to the place of the one at `to`, and the ones in between make room.
function moved(charts: ChartId[], from: number, to: number) {
  const next = [...charts]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

const buttonClassName =
  'cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-40'

// The charts of the dashboard in the order they are shown, moved by dragging a row or with its buttons.
// Locked with aria-disabled, never disabled, which takes the focus away.
function ChartOrder({ charts, locked, onReorder }: Props) {
  const [dragged, setDragged] = useState<number | null>(null)

  function move(from: number, to: number) {
    if (locked || from === to || to < 0 || to >= charts.length) return
    onReorder(moved(charts, from, to))
  }

  if (charts.length === 0) return null

  return (
    <div>
      <h3 className="mb-3 text-lg font-medium">Orden en el panel</h3>
      <ul aria-label="Orden de los gráficos" className="flex flex-col gap-1">
        {charts.map((chart, index) => (
          <li
            key={chart}
            draggable={!locked}
            onDragStart={() => setDragged(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (dragged !== null) move(dragged, index)
              setDragged(null)
            }}
            onDragEnd={() => setDragged(null)}
            className="flex items-center gap-2 rounded-md border bg-card px-2 py-1 text-sm"
          >
            <GripVertical aria-hidden className="size-4 cursor-grab text-muted-foreground" />
            <span className="flex-1">{chartNames[chart]}</span>
            <button
              type="button"
              aria-label={`Subir: ${chartNames[chart]}`}
              aria-disabled={locked || index === 0}
              onClick={() => move(index, index - 1)}
              className={buttonClassName}
            >
              <ArrowUp aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Bajar: ${chartNames[chart]}`}
              aria-disabled={locked || index === charts.length - 1}
              onClick={() => move(index, index + 1)}
              className={buttonClassName}
            >
              <ArrowDown aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default ChartOrder
