import type { ChartId } from './chartIds'

export type FailedRowReason = 'InvalidDate' | 'InvalidAmount' | 'InvalidBalance'

export type Bank = 'Ruralvia' | 'Revolut'

export type Category =
  | 'Interest'
  | 'Salary'
  | 'Savings'
  | 'SavingsWithdrawal'
  | 'Internal'
  | 'Groceries'
  | 'Restaurants'
  | 'Clothing'
  | 'Footwear'
  | 'Jewelry'
  | 'Home'
  | 'Health'
  | 'Transport'
  | 'Travel'
  | 'Pets'
  | 'Cash'
  | 'TransfersOut'
  | 'TransfersIn'
  | 'BizumOut'
  | 'BizumIn'
  | 'Uncategorized'

export type RuleSign = 'Any' | 'Expense' | 'Income'

export interface Rule {
  id: number
  pattern: string
  category: Category
  sign: RuleSign
  priority: number
}

export type StatementError = 'UnsupportedStatement' | 'ProcessingFailed'

export type SignUpError = 'EmailAlreadyRegistered' | 'InvalidEmail' | 'InvalidPassword' | 'SignUpFailed'

export type HistoryLoadError = 'HistoryLoadFailed'

export type DashboardChartsError = 'DashboardChartsLoadFailed' | 'DashboardChartsSaveFailed'

export type CorrectionError = 'CorrectionFailed'

export type RuleError = 'InvalidRulePattern' | 'RuleAlreadyExists' | 'RuleLimitReached' | 'RuleCreationFailed' | 'RuleUpdateFailed'

export type LogInError = 'InvalidCredentials' | 'LogInFailed'

export const logInErrorMessages: Record<LogInError, string> = {
  InvalidCredentials: 'El correo electrónico o la contraseña no son válidos',
  LogInFailed: 'No se pudo iniciar sesión',
}

export const bankNames: Record<Bank, string> = {
  Ruralvia: 'Ruralvía',
  Revolut: 'Revolut',
}

export const categoryNames: Record<Category, string> = {
  Interest: 'Intereses',
  Salary: 'Nómina',
  Savings: 'Ahorro',
  SavingsWithdrawal: 'Salida del ahorro',
  Internal: 'Movimientos internos',
  Groceries: 'Supermercado',
  Restaurants: 'Restaurantes',
  Clothing: 'Ropa',
  Footwear: 'Calzado',
  Jewelry: 'Joyería',
  Home: 'Hogar',
  Health: 'Salud',
  Transport: 'Transporte y vehículo',
  Travel: 'Viajes',
  Pets: 'Mascotas',
  Cash: 'Efectivo',
  TransfersOut: 'Transferencias enviadas',
  TransfersIn: 'Transferencias recibidas',
  BizumOut: 'Bizum enviados',
  BizumIn: 'Bizum recibidos',
  Uncategorized: 'Sin categoría',
}

// Lists with no criterion of their own go by displayed name. "Sin categoría" goes first: it is not a category like the others.
export function compareByName<T extends string>(names: Record<T, string>) {
  return (a: T, b: T) =>
    Number(b === 'Uncategorized') - Number(a === 'Uncategorized') || names[a].localeCompare(names[b], 'es')
}

export function codesByName<T extends string>(names: Record<T, string>) {
  return (Object.keys(names) as T[]).sort(compareByName(names))
}

export const ruleSignNames: Record<RuleSign, string> = {
  Any: 'Movimiento',
  Expense: 'Gasto',
  Income: 'Ingreso',
}

export const ruleSignSymbols: Record<RuleSign, string> = {
  Any: '±',
  Expense: '−',
  Income: '+',
}

// The short form of a rule, for lists: "…" marks the sides where the word may go on.
export function abbreviatePattern(pattern: string) {
  return pattern.replace(/^\*|\*$/g, '…')
}

// A "*" at the start or the end of a pattern relaxes that side of the whole-word match.
export function describeRule({ pattern, sign }: Pick<Rule, 'pattern' | 'sign'>): string {
  const word = pattern.replace(/^\*|\*$/g, '')
  const startsOpen = pattern.startsWith('*')
  const endsOpen = pattern.endsWith('*')
  const match =
    startsOpen && endsOpen
      ? `cuya descripción contiene «${word}»`
      : endsOpen
        ? `con una palabra que empieza por «${word}»`
        : startsOpen
          ? `con una palabra que termina en «${word}»`
          : `con la palabra «${word}»`
  return `${ruleSignNames[sign]} ${match}`
}

