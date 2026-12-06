import type { FormSchema, SchemaNode } from './types'
import { clean, isContainerType, plainCopy } from './tree'

/** Current Shaper document format version. Bump when export shape changes incompatibly. */
export const SCHEMA_VERSION = 1

/** Top-level export document: versioned wrapper around a schema-form field array. */
export interface ShaperDocument {
  schemaVersion: number
  fields: FormSchema
}

export interface ImportItemError {
  index: number
  message: string
  /** The rejected raw item (kept for diagnostics; never evaluated) */
  item?: unknown
}

export interface ImportResult {
  schemaVersion: number
  fields: FormSchema
  errors: ImportItemError[]
  warnings: string[]
}

/**
 * Serialize a FormSchema for copy/download/storage.
 * Always emits declarative JSON: rules and sources are name/value data only — never functions.
 */
export function exportSchema(schema: FormSchema | null | undefined): ShaperDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    fields: sanitizeSchema(schema ?? []),
  }
}

/** Pretty-print export document as JSON text. */
export function stringifySchema(schema: FormSchema | null | undefined, space: number | string = 2): string {
  return JSON.stringify(exportSchema(schema), null, space)
}

/**
 * Safely import a schema from JSON text or a parsed value.
 * - Never uses `eval` / `new Function`
 * - Missing `schemaVersion` is treated as v1
 * - Invalid items are skipped with per-item errors; valid siblings still import
 * - Unknown keys on valid items are preserved
 */
export function importSchema(input: unknown): ImportResult {
  const warnings: string[] = []
  const errors: ImportItemError[] = []

  let raw: unknown = input
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input)
    }
    catch (e) {
      return {
        schemaVersion: SCHEMA_VERSION,
        fields: [],
        errors: [{ index: -1, message: `Invalid JSON: ${(e as Error).message}` }],
        warnings,
      }
    }
  }

  let schemaVersion = SCHEMA_VERSION
  let items: unknown[] | null = null

  if (Array.isArray(raw)) {
    items = raw
    warnings.push('No schemaVersion found; treating as v1')
  }
  else if (raw && typeof raw === 'object') {
    const doc = raw as Record<string, unknown>
    if ('schemaVersion' in doc) {
      if (typeof doc.schemaVersion !== 'number' || !Number.isFinite(doc.schemaVersion)) {
        errors.push({ index: -1, message: 'schemaVersion must be a number' })
      }
      else {
        schemaVersion = doc.schemaVersion
        if (schemaVersion > SCHEMA_VERSION) {
          warnings.push(`Unsupported schemaVersion ${schemaVersion}; importing fields with best effort (current is ${SCHEMA_VERSION})`)
        }
        else if (schemaVersion < 1) {
          warnings.push(`schemaVersion ${schemaVersion} is below 1; treating field list with best effort`)
        }
      }
    }
    else {
      warnings.push('No schemaVersion found; treating as v1')
    }

    if (Array.isArray(doc.fields)) {
      items = doc.fields
    }
    else if (Array.isArray(doc.schema)) {
      items = doc.schema as unknown[]
    }
    else if (typeof doc.type === 'string') {
      items = [doc]
    }
    else {
      errors.push({ index: -1, message: 'Expected an array of nodes or an object with a fields array' })
    }
  }
  else {
    errors.push({ index: -1, message: 'Expected JSON array or object' })
  }

  if (!items) {
    return { schemaVersion, fields: [], errors, warnings }
  }

  const fields: FormSchema = []
  items.forEach((item, index) => {
    const validated = validateNode(item, index, errors)
    if (validated) fields.push(validated)
  })

  return {
    schemaVersion: schemaVersion || SCHEMA_VERSION,
    fields,
    errors,
    warnings,
  }
}

/**
 * Document-level errors (index -1, e.g. invalid JSON) fail the import.
 * Per-item errors only skip those items — remaining fields are still usable.
 */
export function isImportOk(result: ImportResult): boolean {
  return !result.errors.some(e => e.index === -1)
}

/** Deep-clone via JSON so functions / prototypes never enter exported output. */
export function sanitizeSchema(schema: FormSchema): FormSchema {
  return schema.map(node => sanitizeNode(node)).filter(Boolean) as FormSchema
}

function sanitizeNode(node: SchemaNode): SchemaNode | null {
  // JSON round-trip drops functions, symbols, and undefined
  let copy: Record<string, unknown>
  try {
    copy = plainCopy(node) as Record<string, unknown>
  }
  catch {
    return null
  }
  if (!copy || typeof copy !== 'object') return null
  stripNonDeclarative(copy)
  const cleaned = clean(copy) as Record<string, unknown>
  if (typeof cleaned.type !== 'string') return null
  if (isContainerType(cleaned.type) && Array.isArray(cleaned.children)) {
    cleaned.children = (cleaned.children as SchemaNode[])
      .map(c => sanitizeNode(c))
      .filter(Boolean)
  }
  return cleaned as unknown as SchemaNode
}

/** Remove anything that cannot be represented as declarative schema JSON. */
function stripNonDeclarative(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) stripNonDeclarative(item)
    return
  }
  if (!value || typeof value !== 'object') return
  const obj = value as Record<string, unknown>
  for (const key of Object.keys(obj)) {
    const v = obj[key]
    if (typeof v === 'function') {
      delete obj[key]
      continue
    }
    stripNonDeclarative(v)
  }
  // Named sources / rules must stay as strings or plain objects — never callables
  if (obj.rules && typeof obj.rules === 'object' && !Array.isArray(obj.rules)) {
    const rules = obj.rules as Record<string, unknown>
    for (const [k, v] of Object.entries(rules)) {
      if (typeof v === 'function') delete rules[k]
    }
  }
  if (obj.options && typeof obj.options === 'object') {
    const options = obj.options as Record<string, unknown>
    if (typeof options.source === 'function') delete options.source
    if (typeof options.load === 'function') delete options.load
  }
}

function validateNode(item: unknown, index: number, errors: ImportItemError[]): SchemaNode | null {
  if (item == null || typeof item !== 'object' || Array.isArray(item)) {
    errors.push({ index, message: 'Item must be an object', item })
    return null
  }
  const node = item as Record<string, unknown>
  if (typeof node.type !== 'string' || !node.type) {
    errors.push({ index, message: 'Item requires a string "type"', item })
    return null
  }

  // Keep unknown keys; only JSON-clone to drop non-JSON values (functions, etc.)
  let copy: Record<string, unknown>
  try {
    copy = plainCopy(node) as Record<string, unknown>
  }
  catch {
    errors.push({ index, message: 'Item contains non-JSON values that cannot be imported', item })
    return null
  }
  if (!copy || typeof copy.type !== 'string') {
    errors.push({ index, message: 'Item requires a string "type"', item })
    return null
  }

  stripNonDeclarative(copy)

  if (isContainerType(copy.type)) {
    const children = copy.children
    if (children === undefined) {
      copy.children = []
    }
    else if (!Array.isArray(children)) {
      errors.push({ index, message: `"${copy.type}" children must be an array`, item })
      return null
    }
    else {
      const childErrors: ImportItemError[] = []
      const validChildren: SchemaNode[] = []
      children.forEach((child, i) => {
        const nested = validateNode(child, i, childErrors)
        if (nested) validChildren.push(nested)
      })
      for (const ce of childErrors) {
        errors.push({
          index,
          message: `children[${ce.index}]: ${ce.message}`,
          item: ce.item,
        })
      }
      copy.children = validChildren
    }
  }

  return copy as unknown as SchemaNode
}
