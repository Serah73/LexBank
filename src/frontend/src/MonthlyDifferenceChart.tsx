import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent } from '@/components/ui/card'
import { formatAmount, formatMonth } from './format'

interface Props {
  months: { month: string; difference: number }[]
}

function signColor(difference: number) {
  return difference < 0 ? 'var(--expense)' : 'var(--income)'
}

// Above the zero line there is a surplus; below it, a deficit.
function MonthlyDifferenceChart({ months }: Props) {
  const data = months.map(({ month, difference }) => ({ name: formatMonth(month), difference }))

  return (
    <section aria-labelledby="monthly-difference">
      <Card>
        <CardContent>
          <h2 id="monthly-difference" className="mb-4 font-medium">
            Superávit o déficit por mes
          </h2>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={data}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <YAxis width={90} tickFormatter={formatAmount} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <ReferenceLine y={0} stroke="var(--foreground)" />
              <Tooltip
                formatter={(value) => [formatAmount(Number(value)), 'Diferencia']}
                cursor={{ stroke: 'var(--muted-foreground)' }}
                contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)' }}
                itemStyle={{ color: 'var(--foreground)' }}
              />
              {/* Neutral: the difference is neither income nor spending. */}
              <Line
                dataKey="difference"
                stroke="var(--foreground)"
                strokeWidth={2}
                dot={({ cx, cy, payload }) => (
                  <circle key={payload.name} cx={cx} cy={cy} r={5} fill={signColor(payload.difference)} />
                )}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </section>
  )
}

export default MonthlyDifferenceChart
