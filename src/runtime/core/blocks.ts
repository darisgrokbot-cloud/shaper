import type { FormSchema } from '@stackcloud/schema-form'
import { translate, type MessageKey } from './i18n'
import type { ShaperBlock, ShaperBlockGroup, ShaperLocale } from './types'

/** Typed helper for declaring custom blocks */
export function defineShaperBlock(block: ShaperBlock): ShaperBlock {
  return block
}

export const GROUP_ORDER: ShaperBlockGroup[] = ['layout', 'input', 'choice', 'datetime', 'advanced']

type P = (t: (k: MessageKey) => string) => FormSchema

/** Wrap a property builder so it receives a translator for the active locale */
function props(build: P) {
  return (locale: ShaperLocale) => build(k => translate(locale, k))
}

const num = (key: string, label: MessageKey, span = 6): P => t => [
  { key, type: 'number', label: t(label), layout: { span } },
]

const lengthRules: P = t => [
  ...num('rules.minLength', 'props.minLength')(t),
  ...num('rules.maxLength', 'props.maxLength')(t),
]

const optionProps: P = t => [
  { key: 'options.items', type: 'tags', label: t('props.options'), help: t('props.optionsHelp') },
  { key: 'options.source', type: 'text', label: t('props.source'), help: t('props.sourceHelp') },
  { key: 'options.dependsOn', type: 'tags', label: t('props.dependsOn') },
]

const orientation: P = t => [
  {
    key: 'orientation',
    type: 'radio',
    label: t('props.orientation'),
    orientation: 'horizontal',
    options: { items: [
      { label: t('props.horizontal'), value: 'horizontal' },
      { label: t('props.vertical'), value: 'vertical' },
    ] },
  },
]

const minMaxStep: P = t => [
  ...num('min', 'props.min', 4)(t),
  ...num('max', 'props.max', 4)(t),
  ...num('step', 'props.step', 4)(t),
]

