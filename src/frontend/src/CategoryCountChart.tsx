import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent } from '@/components/ui/card'
import { categoryNames } from './messages'
import type { Category } from './messages'

interface Props {
  counts: { category: Category; outgoing: number; incoming: number }[]
}

// "Salidas" and "Entradas", not spending and income: a refund comes in but is not income.
function CategoryCountChart({ counts }: Props) {
  const data = counts.map((c) => ({ ...c, name: categoryNames[c.category] }))

  return (
    <section aria-labelledby="count-by-category">
      <Card>
        <CardContent>
          <h2 id="count-by-category" className="mb-4 font-medium">
            Movimientos por categoría
          </h2>
          {/* A fixed height per bar keeps them readable with any number of categories. */}
          <ResponsiveContainer width="100%" height={80 + data.length * 32}>
            <BarChart data={data} layout="vertical">
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={220} interval={0} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <Tooltip
                cursor={{ fill: 'var(--muted)' }}
                contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)' }}
                itemStyle={{ color: 'var(--foreground)' }}
              />
              <Legend formatter={(value) => <span className="text-foreground">{value}</span>} />
              {/* The stroke in the card color leaves a gap between the two segments. */}
              <Bar dataKey="outgoing" name="Salidas" stackId="count" fill="var(--outgoing)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
              <Bar dataKey="incoming" name="Entradas" stackId="count" fill="var(--incoming)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </section>
  )
}

export default CategoryCountChart
