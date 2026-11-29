import { Button } from '@/components/ui/button'
import { codesByName } from './messages'

interface Props<T extends string> {
  title: string
  names: Record<T, string>
  chosen: T[]
  onChange: (chosen: T[]) => void
  className: string
  allLabel: string
  noneLabel: string
}

// A group of checkboxes with every option of a list of codes.
function HistoryFilter<T extends string>({ title, names, chosen, onChange, className, allLabel, noneLabel }: Props<T>) {
  const codes = codesByName(names)
  const toggle = (code: T) =>
    onChange(chosen.includes(code) ? chosen.filter((other) => other !== code) : [...chosen, code])

  return (
    <fieldset>
      <legend className="mb-3 text-lg font-medium">{title}</legend>
      <div className="mb-2 flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange(codes)}>
          {allLabel}
        </Button>
        <Button variant="outline" size="sm" onClick={() => onChange([])}>
          {noneLabel}
        </Button>
      </div>
      <div className={className}>
        {codes.map((code) => (
          <label key={code} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={chosen.includes(code)} onChange={() => toggle(code)} className="accent-primary" />
            {names[code]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default HistoryFilter
