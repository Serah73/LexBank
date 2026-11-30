import { Upload } from 'lucide-react'
import { useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'

interface DropZoneProps {
  disabled: boolean
  onFiles: (files: File[]) => void
}

// A label around the hidden file input: clicking anywhere on it opens the file picker.
function DropZone({ disabled, onFiles }: DropZoneProps) {
  const [dragging, setDragging] = useState(false)

  // Without this the browser would not allow the drop.
  function handleDragOver(event: DragEvent) {
    event.preventDefault()
    setDragging(!disabled)
  }

  // Moving over the content of the zone is not leaving it.
  function handleDragLeave(event: DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    if (!disabled) onFiles(Array.from(event.dataTransfer.files))
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    onFiles(files)
  }

  return (
    <label
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
        dragging ? 'border-tint bg-tint/10' : 'border-input'
      } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-tint hover:bg-tint/5'}`}
    >
      <Upload aria-hidden="true" className="size-14 text-tint" />
      <span className="text-base font-medium">Arrastra aquí tus extractos</span>
      <span className="text-sm text-muted-foreground">o haz clic en este recuadro para elegirlos</span>
      <span className="text-xs text-muted-foreground">Ficheros .xlsx o .csv</span>
      <input
        type="file"
        multiple
        accept=".xlsx,.csv"
        aria-label="Ficheros de extracto"
        onChange={handleChange}
        disabled={disabled}
        className="sr-only"
      />
    </label>
  )
}

export default DropZone
