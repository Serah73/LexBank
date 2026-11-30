import { FileText, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

// The files chosen and not imported yet.
function PendingFiles({ files, onRemove }: { files: File[]; onRemove: (index: number) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {files.map((file, index) => (
        <li key={index} className="flex items-center gap-2 rounded-lg border border-input px-3 py-2">
          <FileText aria-hidden="true" className="size-4 shrink-0 text-tint" />
          <span className="min-w-0 flex-1 break-all">{file.name}</span>
          <Button variant="ghost" size="icon-sm" aria-label={`Quitar ${file.name}`} onClick={() => onRemove(index)}>
            <X aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  )
}

export default PendingFiles
