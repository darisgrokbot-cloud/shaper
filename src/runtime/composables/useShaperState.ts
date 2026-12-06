import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { GROUP_ORDER, mergeBlocks } from '../core/blocks'
import { text, translate, type MessageKey } from '../core/i18n'
import { cloneNode, duplicateKeys, fieldKeys, findNode, isContainerType, isFieldType, nextKey, schemaToShaper, shaperToSchema, uid, walk } from '../core/tree'
import type { SourceFn } from '@stackcloud/schema-form'
import type { FormSchema, ShaperBlock, ShaperLocale, ShaperNode, ShaperSource } from '../core/types'

export interface ShaperIssue {
  id: string
  message: string
}

export interface ShaperState {
  locale: Ref<ShaperLocale>
  t: (key: MessageKey, vars?: Record<string, string>) => string
  label: (block: ShaperBlock | undefined) => string
  blocks: Ref<ShaperBlock[]>
  blockOf: (type: string) => ShaperBlock | undefined
  /** Named option sources with metadata (bare functions are wrapped) */
  sources: Ref<Record<string, ShaperSource>>
  /** The same sources as plain functions, for `<SfForm :sources>` */
  sourceFns: Ref<Record<string, SourceFn>>
  groups: Ref<Array<{ group: string, blocks: ShaperBlock[] }>>
  nodes: Ref<ShaperNode[]>
  selectedId: Ref<string | null>
  selected: Ref<ShaperNode | null>
  keys: Ref<string[]>
  dupKeys: Ref<Set<string>>
  issues: Ref<ShaperIssue[]>
  schema: Ref<FormSchema>
  createNode: (block: ShaperBlock) => ShaperNode
  add: (type: string) => void
  remove: (id: string) => void
  duplicate: (id: string) => void
  select: (id: string | null) => void
  load: (schema: FormSchema) => void
  /** Record a history step (call after any edit) */
  commit: () => void
  undo: () => void
  redo: () => void
  canUndo: Ref<boolean>
  canRedo: Ref<boolean>
  /** Bumps when the tree is replaced wholesale (undo/redo/load) so editors re-read */
  version: Ref<number>
}

const KEY: InjectionKey<ShaperState> = Symbol('shaper')
const HISTORY_LIMIT = 100

