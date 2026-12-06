<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FormSchema, SchemaNode } from '@stackcloud/schema-form'
import SfForm from '#shaper/sf-form'
import { useShaperState } from '../composables/useShaperState'
import { PLACEHOLDER_TYPES } from '../core/blocks'
import { text } from '../core/i18n'
import { getPath, isFieldType, setPath, walk } from '../core/tree'
import type { ShaperNode } from '../core/types'

const props = defineProps<{ node: ShaperNode }>()
const state = useShaperState()
const { t } = state

const s = props.node.schema
const block = state.blockOf(s.type)
const isField = isFieldType(s.type)

// Property keys are dot paths (`rules.minLength`); schema-form reads dotted keys as nested paths,
// so they are encoded as `rules__minLength` while in the panel.
const enc = (path: string) => path.replaceAll('.', '__')
const dec = (key: string) => key.replaceAll('__', '.')

const KEY_PATTERN = /^[A-Za-z_]\w*$/

const SPAN = '_shaper_span'
const SPAN_MD = '_shaper_spanMd'
const C_FIELD = '_shaper_condField'
const C_OP = '_shaper_condOp'
const C_VALUE = '_shaper_condValue'
const SRC = '_shaper_source'
const PARAM = '_shaper_param_'
/** Panel-only keys (prefix `_shaper_`) are mapped by hand, never written as paths */
const isSpecial = (key: string) => key.startsWith('_shaper_')

// ── option sources ──
const registry = state.sources
const hasRegistry = computed(() => Object.keys(registry.value).length > 0)
const hasSourceProp = (block?.properties && JSON.stringify(typeof block.properties === 'function' ? block.properties('en') : block.properties).includes('"options.source"')) ?? false
/** Source chosen in the panel right now; drives which param bindings are shown */
const currentSource = ref<string | null>((s.options?.source as string | undefined) ?? null)
const currentParams = computed(() => (currentSource.value ? registry.value[currentSource.value]?.params ?? [] : []))
const paramField = (template: unknown) => /^\{\{\s*(\w+)\s*\}\}$/.exec(String(template ?? ''))?.[1] ?? null

const OPS = ['is', 'isNot', 'notEmpty', 'empty', 'includes'] as const
type Op = typeof OPS[number]

/** Only flat `{ field, op }` conditions are editable here; anything richer stays JSON-only */
const vw = s.visibleWhen
const simpleCondition = vw === undefined
  || (typeof vw === 'object' && vw !== null && 'field' in vw
    && Object.keys(vw).filter(k => k !== 'field').length === 1
    && ['is', 'isNot', 'empty', 'includes'].some(k => k in vw))

const hasComplexItems = (s.options?.items ?? []).some((i: unknown) => i !== null && typeof i === 'object')

function encodeKeys(nodes: FormSchema): FormSchema {
  return nodes
    .filter(n => !(hasComplexItems && 'key' in n && n.key === 'options.items'))
    .map((n) => {
      const out = { ...n } as Record<string, any>
      if (typeof out.key === 'string') out.key = enc(out.key)
      if (out.visibleWhen?.field) out.visibleWhen = { ...out.visibleWhen, field: enc(out.visibleWhen.field) }
      return out as SchemaNode
    })
}

const spanItems = [12, 9, 8, 6, 4, 3, 2, 1].map(n => ({ label: `${n}/12`, description: `${Math.round((n / 12) * 100)}%`, value: n }))

/** Inspector-sized inputs: small, and number inputs without +/- buttons so 3 fit per row */
function compact(nodes: FormSchema): FormSchema {
  return nodes.map((n) => {
    const out = { ...n } as Record<string, any>
    if (Array.isArray(out.children)) out.children = compact(out.children)
    else if (out.key) {
      const extra = out.type === 'number' ? { increment: false, decrement: false } : {}
      out.props = { size: 'sm', ...extra, ...out.props }
    }
    return out as SchemaNode
  })
}

