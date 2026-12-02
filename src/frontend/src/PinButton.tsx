import { Pin, PinOff } from 'lucide-react'
import type { ChartId } from './chartIds'
import { chartNames } from './messages'

interface Props {
  chart: ChartId
  pinned: boolean
  locked: boolean
  onToggle: (chart: ChartId) => void
}

// Puts a chart on the dashboard or takes it off. Locked with aria-disabled, never disabled, which takes the focus away.
function PinButton({ chart, pinned, locked, onToggle }: Props) {
  const Icon = pinned ? PinOff : Pin

  return (
    <button
      type="button"
      aria-label={`${pinned ? 'Quitar del panel' : 'Añadir al panel'}: ${chartNames[chart]}`}
      aria-disabled={locked}
      onClick={() => onToggle(chart)}
      className="absolute top-3 right-3 z-10 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
    >
      <Icon aria-hidden className="size-4" />
    </button>
  )
}

export default PinButton
