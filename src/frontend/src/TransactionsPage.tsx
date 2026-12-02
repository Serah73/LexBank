import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatMovement } from './format'
import { applyRulesErrorMessages, bankNames, compareByName, correctionErrorMessages, describeAccuracy, describeAppliedAfterRule, describeAppliedRules, describeHits, describeRule, describeTotal } from './messages'
import type { ApplyRulesError, Bank, Category, CorrectionError, Rule } from './messages'
import CategorySelect from './CategorySelect'
import ImportDialog from './ImportDialog'
import { ErrorMessage, SuccessMessage } from './Message'
import RuleOfferForm from './RuleOfferForm'
import type { RuleOffer } from './RuleOfferForm'

interface Transaction {
  id: number
  date: string
  description: string
  amount: number
  balance: number
  bank: Bank
  category: Category
  rule: Rule | null
  corrected: boolean
}

interface Hits {
  hits: number
  total: number
}

interface Accuracy extends Hits {
  byBank?: (Hits & { bank: Bank })[]
}

// The rows the last action added or changed, with the word that says which.
interface Marks {
  label: 'Nueva' | 'Actualizada'
  ids: number[]
}

// What an application of the rules says once it ends, according to what started it.
interface AfterApplying {
  describe: (changed: number) => string
  failure: ApplyRulesError
}

const fromButton: AfterApplying = { describe: describeAppliedRules, failure: 'ApplyRulesFailed' }
const afterRule: AfterApplying = { describe: describeAppliedAfterRule, failure: 'RuleNotApplied' }

const noMarks: Marks = { label: 'Actualizada', ids: [] }

// Resolves to null when there is no session (the API answers 401).
async function fetchStoredTransactions(): Promise<Transaction[] | null> {
  const response = await fetch('/api/transactions')
  if (response.status === 401) return null
  const stored = response.ok ? await response.json() : null
  if (!Array.isArray(stored)) throw new Error('The transactions were not loaded')
  return stored
}

// Returns null when the value is not an accuracy.
function toAccuracy(value: Partial<Accuracy> | null | undefined): Accuracy | null {
  return Number.isInteger(value?.hits) && Number.isInteger(value?.total) ? (value as Accuracy) : null
}

async function fetchAccuracy(): Promise<Accuracy | null> {
  const response = await fetch('/api/transactions/accuracy')
  return toAccuracy(response.ok ? await response.json() : null)
}

// Only a drawing of the figure written next to it, so it is hidden from screen readers.
function HitsBar({ hits, total, className = 'h-2' }: Hits & { className?: string }) {
  return (
    <div aria-hidden="true" className={`overflow-hidden rounded-full bg-muted ${className}`}>
      <div className="h-full rounded-full bg-tint" style={{ width: `${(hits / total) * 100}%` }} />
    </div>
  )
}

