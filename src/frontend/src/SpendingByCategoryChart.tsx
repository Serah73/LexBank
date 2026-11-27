import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent } from '@/components/ui/card'
import { formatAmount } from './format'
import { categoryNames } from './messages'
import type { Category } from './messages'

interface Props {
  spending: { category: Category; amount: number }[]
}

// Spending rises above the zero line; a category refunded beyond its spending falls below it.
function SpendingByCategoryChart({ spending }: Props) {
  const data = spending.map(({ category, amount }) => ({
    name: categoryNames[category],
    amount,
    fill: amount < 0 ? 'var(--income)' : 'var(--expense)',
  }))

  return (
    <section aria-labelledby="spending-by-category">
      <Card>
        <CardContent>
          <h2 id="spending-by-category" className="mb-4 font-medium">
            Gasto por categoría
          </h2>
          <ResponsiveContainer width="100%" height={420}>
            <BarChart data={data}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" interval={0} angle={-45} textAnchor="end" height={150} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <YAxis width={90} tickFormatter={formatAmount} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <ReferenceLine y={0} stroke="var(--foreground)" />
              <Tooltip
                formatter={(value) => [formatAmount(Number(value)), 'Gasto neto']}
                cursor={{ fill: 'var(--muted)' }}
                contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)' }}
                itemStyle={{ color: 'var(--foreground)' }}
              />
              <Bar dataKey="amount" maxBarSize={32} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </section>
  )
}

export default SpendingByCategoryChart
