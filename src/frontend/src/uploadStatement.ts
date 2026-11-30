import { statementErrorMessages } from './messages'
import type { FailedRowReason, StatementError } from './messages'

export interface FailedRow {
  rowNumber: number
  reason: FailedRowReason
}

export type UploadOutcome = { fileName: string } & (
  | { error: StatementError }
  | { addedIds: number[]; skipped: number; failedRows: FailedRow[] }
)

// Never rejects: a file that fails must not hide the results of the others.
export async function uploadStatement(file: File): Promise<UploadOutcome> {
  const fileName = file.name
  const body = new FormData()
  body.append('file', file)
  try {
    const response = await fetch('/api/statements', { method: 'POST', body })
    const result = await response.json()
    if (
      response.ok &&
      Array.isArray(result?.addedIds) &&
      Array.isArray(result.failedRows) &&
      Number.isInteger(result.skippedTransactions)
    ) {
      return { fileName, addedIds: result.addedIds, skipped: result.skippedTransactions, failedRows: result.failedRows }
    }
    const error = Object.hasOwn(statementErrorMessages, result?.error) ? (result.error as StatementError) : 'ProcessingFailed'
    return { fileName, error }
  } catch {
    return { fileName, error: 'ProcessingFailed' }
  }
}
