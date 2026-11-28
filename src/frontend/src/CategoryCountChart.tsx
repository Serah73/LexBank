import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent } from '@/components/ui/card'
import { categoryNames } from './messages'
import type { Category } from './messages'

interface Props {
  counts: { category: Category; outgoing: number; incoming: number; ownAccounts: boolean }[]
}

// Money leaving or entering the account, not spending and income: a refund comes in but is not income.
function CategoryCountChart({ counts }: Props) {
  // Own accounts have their own series; the empty ones stay out of the tooltip.
  const data = counts.map(({ category, outgoing, incoming, ownAccounts }) => ({
    name: categoryNames[category],
    ...(ownAccounts ? { ownOutgoing: outgoing, ownIncoming: incoming } : { outgoing, incoming }),
  }))

  return (
    <section aria-labelledby="count-by-category">
      <Card>
        <CardContent>
          <h2 id="count-by-category" className="font-medium">
            Movimientos por categoría
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Número de movimientos según si el dinero sale o entra en la cuenta del extracto
          </p>
          {/* A fixed height per bar keeps them readable with any number of categories. */}
          <ResponsiveContainer width="100%" height={80 + data.length * 32}>
            <BarChart data={data} layout="vertical">
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={220} interval={0} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <Tooltip
                // Not alphabetical: the same order as the bars, like the legend.
                itemSorter={() => 0}
                cursor={{ fill: 'var(--muted)' }}
                contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)' }}
                itemStyle={{ color: 'var(--foreground)' }}
              />
              <Legend itemSorter={null} formatter={(value) => <span className="text-foreground">{value}</span>} />
              {/* The stroke in the card color leaves a gap between the two segments. */}
              <Bar dataKey="outgoing" name="Sale de la cuenta" stackId="count" fill="var(--expense)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
              <Bar dataKey="incoming" name="Entra en la cuenta" stackId="count" fill="var(--income)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
              <Bar dataKey="ownOutgoing" name="Sale de la cuenta (entre cuentas propias)" stackId="count" fill="var(--own-outgoing)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
              <Bar dataKey="ownIncoming" name="Entra en la cuenta (entre cuentas propias)" stackId="count" fill="var(--own-incoming)" stroke="var(--card)" strokeWidth={2} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </section>
  )
}

export default CategoryCountChart
