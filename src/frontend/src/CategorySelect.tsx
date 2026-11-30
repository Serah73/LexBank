import { useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { categoryNames, codesByName } from './messages'
import type { Category } from './messages'

interface CategorySelectProps {
  label: string
  category: Category
  busy: boolean
  onSelect: (category: Category) => void
}

// With the keyboard, a closed selector changes on every key, so only Enter saves the choice.
function CategorySelect({ label, category, busy, onSelect }: CategorySelectProps) {
  // The category shown while it is being chosen with the keyboard.
  const [draft, setDraft] = useState<Category | null>(null)
  const byKeyboard = useRef(false)

  function confirmDraft() {
    if (draft === null) return
    setDraft(null)
    if (draft !== category) onSelect(draft)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      // Otherwise the browser would also open the list.
      if (draft !== null) event.preventDefault()
      confirmDraft()
    }
    else if (event.key === 'Escape') setDraft(null)
    else if (event.key !== 'Tab') byKeyboard.current = true
  }

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    if (busy) return
    const chosen = event.target.value as Category
    if (byKeyboard.current) setDraft(chosen)
    else onSelect(chosen)
  }

  return (
    <select
      aria-label={label}
      value={draft ?? category}
      // Not disabled while busy: that would take the focus away from a keyboard user.
      aria-disabled={busy}
      onKeyDown={handleKeyDown}
      onPointerDown={() => (byKeyboard.current = false)}
      onChange={handleChange}
      // Leaving without confirming undoes the choice.
      onBlur={() => setDraft(null)}
      className="h-8 w-44 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-50"
    >
      {codesByName(categoryNames).map((code) => (
        <option key={code} value={code}>
          {categoryNames[code]}
        </option>
      ))}
    </select>
  )
}

export default CategorySelect
