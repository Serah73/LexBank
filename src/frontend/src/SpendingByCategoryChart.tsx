import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartCard from './ChartCard'
import { axisTick, barCursor, gridStroke, tooltipStyles, zeroLine } from './chartStyles'
import { formatAmount } from './format'
import { categoryNames, compareByName } from './messages'
import type { Category } from './messages'

interface Props {
  spending: { category: Category; amount: number }[]
}

// Spending rises above the zero line; a category refunded beyond its spending falls below it.
function SpendingByCategoryChart({ spending }: Props) {
  const order = compareByName(categoryNames)
  const data = [...spending]
    .sort((a, b) => order(a.category, b.category))
    .map(({ category, amount }) => ({
      name: categoryNames[category],
      amount,
      fill: amount < 0 ? 'var(--income)' : 'var(--expense)',
    }))

  return (
    <ChartCard id="spending-by-category" title="Gasto por categoría">
      <ResponsiveContainer width="100%" height={420}>
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke={gridStroke} />
          <XAxis dataKey="name" interval={0} angle={-45} textAnchor="end" height={150} tick={axisTick} />
          <YAxis width={90} tickFormatter={formatAmount} tick={axisTick} />
          <ReferenceLine {...zeroLine} />
          <Tooltip
            formatter={(value) => [formatAmount(Number(value)), 'Gasto neto']}
            cursor={barCursor}
            {...tooltipStyles}
          />
          <Bar dataKey="amount" maxBarSize={32} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export default SpendingByCategoryChart
