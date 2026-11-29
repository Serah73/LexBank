import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ErrorMessage } from './Message'
import { abbreviatePattern, categoryNames, compareByName, describeRule, ruleSignSymbols, rulesLoadErrorMessages } from './messages'
import type { Rule, RuleSign, RulesLoadError } from './messages'

type ListedRule = Pick<Rule, 'pattern' | 'sign' | 'category'>

const signColors: Record<RuleSign, string> = {
  Any: 'text-muted-foreground',
  Expense: 'text-expense',
  Income: 'text-income',
}

// Short on screen; the whole sentence shows on hover and is what a screen reader says.
function RuleChip({ rule }: { rule: ListedRule }) {
  const sentence = describeRule(rule)
  return (
    <li title={sentence} className="rounded-md border border-input bg-muted px-2 py-0.5">
      <span aria-hidden>
        <span className={signColors[rule.sign]}>{ruleSignSymbols[rule.sign]}</span> {abbreviatePattern(rule.pattern)}
      </span>
      <span className="sr-only">{sentence}</span>
    </li>
  )
}

const signLegend: [RuleSign, string][] = [
  ['Expense', 'gasto'],
  ['Income', 'ingreso'],
  ['Any', 'cualquier movimiento'],
]

const matchLegend = [
  ['bar', 'palabra exacta'],
  ['bar*', 'empieza por'],
  ['*bar', 'termina en'],
  ['*bar*', 'contiene'],
]

// Each entry has its own box, with the symbol apart from its meaning.
function LegendEntry({ symbol, meaning, symbolClassName }: { symbol: string; meaning: string; symbolClassName: string }) {
  return (
    <li className="flex items-center rounded-md border border-input bg-card">
      <span className={`border-r border-input px-2 py-1 font-semibold ${symbolClassName}`}>{symbol}</span>{' '}
      <span className="px-2 py-1 text-muted-foreground">{meaning}</span>
    </li>
  )
}

function RulesLegend() {
  return (
    <ul aria-label="Leyenda" className="flex flex-wrap gap-2 text-sm">
      {signLegend.map(([sign, meaning]) => (
        <LegendEntry key={sign} symbol={ruleSignSymbols[sign]} meaning={meaning} symbolClassName={signColors[sign]} />
      ))}
      {matchLegend.map(([pattern, meaning]) => (
        <LegendEntry key={pattern} symbol={abbreviatePattern(pattern)} meaning={meaning} symbolClassName="text-tint" />
      ))}
    </ul>
  )
}

function RulesPage() {
  const navigate = useNavigate()
  const [rules, setRules] = useState<ListedRule[]>([])
  const [error, setError] = useState<RulesLoadError | null>(null)

  useEffect(() => {
    fetch('/api/rules')
      .then((response) => {
        if (response.status === 401) return null
        if (!response.ok) throw new Error('The rules were not loaded')
        return response.json()
      })
      .then((listed) => {
        if (listed === null) navigate('/login', { replace: true })
        else if (Array.isArray(listed)) setRules(listed)
        else throw new Error('The rules are not a list')
      })
      .catch(() => setError('RulesLoadFailed'))
  }, [navigate])

  const categories = [...new Set(rules.map((rule) => rule.category))].sort(compareByName(categoryNames))

  // As tall as the window less the padding of the layout: only the table scrolls, so the legend stays in sight.
  return (
    <main className="flex h-[calc(100vh-4rem)] flex-col gap-4">
      <h1 className="text-2xl font-semibold">Reglas</h1>
      {error && <ErrorMessage role="alert">{rulesLoadErrorMessages[error]}</ErrorMessage>}
      {categories.length > 0 && (
        <>
          <RulesLegend />
          <Card className="min-h-0 py-0 [&_[data-slot=table-container]]:overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-primary">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="border-r font-semibold tracking-wide text-primary-foreground uppercase">Categoría</TableHead>
                  <TableHead className="font-semibold tracking-wide text-primary-foreground uppercase">
                    Reglas (la primera gana)
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category) => (
                  <TableRow key={category}>
                    <TableHead scope="row" className="border-r py-2 align-top">
                      {categoryNames[category]}
                    </TableHead>
                    <TableCell className="whitespace-normal">
                      <ul className="flex flex-wrap gap-1.5">
                        {rules
                          .filter((rule) => rule.category === category)
                          .map((rule, index) => (
                            <RuleChip key={index} rule={rule} />
                          ))}
                      </ul>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </main>
  )
}

export default RulesPage
