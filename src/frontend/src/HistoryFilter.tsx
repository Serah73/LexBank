interface Props<T extends string> {
  title: string
  names: Record<T, string>
  chosen: T[]
  onChange: (chosen: T[]) => void
  className: string
}

// A group of checkboxes with every option of a list of codes.
function HistoryFilter<T extends string>({ title, names, chosen, onChange, className }: Props<T>) {
  const toggle = (code: T) =>
    onChange(chosen.includes(code) ? chosen.filter((other) => other !== code) : [...chosen, code])

  return (
    <fieldset>
      <legend className="mb-2 font-medium">{title}</legend>
      <div className={className}>
        {(Object.keys(names) as T[]).map((code) => (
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
