import { codesByName } from './messages'

export interface FilterGroup {
  names: Record<string, string>
  chosen: string[]
  plural: string
  none: string
}

function summarize({ names, chosen, plural, none }: FilterGroup) {
  if (chosen.length === 0) return [none]
  const codes = codesByName(names)
  if (chosen.length > 3) return [`${chosen.length} de ${codes.length} ${plural}`]
  // In the order of the checkboxes, not in the order they were checked.
  return codes.filter((code) => chosen.includes(code)).map((code) => names[code])
}

// What is chosen, in sight while the filters are closed.
function FilterSummary({ groups }: { groups: FilterGroup[] }) {
  return (
    <ul aria-label="Filtros activos" className="mt-3 flex flex-wrap gap-2">
      {groups.flatMap(summarize).map((text) => (
        <li key={text} className="rounded-full border border-tint/50 bg-muted px-3 py-1 text-sm">
          {text}
        </li>
      ))}
    </ul>
  )
}

export default FilterSummary
