import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartCard from './ChartCard'
import { axisTick, gridStroke, tooltipStyles, zeroLine } from './chartStyles'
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
    <ChartCard id="monthly-difference" title="Superávit o déficit por mes">
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data}>
          <CartesianGrid vertical={false} stroke={gridStroke} />
          <XAxis dataKey="name" tick={axisTick} />
          <YAxis width={90} tickFormatter={formatAmount} tick={axisTick} />
          <ReferenceLine {...zeroLine} />
          <Tooltip
            formatter={(value) => [formatAmount(Number(value)), 'Diferencia']}
            cursor={{ stroke: 'var(--muted-foreground)' }}
            {...tooltipStyles}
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
    </ChartCard>
  )
}

export default MonthlyDifferenceChart
