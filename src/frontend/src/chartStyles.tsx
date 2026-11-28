// The look shared by the charts: spread these on the Recharts elements.
export const axisTick = { fill: 'var(--muted-foreground)', fontSize: 12 }

export const gridStroke = 'var(--border)'

export const zeroLine = { y: 0, stroke: 'var(--foreground)' }

export const barCursor = { fill: 'var(--muted)' }

export const tooltipStyles = {
  contentStyle: { background: 'var(--card)', borderColor: 'var(--border)' },
  itemStyle: { color: 'var(--foreground)' },
}

// Recharts sorts legends and tooltips alphabetically: these keep the order of the bars.
export const tooltipInBarOrder = { itemSorter: () => 0 }

export const legendInBarOrder = {
  itemSorter: null,
  formatter: (value: string) => <span className="text-foreground">{value}</span>,
}
