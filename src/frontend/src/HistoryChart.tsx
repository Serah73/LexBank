import { Bar, BarChart, CartesianGrid, DefaultTooltipContent, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TooltipContentProps } from 'recharts'
import ChartCard from './ChartCard'
import { axisTick, barCursor, gridStroke, legendInBarOrder, tooltipInBarOrder, tooltipStyles } from './chartStyles'

interface Props {
  id: string
  title: string
  months: { name: string; movements: number; out: number; in: number }[]
  format: (value: number) => string
}

// A month shows zero both when nothing was imported and when nothing was chosen: the tooltip says so.
function MonthTooltip(props: TooltipContentProps) {
  const month: Props['months'][number] | undefined = props.payload[0]?.payload
  if (!props.active || month?.movements !== 0) return <DefaultTooltipContent {...props} />
  return (
    <div className="rounded-sm border bg-card p-2.5">
      <p>{month.name}</p>
      <p className="text-muted-foreground">Sin movimientos en este mes</p>
    </div>
  )
}

function HistoryChart({ id, title, months, format }: Props) {
  return (
    <ChartCard id={id} title={title}>
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={months} barGap={2}>
          <CartesianGrid vertical={false} stroke={gridStroke} />
          <XAxis dataKey="name" tick={axisTick} />
          <YAxis width={90} allowDecimals={false} tickFormatter={format} tick={axisTick} />
          <Tooltip
            {...tooltipInBarOrder}
            {...tooltipStyles}
            cursor={barCursor}
            formatter={(value) => format(Number(value))}
            content={MonthTooltip}
          />
          <Legend {...legendInBarOrder} />
          <Bar dataKey="out" name="Sale de la cuenta" fill="var(--expense)" maxBarSize={24} radius={[4, 4, 0, 0]} />
          <Bar dataKey="in" name="Entra en la cuenta" fill="var(--income)" maxBarSize={24} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export default HistoryChart