function BankAccuracyTable({ banks }: { banks: NonNullable<Accuracy['byBank']> }) {
  return (
    <Table>
      <TableCaption className="mt-0 mb-2 [caption-side:top] text-left text-base font-semibold text-foreground">
        Por banco
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Banco</TableHead>
          <TableHead className="text-right">Aciertos</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...banks]
          .sort((a, b) => compareByName(bankNames)(a.bank, b.bank))
          .map((group) => (
            <TableRow key={group.bank}>
              <TableCell className="font-medium">{bankNames[group.bank]}</TableCell>
              <TableCell className="w-3/5 text-right tabular-nums">
                {describeHits(group.hits, group.total)}
                <HitsBar hits={group.hits} total={group.total} className="mt-1.5 h-1.5" />
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  )
}

function TransactionsPage() {
  const navigate = useNavigate()
  // Null until the stored list arrives, so that no total is shown before knowing it.
  const [transactions, setTransactions] = useState<Transaction[] | null>(null)
  const [offer, setOffer] = useState<{ id: number } & RuleOffer | null>(null)
  const [correctionError, setCorrectionError] = useState<CorrectionError | null>(null)

  const [applied, setApplied] = useState<string | null>(null)
  const [marks, setMarks] = useState<Marks>(noMarks)
  const [applyError, setApplyError] = useState<ApplyRulesError | null>(null)

  const [accuracy, setAccuracy] = useState<Accuracy | null>(null)

  // One action at a time: a correction, an import or an application of the rules, until what it changed is on screen.
  // So no answer can arrive after the one of a later action.
  const [busy, setBusy] = useState(false)

  // Set once an action changes what is stored: the answers of the page load are then out of date.
  const changed = useRef(false)

  useEffect(() => {
    fetchStoredTransactions()
      .then((stored) => {
        if (stored === null) navigate('/login', { replace: true })
        else if (!changed.current) setTransactions(stored)
      })
      .catch(() => {})
    fetchAccuracy()
      .then((stored) => {
        if (!changed.current) setAccuracy(stored)
      })
      .catch(() => {})
  }, [navigate])

  function handleImportStart() {
    changed.current = true
    setBusy(true)
    setApplied(null)
    setMarks(noMarks)
    setApplyError(null)
    setCorrectionError(null)
    setOffer(null)
  }

  // No upload answer knows about all the files, so the list and the accuracy are asked for when the import ends.
  async function handleImportEnd(addedIds: number[]) {
    await Promise.all([
      reloadTransactions({ label: 'Nueva', ids: addedIds }),
      fetchAccuracy()
        .catch(() => null)
        .then(setAccuracy),
    ])
    setBusy(false)
  }

  async function handleCategoryChange(id: number, category: Category) {
    if (busy) return
    setBusy(true)
    setApplied(null)
    setMarks((current) => ({ ...current, ids: current.ids.filter((markedId) => markedId !== id) }))
    setApplyError(null)
    setCorrectionError(null)
    setOffer(null)
    try {
      const response = await fetch(`/api/transactions/${id}/category`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category }),
      })
      const result = await response.json()
      const updated: Transaction = result?.transaction
      if (!response.ok || updated?.id !== id) throw new Error('The correction was not saved')
      changed.current = true
      setTransactions((current) => current && current.map((t) => (t.id === id ? updated : t)))
      setAccuracy(toAccuracy(result.accuracy))
      setOffer(
        updated.category === 'Uncategorized'
          ? null
          : {
              id,
              description: updated.description,
              category: updated.category,
              sign: updated.amount < 0 ? 'Expense' : updated.amount > 0 ? 'Income' : 'Any',
            },
      )
    } catch {
      setCorrectionError('CorrectionFailed')
    }
    setBusy(false)
  }

  async function handleApplyRules(after: AfterApplying = fromButton) {
    setBusy(true)
    await applyRules(after)
    setBusy(false)
  }

  async function applyRules({ describe, failure }: AfterApplying) {
    setApplied(null)
    setMarks(noMarks)
    setApplyError(null)
    let changedIds: number[]
    try {
      const response = await fetch('/api/transactions/apply-rules', { method: 'POST' })
      const result = await response.json()
      if (!response.ok || !Number.isInteger(result?.changed)) throw new Error('The rules were not applied')
      changed.current = true
      setApplied(describe(result.changed))
      changedIds = Array.isArray(result.changedIds) ? result.changedIds : []
      setAccuracy(toAccuracy(result.accuracy))
    } catch {
      setApplyError(failure)
      return
    }
    await reloadTransactions({ label: 'Actualizada', ids: changedIds })
  }

  // The rows are marked together with the list that shows their new category.
  async function reloadTransactions(reloadedMarks: Marks) {
    try {
      const stored = await fetchStoredTransactions()
      if (stored === null) navigate('/login', { replace: true })
      else {
        setTransactions(stored)
        setMarks(reloadedMarks)
      }
    } catch {
      setApplyError('ReloadFailed')
    }
  }

  return (
    // The bottom space lets the last rows be scrolled above the floating panel.
    <main className={`flex flex-col gap-4 ${correctionError || offer ? 'pb-80' : ''}`}>
      <div className="flex items-baseline gap-3">
        <h1 className="text-2xl font-semibold">Movimientos</h1>
        {transactions && <p className="text-sm text-muted-foreground">{describeTotal(transactions.length)}</p>}
      </div>
      {/* Floating: the answer to a correction is in view from any row, without blocking the page. */}
      {(correctionError || offer) && (
        <div className="fixed right-6 bottom-6 z-10 w-96 rounded-xl border border-tint bg-card p-4 shadow-2xl">
          {correctionError && <ErrorMessage role="alert">{correctionErrorMessages[correctionError]}</ErrorMessage>}
          {offer && (
            // A late answer of a replaced offer must not close the current one.
            <RuleOfferForm
              key={`${offer.id}-${offer.category}`}
              offer={offer}
              busy={busy}
              onBusyChange={setBusy}
              onSaved={() => handleApplyRules(afterRule)}
              onClose={() => setOffer((current) => (current === offer ? null : current))}
            />
          )}
        </div>
      )}
      {accuracy && accuracy.total > 0 && (
        // The total first and, apart from it, its detail by bank. On narrow windows they stack.
        <div className="flex flex-wrap items-stretch gap-4">
          <Card className="w-full max-w-md justify-center border-t-4 border-t-tint">
            <CardContent className="flex flex-col gap-4">
              <p className="text-xl font-semibold">{describeAccuracy(accuracy.hits, accuracy.total)}</p>
              <HitsBar hits={accuracy.hits} total={accuracy.total} className="h-3" />
            </CardContent>
          </Card>
          {Array.isArray(accuracy.byBank) && (
            <Card className="w-full max-w-md">
              <CardContent>
                <BankAccuracyTable banks={accuracy.byBank} />
              </CardContent>
            </Card>
          )}
        </div>
      )}
      {/* Below the accuracy and stuck to the top: the actions and their result stay in view while scrolling the table. */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background py-3">
        <ImportDialog disabled={busy} onImportStart={handleImportStart} onImportEnd={handleImportEnd} />
        <Button size="lg" onClick={() => handleApplyRules()} disabled={busy}>
          Aplicar reglas
        </Button>
        {applied !== null && <SuccessMessage role="status">{applied}</SuccessMessage>}
        {applyError && <ErrorMessage role="alert">{applyRulesErrorMessages[applyError]}</ErrorMessage>}
      </div>
      {transactions && transactions.length > 0 && (
        <Card className="overflow-visible py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead className="text-right">Importe</TableHead>
                <TableHead>Banco</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>Regla</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((t, index) => (
                <TableRow key={index} className={marks.ids.includes(t.id) ? 'bg-tint/10' : undefined}>
                  <TableCell className="tabular-nums">{formatDate(t.date)}</TableCell>
                  <TableCell className="whitespace-normal">{t.description}</TableCell>
                  <TableCell className={`text-right font-medium tabular-nums ${t.amount > 0 ? 'text-income' : ''}`}>
                    {formatMovement(t.amount)}
                  </TableCell>
                  <TableCell>{bankNames[t.bank]}</TableCell>
                  <TableCell>
                    <CategorySelect
                      label={`Categoría de ${t.description}`}
                      category={t.category}
                      busy={busy}
                      onSelect={(category) => handleCategoryChange(t.id, category)}
                    />
                    {marks.ids.includes(t.id) && (
                      // Words besides the tint of the row: color alone does not reach everybody.
                      <span className="ml-2 rounded-full border border-tint px-2 py-0.5 text-xs text-tint">{marks.label}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs whitespace-normal text-muted-foreground">
                    {t.rule && describeRule(t.rule)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </main>
  )
}

export default TransactionsPage
