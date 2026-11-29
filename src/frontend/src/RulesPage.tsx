import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { ErrorMessage } from './Message'
import { categoryNames, describeRule, rulesLoadErrorMessages } from './messages'
import type { Rule, RulesLoadError } from './messages'

type ListedRule = Pick<Rule, 'pattern' | 'sign' | 'category'>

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

  const categories = [...new Set(rules.map((rule) => rule.category))].sort((a, b) =>
    categoryNames[a].localeCompare(categoryNames[b], 'es'),
  )

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Reglas</h1>
      {error && <ErrorMessage role="alert">{rulesLoadErrorMessages[error]}</ErrorMessage>}
      {categories.map((category) => (
        <section key={category} aria-labelledby={`rules-${category}`}>
          <Card>
            <h2 id={`rules-${category}`} className="px-4 text-lg font-semibold">
              {categoryNames[category]}
            </h2>
            <Table>
              <TableBody>
                {rules
                  .filter((rule) => rule.category === category)
                  .map((rule, index) => (
                    <TableRow key={index}>
                      <TableCell className="whitespace-normal">{describeRule(rule)}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </Card>
        </section>
      ))}
    </main>
  )
}

export default RulesPage