export const builtinBlocks: ShaperBlock[] = [
  // ── layout ──
  {
    type: 'section',
    label: { th: 'Section', en: 'Section' },
    icon: 'i-lucide-panel-top',
    group: 'layout',
    container: true,
    layoutOnly: true,
    defaults: () => ({ title: '' }),
    properties: props(t => [
      { key: 'title', type: 'text', label: t('props.title2') },
      { key: 'description', type: 'text', label: t('props.description') },
      { key: 'collapsible', type: 'switch', label: t('props.collapsible'), layout: { span: 6 } },
      { key: 'defaultOpen', type: 'switch', label: t('props.defaultOpen'), layout: { span: 6 }, visibleWhen: { field: 'collapsible', is: true } },
    ]),
  },
  {
    type: 'row',
    label: { th: 'แถว (Row)', en: 'Row' },
    icon: 'i-lucide-columns-3',
    group: 'layout',
    container: true,
    layoutOnly: true,
  },
  {
    type: 'slot',
    label: { th: 'Slot', en: 'Slot' },
    icon: 'i-lucide-square-dashed',
    group: 'layout',
    layoutOnly: true,
    defaults: () => ({ name: 'custom' }),
    properties: props(t => [
      { key: 'name', type: 'text', label: t('props.slotName'), rules: { required: true } },
    ]),
  },

  // ── text & number ──
  {
    type: 'text',
    label: { th: 'ข้อความ', en: 'Text' },
    icon: 'i-lucide-type',
    group: 'input',
    properties: props(t => [
      ...lengthRules(t),
      { key: 'rules.pattern', type: 'text', label: t('props.pattern'), placeholder: '^[A-Z]{3}$' },
      { key: 'counter', type: 'switch', label: t('props.counter') },
    ]),
  },
  {
    type: 'textarea',
    label: { th: 'ข้อความหลายบรรทัด', en: 'Textarea' },
    icon: 'i-lucide-text',
    group: 'input',
    properties: props(t => [
      ...num('rows', 'props.rows')(t),
      { key: 'autoresize', type: 'switch', label: t('props.autoresize'), layout: { span: 6 } },
      ...lengthRules(t),
      { key: 'counter', type: 'switch', label: t('props.counter') },
    ]),
  },
  { type: 'email', label: { th: 'อีเมล', en: 'Email' }, icon: 'i-lucide-at-sign', group: 'input', defaults: () => ({ rules: { email: true } }) },
  { type: 'tel', label: { th: 'เบอร์โทร', en: 'Phone' }, icon: 'i-lucide-phone', group: 'input', properties: props(lengthRules) },
  { type: 'url', label: { th: 'URL', en: 'URL' }, icon: 'i-lucide-link', group: 'input', defaults: () => ({ rules: { url: true } }) },
  { type: 'password', label: { th: 'รหัสผ่าน', en: 'Password' }, icon: 'i-lucide-key-round', group: 'input', properties: props(lengthRules) },
  {
    type: 'number',
    label: { th: 'ตัวเลข', en: 'Number' },
    icon: 'i-lucide-hash',
    group: 'input',
    properties: props(t => [
      ...minMaxStep(t),
      { key: 'rules.integer', type: 'switch', label: t('props.integer') },
    ]),
  },
  { type: 'money', label: { th: 'จำนวนเงิน', en: 'Money' }, icon: 'i-lucide-banknote', group: 'input', properties: props(minMaxStep) },

  // ── choice ──
  {
    type: 'select',
    label: { th: 'Dropdown', en: 'Select' },
    icon: 'i-lucide-chevrons-up-down',
    group: 'choice',
    defaults: () => ({ options: { items: ['A', 'B', 'C'] } }),
    properties: props(t => [
      ...optionProps(t),
      { key: 'multiple', type: 'switch', label: t('props.multiple'), layout: { span: 6 } },
      { key: 'clearable', type: 'switch', label: t('props.clearable'), layout: { span: 6 } },
    ]),
  },
  {
    type: 'autocomplete',
    label: { th: 'ค้นหาและเลือก', en: 'Autocomplete' },
    icon: 'i-lucide-search',
    group: 'choice',
    defaults: () => ({ options: { items: ['A', 'B', 'C'] } }),
    properties: props(t => [
      ...optionProps(t),
      { key: 'multiple', type: 'switch', label: t('props.multiple'), layout: { span: 6 } },
      { key: 'clearable', type: 'switch', label: t('props.clearable'), layout: { span: 6 } },
    ]),
  },
  {
    type: 'radio',
    label: { th: 'Radio', en: 'Radio' },
    icon: 'i-lucide-circle-dot',
    group: 'choice',
    defaults: () => ({ options: { items: ['A', 'B'] } }),
    properties: props(t => [...optionProps(t), ...orientation(t)]),
  },
  {
    type: 'checkbox-group',
    label: { th: 'Checkbox หลายตัว', en: 'Checkbox group' },
    icon: 'i-lucide-list-checks',
    group: 'choice',
    defaults: () => ({ options: { items: ['A', 'B'] } }),
    properties: props(t => [
      ...optionProps(t),
      ...orientation(t),
      ...num('rules.minItems', 'props.minItems')(t),
      ...num('rules.maxItems', 'props.maxItems')(t),
    ]),
  },
  { type: 'checkbox', label: { th: 'Checkbox', en: 'Checkbox' }, icon: 'i-lucide-square-check', group: 'choice' },
  { type: 'switch', label: { th: 'สวิตช์', en: 'Switch' }, icon: 'i-lucide-toggle-right', group: 'choice' },

  // ── date & time ──
  { type: 'date', label: { th: 'วันที่', en: 'Date' }, icon: 'i-lucide-calendar', group: 'datetime' },
  { type: 'date-range', label: { th: 'ช่วงวันที่', en: 'Date range' }, icon: 'i-lucide-calendar-range', group: 'datetime' },
  { type: 'time', label: { th: 'เวลา', en: 'Time' }, icon: 'i-lucide-clock', group: 'datetime' },
  { type: 'datetime', label: { th: 'วันที่และเวลา', en: 'Date & time' }, icon: 'i-lucide-calendar-clock', group: 'datetime' },

  // ── advanced ──
  {
    type: 'file',
    label: { th: 'อัปโหลดไฟล์', en: 'File upload' },
    icon: 'i-lucide-upload',
    group: 'advanced',
    properties: props(t => [
      { key: 'accept', type: 'text', label: t('props.accept'), placeholder: 'image/*,.pdf' },
      { key: 'multiple', type: 'switch', label: t('props.multiple') },
      ...num('maxSize', 'props.maxSize')(t),
      { key: 'maxFiles', type: 'number', label: t('props.maxFiles'), layout: { span: 6 }, visibleWhen: { field: 'multiple', is: true } },
    ]),
  },
  { type: 'tags', label: { th: 'แท็ก', en: 'Tags' }, icon: 'i-lucide-tags', group: 'advanced', properties: props(num('max', 'props.maxTags')) },
  {
    type: 'slider',
    label: { th: 'แถบเลื่อน', en: 'Slider' },
    icon: 'i-lucide-sliders-horizontal',
    group: 'advanced',
    defaults: () => ({ min: 0, max: 100 }),
    properties: props(t => [
      ...minMaxStep(t),
      { key: 'range', type: 'switch', label: t('props.range'), layout: { span: 6 } },
      { key: 'showValue', type: 'switch', label: t('props.showValue'), layout: { span: 6 } },
    ]),
  },
  {
    type: 'pin',
    label: { th: 'รหัส PIN / OTP', en: 'PIN / OTP' },
    icon: 'i-lucide-rectangle-ellipsis',
    group: 'advanced',
    defaults: () => ({ length: 6 }),
    properties: props(t => [
      ...num('length', 'props.length')(t),
      { key: 'mask', type: 'switch', label: t('props.mask'), layout: { span: 6 } },
    ]),
  },
  { type: 'color', label: { th: 'สี', en: 'Color' }, icon: 'i-lucide-palette', group: 'advanced' },
]

/** Types where a placeholder makes sense */
export const PLACEHOLDER_TYPES = new Set([
  'text', 'textarea', 'email', 'tel', 'url', 'password', 'number', 'money', 'select', 'autocomplete', 'tags',
])

/** Built-ins overridden/extended by user blocks of the same type */
export function mergeBlocks(extra: ShaperBlock[] = []): ShaperBlock[] {
  const map = new Map(builtinBlocks.map(b => [b.type, b]))
  for (const b of extra) map.set(b.type, { ...map.get(b.type), ...b })
  return [...map.values()]
}
