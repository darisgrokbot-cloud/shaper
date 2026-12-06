/**
 * @vitest-environment happy-dom
 */
import { createApp, defineComponent, h, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { createShaperState } from '../src/runtime/composables/useShaperState'
import { exportSchema } from '../src/runtime/core/serialize'
import { shaperToSchema } from '../src/runtime/core/tree'
import type { FormSchema, ShaperNode } from '../src/runtime/core/types'

/**
 * Expected leave-request schema (field types/props from
 * https://schema-form.stackcloud.cc/docs/template-leave).
 * Built only via the builder state/tree API in the test body — this constant is the assertion target.
 */
const expectedLeaveSchema: FormSchema = [
  {
    type: 'radio',
    key: 'leave_type',
    label: 'ประเภทการลา',
    rules: { required: true },
    options: {
      items: [
        { label: 'ลาป่วย', value: 'sick' },
        { label: 'ลากิจ', value: 'personal' },
        { label: 'ลาพักร้อน', value: 'vacation' },
      ],
    },
  },
  {
    type: 'date-range',
    key: 'period',
    label: 'ช่วงวันที่ลา',
    rules: { required: true },
  },
  {
    type: 'switch',
    key: 'half_day',
    label: 'ลาครึ่งวัน',
    layout: { span: { base: 12, md: 6 } },
  },
  {
    type: 'radio',
    key: 'half',
    label: 'ช่วงเวลา',
    visibleWhen: { field: 'half_day', is: true },
    clearWhenHidden: true,
    rules: { required: true },
    layout: { span: { base: 12, md: 6 } },
    options: {
      items: [
        { label: 'เช้า', value: 'am' },
        { label: 'บ่าย', value: 'pm' },
      ],
    },
  },
  {
    type: 'textarea',
    key: 'reason',
    label: 'เหตุผลการลา',
    rows: 3,
    requiredWhen: { field: 'leave_type', in: ['personal', 'sick'] },
    rules: { maxLength: 300 },
    counter: true,
  },
  {
    type: 'checkbox',
    key: 'medical_cert',
    label: 'มีใบรับรองแพทย์',
    visibleWhen: { field: 'leave_type', is: 'sick' },
  },
  {
    type: 'autocomplete',
    key: 'backup_id',
    label: 'ผู้ปฏิบัติงานแทน',
    options: {
      source: 'employees',
      map: { label: 'full_name', value: 'id', description: 'position' },
    },
  },
]

function withShaperState<T>(fn: (state: ReturnType<typeof createShaperState>) => T): T {
  let result!: T
  const Root = defineComponent({
    setup() {
      const state = createShaperState({
        initial: [],
        locale: ref('th'),
        blocks: ref(undefined),
        sources: ref(undefined),
      })
      result = fn(state)
      return () => h('div')
    },
  })
  const el = document.createElement('div')
  const app = createApp(Root)
  app.mount(el)
  app.unmount()
  return result
}

/** Apply a declarative field body onto a node created from the palette, preserving builder-assigned id. */
function applyField(node: ShaperNode, field: Record<string, unknown>) {
  const { type, key, ...rest } = field
  node.schema = { type: String(type), key, ...rest } as ShaperNode['schema']
}

describe('leave request parity (builder state/tree API)', () => {
  it('builds the leave form only through state/tree APIs and matches the reference schema', () => {
    const { schema, document } = withShaperState((state) => {
      // 1. radio — leave type
      state.add('radio')
      applyField(state.nodes.value[0]!, {
        type: 'radio',
        key: 'leave_type',
        label: 'ประเภทการลา',
        rules: { required: true },
        options: {
          items: [
            { label: 'ลาป่วย', value: 'sick' },
            { label: 'ลากิจ', value: 'personal' },
            { label: 'ลาพักร้อน', value: 'vacation' },
          ],
        },
      })

      // 2. date-range
      state.add('date-range')
      applyField(state.nodes.value[1]!, {
        type: 'date-range',
        key: 'period',
        label: 'ช่วงวันที่ลา',
        rules: { required: true },
      })

      // 3. half-day switch
      state.add('switch')
      applyField(state.nodes.value[2]!, {
        type: 'switch',
        key: 'half_day',
        label: 'ลาครึ่งวัน',
        layout: { span: { base: 12, md: 6 } },
      })

      // 4. dependent radio with visibleWhen + clearWhenHidden
      state.add('radio')
      applyField(state.nodes.value[3]!, {
        type: 'radio',
        key: 'half',
        label: 'ช่วงเวลา',
        visibleWhen: { field: 'half_day', is: true },
        clearWhenHidden: true,
        rules: { required: true },
        layout: { span: { base: 12, md: 6 } },
        options: {
          items: [
            { label: 'เช้า', value: 'am' },
            { label: 'บ่าย', value: 'pm' },
          ],
        },
      })

      // 5. textarea with requiredWhen + character counter
      state.add('textarea')
      applyField(state.nodes.value[4]!, {
        type: 'textarea',
        key: 'reason',
        label: 'เหตุผลการลา',
        rows: 3,
        requiredWhen: { field: 'leave_type', in: ['personal', 'sick'] },
        rules: { maxLength: 300 },
        counter: true,
      })

      // 6. checkbox acknowledgement (medical certificate when sick)
      state.add('checkbox')
      applyField(state.nodes.value[5]!, {
        type: 'checkbox',
        key: 'medical_cert',
        label: 'มีใบรับรองแพทย์',
        visibleWhen: { field: 'leave_type', is: 'sick' },
      })

      // 7. employee autocomplete bound to named API source
      state.add('autocomplete')
      applyField(state.nodes.value[6]!, {
        type: 'autocomplete',
        key: 'backup_id',
        label: 'ผู้ปฏิบัติงานแทน',
        options: {
          source: 'employees',
          map: { label: 'full_name', value: 'id', description: 'position' },
        },
      })

      state.commit()
      const schema = shaperToSchema(state.nodes.value)
      return { schema, document: exportSchema(schema) }
    })

    expect(schema).toEqual(expectedLeaveSchema)
    expect(document.schemaVersion).toBe(1)
    expect(document.fields).toEqual(expectedLeaveSchema)

    // Spot-check the capabilities called out in the release checklist
    const half = schema.find(n => (n as any).key === 'half') as any
    expect(half.visibleWhen).toEqual({ field: 'half_day', is: true })
    expect(half.clearWhenHidden).toBe(true)

    const reason = schema.find(n => (n as any).key === 'reason') as any
    expect(reason.requiredWhen).toEqual({ field: 'leave_type', in: ['personal', 'sick'] })
    expect(reason.counter).toBe(true)

    const backup = schema.find(n => (n as any).key === 'backup_id') as any
    expect(backup.options.source).toBe('employees')
  })
})
