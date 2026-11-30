import { Info, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import DropZone from './DropZone'
import FileResult from './FileResult'
import PendingFiles from './PendingFiles'
import { uploadStatement } from './uploadStatement'
import type { UploadOutcome } from './uploadStatement'

// The browser does not give the path of a file: name, size and date are what identify it.
function isSameFile(a: File, b: File) {
  return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified
}

interface ImportDialogProps {
  disabled: boolean
  onImportStart: () => void
  onImportEnd: (addedIds: number[]) => void
}

function ImportDialog({ disabled, onImportStart, onImportEnd }: ImportDialogProps) {
  // Chosen but not sent: nothing is imported until the user confirms.
  const [pending, setPending] = useState<File[]>([])
  const [outcomes, setOutcomes] = useState<UploadOutcome[]>([])
  const [ignored, setIgnored] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [importing, setImporting] = useState(false)

  // Closing would lose the results, so the window stays while the import is in progress.
  function handleOpenChange(next: boolean) {
    if (importing) return
    setPending([])
    setIgnored([])
    setOutcomes([])
    setOpen(next)
  }

  function addFiles(files: File[]) {
    const added: File[] = []
    const repeated: string[] = []
    for (const file of files) {
      if ([...pending, ...added].some((chosen) => isSameFile(chosen, file))) repeated.push(file.name)
      else added.push(file)
    }
    setOutcomes([])
    setIgnored(repeated)
    setPending([...pending, ...added])
  }

  function removeFile(index: number) {
    setIgnored([])
    setPending((current) => current.filter((_, position) => position !== index))
  }

  async function handleImport() {
    const files = pending
    setImporting(true)
    setPending([])
    setIgnored([])
    onImportStart()
    const results = await Promise.all(files.map(uploadStatement))
    setOutcomes(results)
    setImporting(false)
    onImportEnd(results.flatMap((result) => ('addedIds' in result ? result.addedIds : [])))
  }

  const imported = outcomes.length > 0

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button size="lg" />} disabled={disabled}>
        Importar
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[90vh] gap-5 overflow-y-auto p-6 sm:max-w-2xl">
        <DialogTitle className="text-2xl font-semibold">Importar extractos</DialogTitle>
        <DropZone disabled={importing} onFiles={addFiles} />
        {pending.length > 0 && <PendingFiles files={pending} onRemove={removeFile} />}
        {ignored.length > 0 && (
          <p role="status" className="flex items-center gap-2 text-muted-foreground">
            <Info aria-hidden="true" className="size-4 shrink-0 text-tint" />
            {`Ya estaba en la lista: ${ignored.join(', ')}`}
          </p>
        )}
        {importing && (
          <p role="status" className="flex items-center justify-center gap-2">
            <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-tint" />
            Importando…
          </p>
        )}
        {outcomes.map((outcome, index) => (
          <FileResult key={index} outcome={outcome} />
        ))}
        <div className="flex justify-end gap-3">
          <DialogClose render={<Button variant="outline" size="lg" />} disabled={importing}>
            {imported || importing ? 'Cerrar' : 'Cancelar'}
          </DialogClose>
          {!imported && (
            <Button size="lg" onClick={handleImport} disabled={importing || pending.length === 0}>
              Importar
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ImportDialog
