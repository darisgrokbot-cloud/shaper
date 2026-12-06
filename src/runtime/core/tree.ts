import type { FormSchema, SchemaNode, ShaperNode } from './types'

const CONTAINER_TYPES = new Set(['section', 'row'])
const LAYOUT_TYPES = new Set(['section', 'row', 'slot'])

let counter = 0
export function uid(): string {
  counter += 1
  return `n${Date.now().toString(36)}${counter.toString(36)}`
}

export function isContainerType(type: string): boolean {
  return CONTAINER_TYPES.has(type)
}

/** Field nodes carry a value `key`; layout nodes do not */
export function isFieldType(type: string): boolean {
  return !LAYOUT_TYPES.has(type)
}

/** schema-form schema → builder tree (adds ids) */
export function schemaToShaper(schema: FormSchema | null | undefined): ShaperNode[] {
  return (schema ?? []).map((node) => {
    const { children, ...rest } = node as SchemaNode & { children?: SchemaNode[] }
    const out: ShaperNode = { id: uid(), schema: plainCopy(rest) as ShaperNode['schema'] }
    if (isContainerType(rest.type)) out.children = schemaToShaper(children ?? [])
    return out
  })
}

/** builder tree → clean schema-form schema (drops ids, keeps children order) */
export function shaperToSchema(nodes: ShaperNode[]): FormSchema {
  return nodes.map((node) => {
    const { type, key, ...rest } = clean(plainCopy(node.schema)) as Record<string, unknown>
    // type and key first so exported JSON reads naturally
    const out: Record<string, unknown> = key === undefined ? { type, ...rest } : { type, key, ...rest }
    if (isContainerType(node.schema.type)) out.children = shaperToSchema(node.children ?? [])
    return out as unknown as SchemaNode
  })
}

/** Deep plain copy (also strips Vue proxies, which structuredClone rejects) */
export function plainCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** Remove empty strings, nulls, empty arrays and empty objects, recursively */
export function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean).filter(v => v !== undefined)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      const c = clean(v)
      if (isEmpty(c)) continue
      out[k] = c
    }
    return out
  }
  return value
}

export function isEmpty(v: unknown): boolean {
  if (v === undefined || v === null || v === '') return true
  if (Array.isArray(v)) return v.length === 0
  if (typeof v === 'object') return Object.keys(v as object).length === 0
  return false
}

// ── dot paths ─────────────────────────────────────────────

export function getPath(obj: Record<string, any>, path: string): unknown {
  return path.split('.').reduce<any>((acc, k) => (acc == null ? undefined : acc[k]), obj)
}

export function setPath(obj: Record<string, any>, path: string, value: unknown): void {
  const keys = path.split('.')
  const last = keys.pop()!
  let cur = obj
  for (const k of keys) {
    if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {}
    cur = cur[k]
  }
  if (isEmpty(value) || value === false) {
    delete cur[last]
    pruneEmpty(obj, keys)
  }
  else {
    cur[last] = value
  }
}

/** Delete parent objects left empty after a delete, deepest first */
function pruneEmpty(obj: Record<string, any>, keys: string[]): void {
  for (let i = keys.length; i > 0; i--) {
    const parent = keys.slice(0, i - 1).reduce<any>((acc, k) => acc?.[k], obj)
    const k = keys[i - 1]!
    if (parent && isEmpty(parent[k])) delete parent[k]
  }
}

// ── tree operations ───────────────────────────────────────

export function walk(nodes: ShaperNode[], fn: (node: ShaperNode, parent: ShaperNode[]) => void): void {
  for (const node of nodes) {
    fn(node, nodes)
    if (node.children) walk(node.children, fn)
  }
}

export function findNode(nodes: ShaperNode[], id: string): { node: ShaperNode, list: ShaperNode[], index: number } | null {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!
    if (node.id === id) return { node, list: nodes, index: i }
    if (node.children) {
      const hit = findNode(node.children, id)
      if (hit) return hit
    }
  }
  return null
}

export function fieldKeys(nodes: ShaperNode[]): string[] {
  const keys: string[] = []
  walk(nodes, (n) => {
    if (isFieldType(n.schema.type) && n.schema.key) keys.push(String(n.schema.key))
  })
  return keys
}

/** Keys used by more than one field */
export function duplicateKeys(nodes: ShaperNode[]): Set<string> {
  const seen = new Set<string>()
  const dup = new Set<string>()
  for (const k of fieldKeys(nodes)) (seen.has(k) ? dup : seen).add(k)
  return dup
}

/** `text_1`, `text_2`, … — first one not taken */
export function nextKey(base: string, taken: Iterable<string>): string {
  const set = new Set(taken)
  const stem = base.replace(/[^\w]/g, '_')
  let i = 1
  while (set.has(`${stem}_${i}`)) i++
  return `${stem}_${i}`
}

/** Deep copy with fresh ids and fresh keys for every field inside */
export function cloneNode(node: ShaperNode, taken: Set<string>): ShaperNode {
  const schema = plainCopy(node.schema)
  if (isFieldType(schema.type) && schema.key) {
    schema.key = nextKey(String(schema.key).replace(/_\d+$/, ''), taken)
    taken.add(schema.key)
  }
  return {
    id: uid(),
    schema,
    children: node.children?.map(c => cloneNode(c, taken)),
  }
}
