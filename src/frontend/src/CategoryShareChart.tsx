import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import ChartCard from './ChartCard'
import { tooltipStyles } from './chartStyles'
import { formatAmount, formatPercentage } from './format'
import { categoryNames } from './messages'
import type { Category } from './messages'

interface Props {
  id: string
  title: string
  share: { category: Category; amount: number }[]
}

const colors = 7

// Largest first. Beyond one more sector than there are colors, the smallest ones share a gray one.
function toSectors(share: Props['share']) {
  const sorted = share
    .map(({ category, amount }) => ({ name: categoryNames[category], amount }))
    .sort((a, b) => b.amount - a.amount)
  const shown = sorted.length > colors + 1 ? sorted.slice(0, colors) : sorted
  const sectors = shown.map((sector, index) => ({ ...sector, fill: index < colors ? `var(--share-${index + 1})` : 'var(--share-rest)' }))
  const grouped = sorted.slice(shown.length)
  if (grouped.length === 0) return sectors
  return [...sectors, { name: 'Resto de categorías', amount: sum(grouped), fill: 'var(--share-rest)' }]
}

function sum(sectors: { amount: number }[]) {
  return sectors.reduce((total, sector) => total + sector.amount, 0)
}

function CategoryShareChart({ id, title, share }: Props) {
  const data = toSectors(share)
  const total = sum(data)
  if (data.length === 0) return null

  return (
    <ChartCard id={id} title={title}>
      <div className="relative">
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Tooltip
              formatter={(value) => formatAmount(Number(value))}
              {...tooltipStyles}
            />
            {/* The stroke in the card color leaves a gap between sectors. */}
            <Pie data={data} dataKey="amount" innerRadius={80} outerRadius={120} stroke="var(--card)" strokeWidth={2} />
          </PieChart>
        </ResponsiveContainer>
        {/* Over the hole of the ring, without stealing the hover of the sectors. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm text-muted-foreground">Total</span>
          <output aria-label="Total" className="text-xl font-semibold">
            {formatAmount(total)}
          </output>
        </div>
      </div>
      <ul className="mt-4 flex flex-col gap-1 text-sm">
        {data.map((sector) => (
          <li key={sector.name} className="flex items-center gap-2">
            <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: sector.fill }} />
            <span className="flex-1">{sector.name}</span>
            <span className="tabular-nums">{formatAmount(sector.amount)}</span>
            <span className="w-16 text-right text-muted-foreground tabular-nums">
              {formatPercentage(sector.amount / total)}
            </span>
          </li>
        ))}
      </ul>
    </ChartCard>
  )
}

export default CategoryShareChart
