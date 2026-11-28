import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent } from '@/components/ui/card'
import { formatAmount, formatMonth } from './format'

interface Props {
  months: { month: string; income: number; spending: number }[]
}

function MonthlyBalanceChart({ months }: Props) {
  const data = months.map((m) => ({ ...m, name: formatMonth(m.month) }))

  return (
    <section aria-labelledby="monthly-balance">
      <Card>
        <CardContent>
          <h2 id="monthly-balance" className="mb-4 font-medium">
            Balance mensual
          </h2>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={data} barGap={2}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <YAxis width={90} tickFormatter={formatAmount} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <ReferenceLine y={0} stroke="var(--foreground)" />
              <Tooltip
                // Not alphabetical: the same order as the bars, like the legend.
                itemSorter={() => 0}
                formatter={(value) => formatAmount(Number(value))}
                cursor={{ fill: 'var(--muted)' }}
                contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)' }}
                itemStyle={{ color: 'var(--foreground)' }}
              />
              <Legend itemSorter={null} formatter={(value) => <span className="text-foreground">{value}</span>} />
              <Bar dataKey="income" name="Ingresos" fill="var(--income)" maxBarSize={32} radius={[4, 4, 0, 0]} />
              <Bar dataKey="spending" name="Gastos" fill="var(--expense)" maxBarSize={32} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </section>
  )
}

export default MonthlyBalanceChart