export const failedRowMessages: Record<FailedRowReason, string> = {
  InvalidDate: 'Fecha no válida',
  InvalidAmount: 'Importe no válido',
  InvalidBalance: 'Saldo no válido',
}

export const signUpErrorMessages: Record<SignUpError, string> = {
  EmailAlreadyRegistered: 'Ese correo electrónico ya está en uso',
  InvalidEmail: 'El correo electrónico no es válido',
  InvalidPassword: 'La contraseña debe tener entre 8 y 128 caracteres',
  SignUpFailed: 'No se pudo crear la cuenta',
}

export const statementErrorMessages: Record<StatementError, string> = {
  UnsupportedStatement: 'El formato del fichero no es compatible',
  ProcessingFailed: 'No se pudo procesar el fichero',
}

export type ApplyRulesError = 'ApplyRulesFailed' | 'RuleNotApplied' | 'ReloadFailed'

export const applyRulesErrorMessages: Record<ApplyRulesError, string> = {
  ApplyRulesFailed: 'No se pudieron aplicar las reglas',
  RuleNotApplied: 'La regla se guardó, pero no se pudo aplicar: usa «Aplicar reglas»',
  ReloadFailed: 'No se pudieron recargar los movimientos',
}

export function describeAppliedRules(changed: number): string {
  const result = changed === 1 ? 'movimiento cambió' : 'movimientos cambiaron'
  return `Reglas aplicadas: ${changed} ${result} de categoría`
}

// After a rule is saved, no change is the usual case: it reads as a confirmation, not as a failure.
export function describeAppliedAfterRule(changed: number): string {
  return changed === 0
    ? 'Regla guardada: ningún otro movimiento coincide, se aplicará a las próximas importaciones'
    : describeAppliedRules(changed)
}

export type RulesLoadError = 'RulesLoadFailed'

export const rulesLoadErrorMessages: Record<RulesLoadError, string> = {
  RulesLoadFailed: 'No se pudieron cargar las reglas',
}

export const dashboardChartsErrorMessages: Record<DashboardChartsError, string> = {
  DashboardChartsLoadFailed: 'No se pudo cargar la elección de gráficos',
  DashboardChartsSaveFailed: 'No se pudo guardar la elección de gráficos',
}

export const chartNames: Record<ChartId, string> = {
  HistoryAmounts: 'Gasto y ganancia',
  HistoryCounts: 'Número de movimientos',
  SpendingShare: 'Reparto de gastos',
  GainShare: 'Reparto de ganancias',
  SpendingByCategory: 'Gasto por categoría',
  MonthlyBalance: 'Balance mensual',
  MonthlyDifference: 'Superávit o déficit por mes',
  CategoryCount: 'Movimientos por categoría',
}

export const historyLoadErrorMessages: Record<HistoryLoadError, string> = {
  HistoryLoadFailed: 'No se pudo cargar el histórico',
}

export const correctionErrorMessages: Record<CorrectionError, string> = {
  CorrectionFailed: 'No se pudo guardar la categoría',
}

export const ruleErrorMessages: Record<RuleError, string> = {
  InvalidRulePattern: 'El patrón no es válido: necesita una letra o un número, como mucho 100 caracteres y un «*» en cada extremo',
  RuleAlreadyExists: 'Ya existe una regla con ese patrón y ese signo',
  RuleLimitReached: 'Has alcanzado el máximo de reglas',
  RuleCreationFailed: 'No se pudo crear la regla',
  RuleUpdateFailed: 'No se pudo cambiar la categoría de la regla',
}

// 100 % means no misses and 0 % no hits, so rounding never reaches them.
function hitsPercentage(hits: number, total: number) {
  const rounded = Math.round((hits / total) * 100)
  return hits === 0 || hits === total ? rounded : Math.min(Math.max(rounded, 1), 99)
}

export function describeHits(hits: number, total: number) {
  return `${hitsPercentage(hits, total)} % (${hits} de ${total})`
}

export function describeAccuracy(hits: number, total: number) {
  return `Aciertos del motor: ${describeHits(hits, total)}`
}

export function describeTotal(total: number): string {
  return `${total} ${total === 1 ? 'movimiento' : 'movimientos'}`
}

export const logOutFailedMessage = 'No se pudo cerrar la sesión'
