import { computed, inject, nextTick, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { GROUP_ORDER, mergeBlocks } from '../core/blocks'
import { text, translate, type MessageKey } from '../core/i18n'
import {
  cloneNode,
  duplicateKeys,
  fieldKeys,
  findNode,
  findParent,
  isContainerType,
  isFieldType,
  moveAmongSiblings,
  moveIntoPrevSibling,
  moveOutOfParent,
  neighborAfterRemove,
  nextKey,
  nodeLabel,
  schemaToShaper,
  shaperToSchema,
  uid,
  walk,
} from '../core/tree'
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
  /** Roving tabindex / keyboard focus (may differ from selection until Enter) */
  focusedId: Ref<string | null>
  keys: Ref<string[]>
  dupKeys: Ref<Set<string>>
  issues: Ref<ShaperIssue[]>
  schema: Ref<FormSchema>
  createNode: (block: ShaperBlock) => ShaperNode
  add: (type: string) => void
  remove: (id: string) => void
  duplicate: (id: string) => void
  moveUp: (id: string) => boolean
  moveDown: (id: string) => boolean
  moveInto: (id: string) => boolean
  moveOut: (id: string) => boolean
  canMoveUp: (id: string) => boolean
  canMoveDown: (id: string) => boolean
  canMoveInto: (id: string) => boolean
  canMoveOut: (id: string) => boolean
  select: (id: string | null) => void
  focus: (id: string | null, opts?: { requestDom?: boolean }) => void
  focusSibling: (id: string, delta: -1 | 1) => void
  focusChild: (id: string) => void
  focusParent: (id: string) => void
  requestDomFocus: (id: string | null) => void
  /** Bumps when a DOM focus should be applied to `focusedId` */
  focusToken: Ref<number>
  load: (schema: FormSchema) => void
  /** Record a history step (call after any edit) */
  commit: () => void
  undo: () => void
  redo: () => void
  canUndo: Ref<boolean>
  canRedo: Ref<boolean>
  /** Bumps when the tree is replaced wholesale (undo/redo/load) so editors re-read */
  version: Ref<number>
  /** aria-live polite announcement text */
  announcement: Ref<string>
  announce: (key: MessageKey, vars?: Record<string, string>) => void
  displayName: (node: ShaperNode) => string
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
  const focusedId = ref<string | null>(null)
  const selected = computed(() => (selectedId.value ? findNode(nodes.value, selectedId.value)?.node ?? null : null))
  const focusToken = ref(0)
  const announcement = ref('')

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

  function displayName(node: ShaperNode): string {
    const named = nodeLabel(node)
    if (named !== node.schema.type) return named
    const block = blockOf(node.schema.type)
    return label(block) || named
  }

  function announce(key: MessageKey, vars?: Record<string, string>) {
    const msg = t(key, vars)
    // Clear then set so identical messages are re-announced
    announcement.value = ''
    void nextTick(() => { announcement.value = msg })
  }

  function requestDomFocus(id: string | null) {
    if (id) focusedId.value = id
    focusToken.value++
  }

  function focus(id: string | null, opts: { requestDom?: boolean } = {}) {
    focusedId.value = id
    if (opts.requestDom !== false) requestDomFocus(id)
  }

  function select(id: string | null) {
    selectedId.value = id
    if (id) focusedId.value = id
  }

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

  function scopeLabel(list: ShaperNode[], parent: ShaperNode | null): string {
    if (parent) return displayName(parent)
    return t('canvas.root')
  }

  function announceMove(id: string, index: number, size: number, list: ShaperNode[]) {
    const hit = findNode(nodes.value, id)
    if (!hit) return
    const parent = findParent(nodes.value, id)
    announce('a11y.moved', {
      name: displayName(hit.node),
      pos: String(index + 1),
      size: String(size),
      scope: scopeLabel(list, parent?.node ?? null),
    })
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
    focusedId.value = node.id
    announce('a11y.inserted', { name: displayName(node) })
    commit()
    requestDomFocus(node.id)
  }

  function remove(id: string) {
    const hit = findNode(nodes.value, id)
    if (!hit) return
    const name = displayName(hit.node)
    const nextFocus = neighborAfterRemove(nodes.value, id)
    hit.list.splice(hit.index, 1)
    selectedId.value = nextFocus
    focusedId.value = nextFocus
    announce('a11y.deleted', { name })
    commit()
    requestDomFocus(nextFocus)
  }

  function duplicate(id: string) {
    const hit = findNode(nodes.value, id)
    if (!hit) return
    const copy = cloneNode(hit.node, new Set(keys.value))
    hit.list.splice(hit.index + 1, 0, copy)
    selectedId.value = copy.id
    focusedId.value = copy.id
    announce('a11y.duplicated', { name: displayName(copy) })
    commit()
    requestDomFocus(copy.id)
  }

  function canMoveUp(id: string) {
    const hit = findNode(nodes.value, id)
    return !!hit && hit.index > 0
  }
  function canMoveDown(id: string) {
    const hit = findNode(nodes.value, id)
    return !!hit && hit.index < hit.list.length - 1
  }
  function canMoveInto(id: string) {
    const hit = findNode(nodes.value, id)
    if (!hit || hit.index <= 0) return false
    return isContainerType(hit.list[hit.index - 1]!.schema.type)
  }
  function canMoveOut(id: string) {
    return !!findParent(nodes.value, id)
  }

  function moveUp(id: string) {
    const result = moveAmongSiblings(nodes.value, id, -1)
    if (!result) return false
    selectedId.value = id
    focusedId.value = id
    announceMove(id, result.index, result.size, result.list)
    commit()
    requestDomFocus(id)
    return true
  }

  function moveDown(id: string) {
    const result = moveAmongSiblings(nodes.value, id, 1)
    if (!result) return false
    selectedId.value = id
    focusedId.value = id
    announceMove(id, result.index, result.size, result.list)
    commit()
    requestDomFocus(id)
    return true
  }

  function moveInto(id: string) {
    const result = moveIntoPrevSibling(nodes.value, id)
    if (!result) return false
    selectedId.value = id
    focusedId.value = id
    announce('a11y.movedInto', {
      name: displayName(findNode(nodes.value, id)!.node),
      scope: displayName(result.parent),
      pos: String(result.index + 1),
      size: String(result.size),
    })
    commit()
    requestDomFocus(id)
    return true
  }

  function moveOut(id: string) {
    const result = moveOutOfParent(nodes.value, id)
    if (!result) return false
    selectedId.value = id
    focusedId.value = id
    announce('a11y.movedOut', {
      name: displayName(findNode(nodes.value, id)!.node),
      scope: displayName(result.formerParent),
      pos: String(result.index + 1),
      size: String(result.size),
    })
    commit()
    requestDomFocus(id)
    return true
  }

  function focusSibling(id: string, delta: -1 | 1) {
    const hit = findNode(nodes.value, id)
    if (!hit) return
    const next = hit.list[hit.index + delta]
    if (!next) return
    focus(next.id)
  }

  function focusChild(id: string) {
    const hit = findNode(nodes.value, id)
    const child = hit?.node.children?.[0]
    if (child) focus(child.id)
  }

  function focusParent(id: string) {
    const parent = findParent(nodes.value, id)
    if (parent) focus(parent.node.id)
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
    if (focusedId.value && !findNode(nodes.value, focusedId.value)) {
      focusedId.value = selectedId.value ?? nodes.value[0]?.id ?? null
    }
    announce('a11y.history', {})
    requestDomFocus(focusedId.value ?? selectedId.value)
  }
  const undo = () => {
    if (!canUndo.value) return
    restore(cursor.value - 1)
  }
  const redo = () => {
    if (!canRedo.value) return
    restore(cursor.value + 1)
  }

  function load(next: FormSchema) {
    nodes.value = schemaToShaper(next)
    version.value++
    selectedId.value = null
    focusedId.value = null
    commit()
  }

  // Property edits arrive per keystroke; fold them into one history step
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(nodes, () => {
    clearTimeout(timer)
    timer = setTimeout(commit, 400)
  }, { deep: true })

  const state: ShaperState = {
    locale, t, label, blocks, blockOf, sources, sourceFns, groups, nodes, selectedId, selected, focusedId,
    keys, dupKeys, issues, schema,
    createNode, add, remove, duplicate,
    moveUp, moveDown, moveInto, moveOut,
    canMoveUp, canMoveDown, canMoveInto, canMoveOut,
    select, focus, focusSibling, focusChild, focusParent, requestDomFocus, focusToken,
    load, commit, undo, redo, canUndo, canRedo, version,
    announcement, announce, displayName,
  }
  provide(KEY, state)
  return state
}

export function useShaperState(): ShaperState {
  const state = inject(KEY)
  if (!state) throw new Error('[shaper] useShaperState() must be used inside <ShaperBuilder>')
  return state
}
