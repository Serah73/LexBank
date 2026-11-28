import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

// Closed at first, so the figures are in sight. The content stays mounted while closed.
function FiltersPanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <Card>
      <CardContent>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full cursor-pointer items-center justify-between text-lg font-semibold"
        >
          Filtros
          <ChevronDown aria-hidden className={`size-5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <div hidden={!open}>
          <hr className="my-4" />
          {children}
        </div>
      </CardContent>
    </Card>
  )
}

export default FiltersPanel
