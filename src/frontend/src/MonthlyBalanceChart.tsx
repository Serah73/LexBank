import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartCard from './ChartCard'
import { axisTick, barCursor, gridStroke, legendInBarOrder, tooltipInBarOrder, tooltipStyles, zeroLine } from './chartStyles'
import { formatAmount, formatMonth } from './format'

interface Props {
  months: { month: string; income: number; spending: number }[]
}

function MonthlyBalanceChart({ months }: Props) {
  const data = months.map((m) => ({ ...m, name: formatMonth(m.month) }))

  return (
    <ChartCard id="monthly-balance" title="Balance mensual">
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={data} barGap={2}>
          <CartesianGrid vertical={false} stroke={gridStroke} />
          <XAxis dataKey="name" tick={axisTick} />
          <YAxis width={90} tickFormatter={formatAmount} tick={axisTick} />
          <ReferenceLine {...zeroLine} />
          <Tooltip
            {...tooltipInBarOrder}
            formatter={(value) => formatAmount(Number(value))}
            cursor={barCursor}
            {...tooltipStyles}
          />
          <Legend {...legendInBarOrder} />
          <Bar dataKey="income" name="Ingresos" fill="var(--income)" maxBarSize={32} radius={[4, 4, 0, 0]} />
          <Bar dataKey="spending" name="Gastos" fill="var(--expense)" maxBarSize={32} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export default MonthlyBalanceChart
