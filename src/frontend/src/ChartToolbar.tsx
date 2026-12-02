import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

interface Panel {
  id: string
  title: string
  // In sight while the panel is closed.
  summary?: ReactNode
  content: ReactNode
}

interface Props {
  // Without movements there is no year to choose.
  year?: string
  years: string[]
  onYear: (year: string) => void
  panels: Panel[]
}

// The year and a button for each panel, in one bar that stays in view. One panel open at a time.
// The content of a closed panel stays mounted, so what was chosen is kept.
function ChartToolbar({ year, years, onYear, panels }: Props) {
  const [open, setOpen] = useState<string | null>(null)

  return (
    <div className="sticky top-0 z-20 flex flex-col gap-3 bg-background py-2">
      <div role="toolbar" aria-label="Controles de los gráficos" className="flex flex-wrap items-center gap-4">
        {year && (
          <label className="flex items-center gap-2 text-sm">
            Año
            <select
              value={year}
              onChange={(event) => onYear(event.target.value)}
              className="rounded-md border border-input bg-card px-2 py-1"
            >
              {years.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        )}
        {panels.map((panel) => (
          <button
            key={panel.id}
            type="button"
            aria-expanded={open === panel.id}
            onClick={() => setOpen(open === panel.id ? null : panel.id)}
            className="flex cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm font-semibold"
          >
            {panel.title}
            <ChevronDown aria-hidden className={`size-4 transition-transform ${open === panel.id ? 'rotate-180' : ''}`} />
          </button>
        ))}
      </div>
      {panels.map((panel) => open !== panel.id && <div key={panel.id}>{panel.summary}</div>)}
      {panels.map((panel) => (
        <Card key={panel.id} hidden={open !== panel.id} className="max-h-[60vh] overflow-auto">
          <CardContent>{panel.content}</CardContent>
        </Card>
      ))}
    </div>
  )
}

export default ChartToolbar
