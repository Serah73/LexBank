import { ErrorMessage } from './Message'
import { failedRowMessages, statementErrorMessages } from './messages'
import type { UploadOutcome } from './uploadStatement'

function ImportedRows({ addedIds, skipped, failedRows }: Extract<UploadOutcome, { addedIds: number[] }>) {
  return (
    <>
      <p>{`Importados: ${addedIds.length}`}</p>
      <p className="text-muted-foreground">{`Omitidos por estar ya importados: ${skipped}`}</p>
      {failedRows.length > 0 && (
        <>
          <p className="text-destructive">Filas que no se pudieron leer</p>
          <ul className="list-inside list-disc">
            {failedRows.map((row) => (
              <li key={row.rowNumber}>{`Fila ${row.rowNumber}: ${failedRowMessages[row.reason]}`}</li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function FileResult({ outcome }: { outcome: UploadOutcome }) {
  return (
    <section aria-label={outcome.fileName} className="text-sm">
      <h3 className="font-medium break-all">{outcome.fileName}</h3>
      {'error' in outcome ? (
        <ErrorMessage role="alert">{statementErrorMessages[outcome.error]}</ErrorMessage>
      ) : (
        <ImportedRows {...outcome} />
      )}
    </section>
  )
}

export default FileResult
