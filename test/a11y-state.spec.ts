/**
 * @vitest-environment happy-dom
 */
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createShaperState } from '../src/runtime/composables/useShaperState'
import { findNode, moveIntoPrevSibling, schemaToShaper, shaperToSchema } from '../src/runtime/core/tree'
import { translate } from '../src/runtime/core/i18n'
import type { FormSchema } from '../src/runtime/core/types'

function withState<T>(initial: FormSchema, run: (state: ReturnType<typeof createShaperState>) => T | Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const Host = defineComponent({
      setup() {
        const state = createShaperState({
          initial,
          locale: ref('en'),
          blocks: ref(undefined),
          sources: ref(undefined),
        })
        Promise.resolve()
          .then(() => run(state))
          .then(resolve, reject)
          .finally(() => app.unmount())
        return () => h('div')
      },
    })
    const app = createApp(Host)
    app.mount(document.createElement('div'))
  })
}

describe('shaper state keyboard moves', () => {
  const initial: FormSchema = [
    {
      type: 'section',
      title: 'Details',
      children: [
        { key: 'leave_type', type: 'text', label: 'Leave type' },
        { key: 'note', type: 'text', label: 'Note' },
      ],
    },
    { key: 'extra', type: 'text', label: 'Extra' },
  ]

  it('moveDown / moveUp update order and announce', async () => {
    await withState(initial, async (state) => {
      const section = state.nodes.value[0]!
      const leave = section.children![0]!
      state.select(leave.id)
      expect(state.moveDown(leave.id)).toBe(true)
      expect(section.children!.map(n => n.schema.key)).toEqual(['note', 'leave_type'])
      await nextTick()
      expect(state.announcement.value).toContain('Leave type')
      expect(state.announcement.value).toContain('position 2 of 2')
      expect(state.announcement.value).toContain('Details')
      expect(state.moveUp(leave.id)).toBe(true)
      expect(section.children!.map(n => n.schema.key)).toEqual(['leave_type', 'note'])
    })
  })

  it('moveInto / moveOut nest and lift through tree ops (undoable)', async () => {
    await withState(initial, async (state) => {
      const extra = state.nodes.value[1]!
      expect(state.canMoveInto(extra.id)).toBe(true)
      expect(state.moveInto(extra.id)).toBe(true)
      expect(state.nodes.value).toHaveLength(1)
      expect(state.nodes.value[0]!.children!.map(n => n.schema.key)).toEqual(['leave_type', 'note', 'extra'])
      await nextTick()
      expect(state.announcement.value).toMatch(/Moved "Extra" into "Details"/)

      expect(state.moveOut(extra.id)).toBe(true)
      expect(shaperToSchema(state.nodes.value)).toEqual(initial)
      await nextTick()
      expect(state.announcement.value).toMatch(/out of "Details"/)

      state.undo()
      expect(state.nodes.value[0]!.children!).toHaveLength(3)
      state.redo()
      expect(state.nodes.value).toHaveLength(2)
    })
  })

  it('remove focuses a neighbor and duplicate selects the copy', async () => {
    await withState(initial, async (state) => {
      const leave = state.nodes.value[0]!.children![0]!
      const note = state.nodes.value[0]!.children![1]!
      state.remove(leave.id)
      expect(state.selectedId.value).toBe(note.id)
      expect(state.focusedId.value).toBe(note.id)
      await nextTick()
      expect(state.announcement.value).toContain('Deleted "Leave type"')

      state.duplicate(note.id)
      const copy = state.nodes.value[0]!.children![1]!
      expect(state.selectedId.value).toBe(copy.id)
      expect(copy.schema.key).not.toBe('note')
      await nextTick()
      expect(state.announcement.value).toContain('Duplicated')
    })
  })

  it('add from palette inserts relative to selection and focuses the new node', async () => {
    await withState(initial, async (state) => {
      state.select(state.nodes.value[0]!.children![0]!.id)
      state.add('text')
      const kids = state.nodes.value[0]!.children!
      expect(kids).toHaveLength(3)
      expect(kids[1]!.schema.type).toBe('text')
      expect(state.focusedId.value).toBe(kids[1]!.id)
      await nextTick()
      expect(state.announcement.value).toMatch(/Inserted/)
    })
  })

  it('focusSibling / focusChild / focusParent drive roving focus without selecting', async () => {
    await withState(initial, async (state) => {
      const section = state.nodes.value[0]!
      const leave = section.children![0]!
      const note = section.children![1]!
      state.focus(leave.id, { requestDom: false })
      state.focusSibling(leave.id, 1)
      expect(state.focusedId.value).toBe(note.id)
      expect(state.selectedId.value).toBeNull()
      state.focusParent(note.id)
      expect(state.focusedId.value).toBe(section.id)
      state.focusChild(section.id)
      expect(state.focusedId.value).toBe(leave.id)
    })
  })
})

describe('localized announcements', () => {
  it('renders th and en move messages', () => {
    const vars = { name: 'Leave type', pos: '3', size: '5', scope: 'Details' }
    expect(translate('en', 'a11y.moved', vars)).toBe('Moved "Leave type" to position 3 of 5 in "Details"')
    expect(translate('th', 'a11y.moved', vars)).toBe('ย้าย "Leave type" ไปตำแหน่งที่ 3 จาก 5 ใน "Details"')
  })
})

describe('treeitem-ish component wiring', () => {
  it('exposes aria attrs via a lightweight stub using @vue/test-utils', async () => {
    const TreeItemStub = defineComponent({
      props: {
        label: String,
        level: Number,
        index: Number,
        setsize: Number,
        selected: Boolean,
        tabIndex: { type: Number, default: -1 },
      },
      template: `
        <div
          role="treeitem"
          :tabindex="tabIndex"
          :aria-level="level"
          :aria-posinset="index + 1"
          :aria-setsize="setsize"
          :aria-selected="selected"
          :aria-label="label"
        >{{ label }}</div>
      `,
    })

    const wrapper = mount(TreeItemStub, {
      props: {
        label: 'Leave type',
        level: 2,
        index: 0,
        setsize: 5,
        selected: true,
        tabIndex: 0,
      },
    })

    const el = wrapper.get('[role="treeitem"]')
    expect(el.attributes('aria-level')).toBe('2')
    expect(el.attributes('aria-posinset')).toBe('1')
    expect(el.attributes('aria-setsize')).toBe('5')
    expect(el.attributes('aria-selected')).toBe('true')
    expect(el.attributes('tabindex')).toBe('0')
    expect(el.attributes('aria-label')).toBe('Leave type')
  })
})

describe('findNode still resolves after keyboard moves', () => {
  it('keeps stable ids across moveInto', () => {
    const nodes = schemaToShaper([
      { type: 'section', title: 'S', children: [{ key: 'a', type: 'text', label: 'A' }] },
      { key: 'b', type: 'text', label: 'B' },
    ])
    const id = nodes[1]!.id
    moveIntoPrevSibling(nodes, id)
    expect(findNode(nodes, id)?.node.schema.key).toBe('b')
  })
})
