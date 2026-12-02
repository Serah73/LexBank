import { useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ErrorMessage } from './Message'
import { categoryNames, ruleErrorMessages, ruleSignNames } from './messages'
import type { Category, Rule, RuleError, RuleSign } from './messages'

export interface RuleOffer {
  description: string
  category: Category
  sign: RuleSign
}

// The longest pattern the API accepts.
const maxPatternLength = 100

// A pattern matches whole words, so a word cut by the limit is left out of the suggestion, with the signs
// attached to it (`TJ-` would need a letter or digit after the sign and never match).
function suggestPattern(description: string) {
  const cut = description.slice(0, maxPatternLength)
  const splitsAWord = /^[\p{L}\p{N}]/u.test(description.slice(maxPatternLength))
  return (splitsAWord ? cut.replace(/[\p{L}\p{N}]+$/u, '').replace(/[^\p{L}\p{N}]+$/u, '') : cut).trim()
}

function isRule(value: unknown): value is Rule {
  const rule = value as Rule | null
  return typeof rule?.id === 'number' && Object.hasOwn(categoryNames, rule.category)
}

function RuleOfferForm({
  offer,
  onClose,
  onSaved,
  busy,
  onBusyChange,
}: {
  offer: RuleOffer
  onClose: () => void
  // The page holds it from the moment the rule is sent, so that no other action fits in between.
  busy: boolean
  onBusyChange: (busy: boolean) => void
  // Called when the rule is saved; the offer stays open until it resolves.
  onSaved: () => Promise<void>
}) {
  const [pattern, setPattern] = useState(() => suggestPattern(offer.description))
  const [ruleError, setRuleError] = useState<RuleError | null>(null)
  const [existing, setExisting] = useState<Rule | null>(null)
  // The offer takes the focus when it opens, and gives it back to whoever had it: the corrected selector.
  const [opener] = useState(() => document.activeElement as HTMLElement | null)
  const formRef = useRef<HTMLFormElement>(null)

  function close() {
    // A replaced offer that closes late must not move the focus.
    if (formRef.current) opener?.focus()
    onClose()
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && !busy) close()
  }

  async function handleReplace(rule: Rule) {
    setRuleError(null)
    onBusyChange(true)
    try {
      const response = await fetch(`/api/rules/${rule.id}/category`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: offer.category }),
      })
      if (response.ok) {
        await onSaved()
        close()
        return
      }
      setRuleError((await response.json())?.error === 'RuleLimitReached' ? 'RuleLimitReached' : 'RuleUpdateFailed')
    } catch {
      setRuleError('RuleUpdateFailed')
    }
    onBusyChange(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRuleError(null)
    onBusyChange(true)
    let response: Response
    let result
    try {
      response = await fetch('/api/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pattern, category: offer.category, sign: offer.sign }),
      })
      if (!response.ok) result = await response.json()
    } catch {
      setRuleError('RuleCreationFailed')
      onBusyChange(false)
      return
    }

    // The offer stays locked until the rules are applied and shown.
    if (response.ok) {
      await onSaved()
      close()
      return
    }
    onBusyChange(false)
    if (result?.error === 'RuleAlreadyExists' && isRule(result.rule) && result.rule.category !== offer.category)
      setExisting(result.rule)
    else setRuleError(Object.hasOwn(ruleErrorMessages, result?.error) ? result.error : 'RuleCreationFailed')
  }

  const patternError = ruleError === 'InvalidRulePattern' || ruleError === 'RuleAlreadyExists' ? ruleError : null
  // Every error that is not about the pattern belongs to the whole form.
  const generalError =
    ruleError === 'RuleLimitReached' || ruleError === 'RuleCreationFailed' || ruleError === 'RuleUpdateFailed' ? ruleError : null

  if (existing)
    return (
      <form ref={formRef} aria-label="Crear regla" onKeyDown={handleKeyDown} noValidate className="flex flex-col gap-3">
        <p>
          Ya existe una regla con ese patrón y ese signo, categorizada como «{categoryNames[existing.category]}». ¿Reemplazar
          su categoría por «{categoryNames[offer.category]}»?
        </p>
        {generalError && <ErrorMessage role="alert">{ruleErrorMessages[generalError]}</ErrorMessage>}
        <div className="flex gap-2">
          <Button autoFocus onClick={() => handleReplace(existing)} disabled={busy}>
            Reemplazar
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              setExisting(null)
              setRuleError(null)
            }}
          >
            No reemplazar
          </Button>
        </div>
      </form>
    )

  return (
    <form
      ref={formRef}
      aria-label="Crear regla"
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      noValidate
      className="flex flex-col gap-3"
    >
      <p>
        ¿Categorizar como «{categoryNames[offer.category]}» los movimientos de tipo «{ruleSignNames[offer.sign]}» que
        coincidan con este patrón?
      </p>
      <label className="flex max-w-md flex-col gap-1 text-sm font-medium">
        Patrón
        <Input
          autoFocus
          value={pattern}
          onChange={(event) => setPattern(event.target.value)}
          aria-invalid={patternError !== null}
          aria-describedby={patternError ? 'pattern-error' : undefined}
        />
      </label>
      {patternError && <ErrorMessage id="pattern-error">{ruleErrorMessages[patternError]}</ErrorMessage>}
      {generalError && <ErrorMessage role="alert">{ruleErrorMessages[generalError]}</ErrorMessage>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          Crear regla
        </Button>
        <Button variant="outline" onClick={close} disabled={busy}>
          Ahora no
        </Button>
      </div>
    </form>
  )
}

export default RuleOfferForm
