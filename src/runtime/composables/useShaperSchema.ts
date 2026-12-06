import type { FormSchema } from '../core/types'
import {
  SCHEMA_VERSION,
  exportSchema,
  importSchema,
  isImportOk,
  stringifySchema,
  type ImportResult,
  type ShaperDocument,
} from '../core/serialize'

/**
 * Helpers for versioned schema import/export outside the builder UI.
 * Prefer these over hand-rolled JSON.parse so invalid items are reported, not fatal.
 */
export function useShaperSchema() {
  return {
    SCHEMA_VERSION,
    exportSchema,
    stringifySchema,
    importSchema,
    isImportOk,
  }
}

export type { FormSchema, ImportResult, ShaperDocument }
export { SCHEMA_VERSION, exportSchema, importSchema, isImportOk, stringifySchema }
