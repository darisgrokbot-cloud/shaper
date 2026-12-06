import type { FormSchema, SchemaNode, SourceFn } from '@stackcloud/schema-form'

export type ShaperLocale = 'th' | 'en'

/** Palette groups, in display order */
export type ShaperBlockGroup = 'layout' | 'input' | 'choice' | 'datetime' | 'advanced'

/** Localised text: a plain string, or one string per locale */
export type ShaperText = string | Partial<Record<ShaperLocale, string>>

/**
 * A draggable building block in the palette.
 * Each block maps to one schema-form node `type`.
 */
export interface ShaperBlock {
  /** schema-form node type, e.g. `text`, `select`, `section` */
  type: string
  label: ShaperText
  /** Iconify icon name, e.g. `i-lucide-type` */
  icon: string
  group: ShaperBlockGroup
  /** Layout nodes (`section`, `row`) hold children and render as drop zones */
  container?: boolean
  /** Initial node props when dropped from the palette (`type` and `key` are filled in) */
  defaults?: () => Record<string, unknown>
  /**
   * Extra inputs for the properties panel, as a schema-form schema.
   * Keys are dot paths into the node, e.g. `rules.minLength`, `options.items`.
   * Common inputs (key, label, placeholder, help, required, width, visibility) are added automatically.
   */
  properties?: FormSchema | ((locale: ShaperLocale) => FormSchema)
  /** Hide the common field inputs (used by layout nodes) */
  layoutOnly?: boolean
}

/**
 * A named option source with metadata for the builder UI.
 * Passed through `<ShaperBuilder :sources>`; a bare `SourceFn` works too (no metadata).
 */
export interface ShaperSource {
  /** The loader schema-form calls (search, page, params, selected, signal …) */
  load: SourceFn
  label?: ShaperText
  description?: ShaperText
  /**
   * Parameters the source reads from `ctx.params`, e.g. `province` for a district list.
   * The properties panel lets the author bind each one to another field (cascade).
   */
  params?: Array<{ name: string, label?: ShaperText }>
}

/** Builder-internal tree node: a schema node plus a stable id for drag and selection */
export interface ShaperNode {
  id: string
  /** Schema node without `children` */
  schema: Record<string, any> & { type: string }
  /** Present only on container blocks */
  children?: ShaperNode[]
}

export type { FormSchema, SchemaNode }