export function createShaperState(opts: {
  initial: FormSchema
  locale: Ref<ShaperLocale>
  blocks: Ref<ShaperBlock[] | undefined>
  sources: Ref<Record<string, SourceFn | ShaperSource> | undefined>
}): ShaperState {
  const { locale } = opts
  const t = (key: MessageKey, vars?: Record<string, string>) => translate(locale.value, key, vars)
  const label = (block: ShaperBlock | undefined) => (block ? text(locale.value, block.label) : '')

  const blocks = computed(() => mergeBlocks(opts.blocks.value))
  const blockOf = (type: string) => blocks.value.find(b => b.type === type)
  const sources = computed<Record<string, ShaperSource>>(() => Object.fromEntries(
    Object.entries(opts.sources.value ?? {}).map(([name, s]) => [name, typeof s === 'function' ? { load: s } : s]),
  ))
  const sourceFns = computed(() => Object.fromEntries(Object.entries(sources.value).map(([name, s]) => [name, s.load])))

  const groups = computed(() => GROUP_ORDER
    .map(group => ({ group, blocks: blocks.value.filter(b => b.group === group) }))
    .filter(g => g.blocks.length))

  const nodes = ref<ShaperNode[]>(schemaToShaper(opts.initial))
  const selectedId = ref<string | null>(null)
  const selected = computed(() => (selectedId.value ? findNode(nodes.value, selectedId.value)?.node ?? null : null))

  const keys = computed(() => fieldKeys(nodes.value))
  const dupKeys = computed(() => duplicateKeys(nodes.value))
  const schema = computed(() => shaperToSchema(nodes.value))

  const issues = computed<ShaperIssue[]>(() => {
    const out: ShaperIssue[] = []
    const known = new Set(keys.value)
    walk(nodes.value, (n) => {
      const key = String(n.schema.key ?? n.schema.title ?? n.schema.type)
      if (isFieldType(n.schema.type) && dupKeys.value.has(String(n.schema.key)))
        out.push({ id: n.id, message: t('issues.dupKey', { key }) })
      const ref = n.schema.visibleWhen?.field
      if (ref && !known.has(ref)) out.push({ id: n.id, message: t('issues.badCond', { key, ref }) })
    })
    return out
  })

  function createNode(block: ShaperBlock): ShaperNode {
    const schema: ShaperNode['schema'] = { type: block.type, ...block.defaults?.() }
    if (isFieldType(block.type)) {
      schema.key = nextKey(block.type, keys.value)
      schema.label ??= label(block)
    }
    else if (block.type === 'section' && !schema.title) {
      schema.title = label(block)
    }
    return { id: uid(), schema, children: block.container || isContainerType(block.type) ? [] : undefined }
  }

  function add(type: string) {
    const block = blockOf(type)
    if (!block) return
    const node = createNode(block)
    // Add next to the selection, or inside it when it is a container
    const sel = selected.value
    if (sel?.children) sel.children.push(node)
    else if (sel) {
      const hit = findNode(nodes.value, sel.id)!
      hit.list.splice(hit.index + 1, 0, node)
    }
    else nodes.value.push(node)
    selectedId.value = node.id
    commit()
  }

  function remove(id: string) {
    const hit = findNode(nodes.value, id)
    if (!hit) return
    hit.list.splice(hit.index, 1)
    if (selectedId.value === id || (selectedId.value && !findNode(nodes.value, selectedId.value))) selectedId.value = null
    commit()
  }

  function duplicate(id: string) {
    const hit = findNode(nodes.value, id)
    if (!hit) return
    const copy = cloneNode(hit.node, new Set(keys.value))
    hit.list.splice(hit.index + 1, 0, copy)
    selectedId.value = copy.id
    commit()
  }

  function select(id: string | null) {
    selectedId.value = id
  }

  // ── history (JSON snapshots of the tree, ids included so selection survives) ──
  const history = shallowRef<string[]>([JSON.stringify(nodes.value)])
  const cursor = ref(0)
  const version = ref(0)
  const canUndo = computed(() => cursor.value > 0)
  const canRedo = computed(() => cursor.value < history.value.length - 1)

  function commit() {
    const snap = JSON.stringify(nodes.value)
    if (snap === history.value[cursor.value]) return
    const next = history.value.slice(0, cursor.value + 1)
    next.push(snap)
    if (next.length > HISTORY_LIMIT) next.shift()
    history.value = next
    cursor.value = next.length - 1
  }

  function restore(i: number) {
    cursor.value = i
    nodes.value = JSON.parse(history.value[i]!)
    version.value++
    if (selectedId.value && !findNode(nodes.value, selectedId.value)) selectedId.value = null
  }
  const undo = () => canUndo.value && restore(cursor.value - 1)
  const redo = () => canRedo.value && restore(cursor.value + 1)

  function load(next: FormSchema) {
    nodes.value = schemaToShaper(next)
    version.value++
    selectedId.value = null
    commit()
  }

  // Property edits arrive per keystroke; fold them into one history step
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(nodes, () => {
    clearTimeout(timer)
    timer = setTimeout(commit, 400)
  }, { deep: true })

  const state: ShaperState = {
    locale, t, label, blocks, blockOf, sources, sourceFns, groups, nodes, selectedId, selected, keys, dupKeys, issues, schema,
    createNode, add, remove, duplicate, select, load, commit, undo, redo, canUndo, canRedo, version,
  }
  provide(KEY, state)
  return state
}

export function useShaperState(): ShaperState {
  const state = inject(KEY)
  if (!state) throw new Error('[shaper] useShaperState() must be used inside <ShaperBuilder>')
  return state
}