const schema = computed<FormSchema>(() => {
  const general: FormSchema = []
  if (isField) {
    general.push(
      {
        key: 'key',
        type: 'text',
        label: t('props.key'),
        help: t('props.keyHelp'),
        rules: { required: true, pattern: { regex: KEY_PATTERN.source }, custom: ['shaperUniqueKey'] },
        props: { ui: { base: 'font-mono' } },
      },
      { key: 'label', type: 'text', label: t('props.label') },
    )
    if (PLACEHOLDER_TYPES.has(s.type)) general.push({ key: 'placeholder', type: 'text', label: t('props.placeholder') })
    general.push(
      { key: 'description', type: 'text', label: t('props.description') },
      { key: 'help', type: 'text', label: t('props.help') },
      { key: enc('rules.required'), type: 'switch', label: t('props.required') },
    )
  }
  general.push(
    { key: SPAN, type: 'select', label: t('props.span'), searchable: false, options: { items: spanItems }, layout: { span: 6 } },
    { key: SPAN_MD, type: 'select', label: t('props.spanMd'), searchable: false, placeholder: t('props.spanInherit'), clearable: true, options: { items: spanItems }, layout: { span: 6 } },
  )

  let specific = typeof block?.properties === 'function' ? block.properties(state.locale.value) : (block?.properties ?? [])
  if (hasRegistry.value && hasSourceProp) specific = withSourcePicker(specific)

  const others = [...new Set(state.keys.value.filter(k => k !== s.key))]
  const logic: FormSchema = [
    {
      key: C_FIELD,
      type: 'select',
      label: t('props.condField'),
      placeholder: t('props.condAlways'),
      clearable: true,
      options: { items: others },
    },
    {
      key: C_OP,
      type: 'select',
      label: t('props.condOp'),
      options: { items: OPS.map(op => ({ label: t(`op.${op}`), value: op })) },
      visibleWhen: { field: C_FIELD, empty: false },
      layout: { span: 6 },
    },
    {
      key: C_VALUE,
      type: 'text',
      label: t('props.condValue'),
      visibleWhen: { all: [{ field: C_FIELD, empty: false }, { field: C_OP, in: ['is', 'isNot', 'includes'] }] },
      layout: { span: 6 },
    },
  ]

  return compact([
    { type: 'section', key: 'general', title: t('props.general'), children: general },
    ...(specific.length ? [{ type: 'section' as const, key: 'specific', title: t('props.specific'), children: encodeKeys(specific) }] : []),
    ...(simpleCondition ? [{ type: 'section' as const, key: 'logic', title: t('props.logic'), children: logic }] : []),
  ])
})

/**
 * Registry mode: `options.source` becomes a picker of registered sources, static items hide while a source
 * is chosen, and each source param gets a "pass value from field" select (manual dependsOn is managed for you).
 */
function withSourcePicker(nodes: FormSchema): FormSchema {
  const loc = state.locale.value
  const items = Object.entries(registry.value).map(([name, def]) => ({
    value: name,
    label: text(loc, def.label) || name,
    description: text(loc, def.description) || undefined,
  }))
  const current = currentSource.value
  if (current && !registry.value[current]) items.push({ value: current, label: current, description: t('props.sourceUnknown') })

  const others = [...new Set(state.keys.value.filter(k => k !== s.key))]
  const picker: FormSchema = [
    {
      key: SRC,
      type: 'select',
      label: t('props.source'),
      placeholder: t('props.sourceNone'),
      clearable: true,
      searchable: false,
      options: { items },
    },
    ...currentParams.value.map(p => ({
      key: PARAM + p.name,
      type: 'select' as const,
      label: t('props.paramBind', { param: text(loc, p.label) || p.name }),
      help: t('props.paramHelp'),
      placeholder: t('props.paramNone'),
      clearable: true,
      options: { items: others },
    })),
  ]
  const out: FormSchema = []
  for (const n of nodes) {
    const key = 'key' in n ? n.key : undefined
    if (key === 'options.dependsOn') continue
    if (key === 'options.source') { out.unshift(...picker); continue }
    if (key === 'options.items') { out.push({ ...n, visibleWhen: { field: SRC, empty: true } } as SchemaNode); continue }
    out.push(n)
  }
  return out
}

// ── read node → flat panel values ──
function collectKeys(nodes: FormSchema, out: string[] = []): string[] {
  for (const n of nodes) {
    if ('children' in n && Array.isArray(n.children)) collectKeys(n.children as FormSchema, out)
    else if ('key' in n && typeof n.key === 'string') out.push(n.key)
  }
  return out
}

