// The API sends dates as "YYYY-MM-DD": reordering the text avoids time zone shifts.
export function formatDate(date: string) {
  return date.split('-').reverse().join('/')
}

const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

export function formatAmount(amount: number) {
  return euros.format(amount)
}

const percentages = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1 })

// Takes a fraction: 0.5 is 50 %.
export function formatPercentage(fraction: number) {
  return percentages.format(fraction)
}

const signedEuros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' })

// For movements: the sign tells income from expenses without relying on color.
export function formatMovement(amount: number) {
  return signedEuros.format(amount)
}

const monthNames = new Intl.DateTimeFormat('es-ES', { month: 'short', year: 'numeric', timeZone: 'UTC' })

// A month arrives as its first day; formatting in UTC keeps it from moving to the previous month.
export function formatMonth(month: string) {
  return monthNames.format(new Date(month))
}
