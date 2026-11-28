import { useEffect, useState } from 'react'

interface Props {
  groups: { id: string; label: string }[]
}

// One dot per group of charts, evenly spread along a line on the right edge; its name shows on hover and keyboard focus.
function ChartNav({ groups }: Props) {
  const [current, setCurrent] = useState<string | null>(null)
  const ids = groups.map((group) => group.id).join()

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const inView = entries.find((entry) => entry.isIntersecting)
        if (inView) setCurrent(inView.target.id)
      },
      // Only a line across the middle of the window counts: one group at a time crosses it.
      { rootMargin: '-50% 0px -50% 0px' },
    )
    for (const id of ids.split(',')) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [ids])

  return (
    <nav aria-label="Acceso rápido a los gráficos" className="fixed inset-y-8 right-3 z-10 flex flex-col justify-between">
      {/* From the center of the first dot to the center of the last one. */}
      {groups.length > 1 && <span aria-hidden className="absolute inset-y-3.5 left-1/2 w-0.5 -translate-x-1/2 bg-tint/50" />}
      {groups.map((group) => (
        <button
          key={group.id}
          type="button"
          aria-current={current === group.id}
          onClick={() => document.getElementById(group.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="group relative flex size-7 cursor-pointer items-center justify-center rounded-full"
        >
          <span aria-hidden className="size-3 rounded-full border-2 border-tint bg-background transition-all group-hover:bg-muted group-aria-[current=true]:size-4 group-aria-[current=true]:bg-tint group-aria-[current=true]:ring-4 group-aria-[current=true]:ring-primary" />
          <span className="pointer-events-none invisible absolute right-full mr-3 rounded-md bg-primary px-3 py-1.5 text-sm font-medium whitespace-nowrap text-primary-foreground shadow-lg group-hover:visible group-focus-visible:visible">
            {group.label}
          </span>
        </button>
      ))}
    </nav>
  )
}

export default ChartNav