function read(): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const key of collectKeys(schema.value)) {
    if (!isSpecial(key)) values[key] = getPath(s, dec(key)) ?? null
  }
  values[SRC] = currentSource.value
  for (const p of currentParams.value) values[PARAM + p.name] = paramField(s.options?.params?.[p.name])

  const span = s.layout?.span
  values[SPAN] = typeof span === 'number' ? span : (span?.base ?? 12)
  values[SPAN_MD] = typeof span === 'object' ? (span.md ?? null) : null

  if (vw && simpleCondition) {
    const c = vw as Record<string, unknown>
    let op: Op = 'is'
    if ('isNot' in c) op = 'isNot'
    else if ('includes' in c) op = 'includes'
    else if ('empty' in c) op = c.empty ? 'empty' : 'notEmpty'
    values[C_FIELD] = c.field
    values[C_OP] = op
    values[C_VALUE] = op === 'is' || op === 'isNot' || op === 'includes' ? String(c[op] ?? '') : null
  }
  else {
    values[C_FIELD] = null
    values[C_OP] = 'is'
    values[C_VALUE] = null
  }
  return values
}

const values = ref<Record<string, unknown>>(read())

// ── write flat panel values → node ──
watch(values, (v) => {
  for (const [key, value] of Object.entries(v)) {
    if (isSpecial(key)) continue
    // a field fed by an API keeps no static items
    if (key === enc('options.items') && hasRegistry.value && v[SRC]) continue
    // only valid keys reach the schema; empty or malformed ones would break the canvas and payload
    if (key === 'key' && !KEY_PATTERN.test(String(value ?? ''))) continue
    setPath(s, dec(key), value)
  }

  if (hasRegistry.value && hasSourceProp) {
    const src = (v[SRC] as string | null) || null
    currentSource.value = src
    setPath(s, 'options.source', src)
    if (src) setPath(s, 'options.items', null)
    // rebuild params + dependsOn from the bindings of the chosen source only
    const params: Record<string, string> = {}
    const parents: string[] = []
    for (const p of src ? registry.value[src]?.params ?? [] : []) {
      const field = v[PARAM + p.name] as string | null
      if (!field) continue
      params[p.name] = `{{${field}}}`
      if (!parents.includes(field)) parents.push(field)
    }
    setPath(s, 'options.params', Object.keys(params).length ? params : null)
    setPath(s, 'options.dependsOn', parents.length ? parents : null)
  }

  const base = Number(v[SPAN] ?? 12)
  const md = v[SPAN_MD] == null ? null : Number(v[SPAN_MD])
  setPath(s, 'layout.span', md ? { base, md } : base === 12 ? null : base)

  if (simpleCondition) {
    const field = v[C_FIELD] as string | null
    const op = (v[C_OP] as Op | null) ?? 'is'
    if (!field) {
      setPath(s, 'visibleWhen', null)
    }
    else {
      const cond: Record<string, unknown> = { field }
      if (op === 'empty' || op === 'notEmpty') cond.empty = op === 'empty'
      else cond[op] = v[C_VALUE] ?? ''
      s.visibleWhen = cond
    }
  }
}, { deep: true })

/** Keys of every other field — read live, since validation can run before this edit syncs to the tree */
function otherKeys(): Set<string> {
  const keys = new Set<string>()
  walk(state.nodes.value, (n) => {
    if (n.id !== props.node.id && isFieldType(n.schema.type) && n.schema.key) keys.add(String(n.schema.key))
  })
  return keys
}

const rules = {
  shaperUniqueKey: (value: unknown) => (otherKeys().has(String(value)) ? t('props.keyDup') : true),
}
</script>

<template>
  <div class="shaper-props space-y-3">
    <SfForm v-model="values" :schema="schema" :rules="rules" :locale="state.locale.value" mode="edit" :focus-on-error="false" />
    <UAlert
      v-if="!simpleCondition"
      color="neutral"
      variant="subtle"
      icon="i-lucide-braces"
      :title="t('props.logic')"
      :description="t('props.complexCond')"
    />
  </div>
</template>

<style>
/* schema-form renders sections as cards; in the narrow inspector they become flat groups */
.shaper-props section[data-sf-section] {
  border: 0;
  border-radius: 0;
  background: transparent;
  padding: 0;
}
.shaper-props section[data-sf-section] ~ section[data-sf-section] {
  border-top: 1px solid var(--ui-border);
  padding-top: 1rem;
}
.shaper-props section[data-sf-section] > header {
  margin-bottom: 0.75rem;
}
.shaper-props section[data-sf-section] > header h3 {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ui-text-muted);
}
.shaper-props .grid {
  column-gap: 0.75rem;
  row-gap: 0.875rem;
}
.shaper-props form > .grid {
  row-gap: 1rem;
}
</style>
