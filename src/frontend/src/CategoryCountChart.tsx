import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartCard from './ChartCard'
import { axisTick, barCursor, gridStroke, legendInBarOrder, tooltipInBarOrder, tooltipStyles } from './chartStyles'
import { categoryNames, compareByName } from './messages'
import type { Category } from './messages'

interface Props {
  counts: { category: Category; outgoing: number; incoming: number; ownAccounts: boolean }[]
}

// Money leaving or entering the account, not spending and income: a refund comes in but is not income.
function CategoryCountChart({ counts }: Props) {
  // Own accounts have their own series; the empty ones stay out of the tooltip.
  const order = compareByName(categoryNames)
  const data = [...counts]
    .sort((a, b) => order(a.category, b.category))
    .map(({ category, outgoing, incoming, ownAccounts }) => ({
      name: categoryNames[category],
      ...(ownAccounts ? { ownOutgoing: outgoing, ownIncoming: incoming } : { outgoing, incoming }),
    }))

  return (
    <ChartCard id="count-by-category" title="Movimientos por categoría" subtitle="Número de movimientos según si el dinero sale o entra en la cuenta del extracto">
      {/* A fixed height per bar keeps them readable with any number of categories. */}
      <ResponsiveContainer width="100%" height={80 + data.length * 32}>
        <BarChart data={data} layout="vertical">
          <CartesianGrid horizontal={false} stroke={gridStroke} />
          <XAxis type="number" allowDecimals={false} tick={axisTick} />
          <YAxis type="category" dataKey="name" width={220} interval={0} tick={axisTick} />
          <Tooltip
            {...tooltipInBarOrder}
            cursor={barCursor}
            {...tooltipStyles}
          />
          <Legend {...legendInBarOrder} />
          {/* The stroke in the card color leaves a gap between the two segments. */}
          <Bar dataKey="outgoing" name="Sale de la cuenta" stackId="count" fill="var(--expense)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
          <Bar dataKey="incoming" name="Entra en la cuenta" stackId="count" fill="var(--income)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
          <Bar dataKey="ownOutgoing" name="Sale de la cuenta (entre cuentas propias)" stackId="count" fill="var(--own-outgoing)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
          <Bar dataKey="ownIncoming" name="Entra en la cuenta (entre cuentas propias)" stackId="count" fill="var(--own-incoming)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export default CategoryCountChart
