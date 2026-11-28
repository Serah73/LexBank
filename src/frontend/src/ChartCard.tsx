import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'

interface Props {
  id: string
  title: string
  subtitle?: string
  children: ReactNode
}

// A section named after its title: how a chart is told apart from the others.
function ChartCard({ id, title, subtitle, children }: Props) {
  return (
    <section aria-labelledby={id}>
      <Card>
        <CardContent>
          <h2 id={id} className={subtitle ? 'font-medium' : 'mb-4 font-medium'}>
            {title}
          </h2>
          {subtitle && <p className="mb-4 text-sm text-muted-foreground">{subtitle}</p>}
          {children}
        </CardContent>
      </Card>
    </section>
  )
}

export default ChartCard
