import { describe, expect, it } from 'vitest'
import {
  clean,
  cloneNode,
  duplicateKeys,
  fieldKeys,
  findNode,
  isContainerType,
  isEmpty,
  isFieldType,
  nextKey,
  schemaToShaper,
  setPath,
  shaperToSchema,
  walk,
} from '../src/runtime/core/tree'
import type { FormSchema, ShaperNode } from '../src/runtime/core/types'

describe('tree type helpers', () => {
  it('classifies containers and fields', () => {
    expect(isContainerType('section')).toBe(true)
    expect(isContainerType('row')).toBe(true)
    expect(isContainerType('text')).toBe(false)
    expect(isFieldType('text')).toBe(true)
    expect(isFieldType('slot')).toBe(false)
    expect(isFieldType('section')).toBe(false)
  })

  it('clean / isEmpty strip empties', () => {
    expect(isEmpty('')).toBe(true)
    expect(isEmpty([])).toBe(true)
    expect(isEmpty({})).toBe(true)
    expect(isEmpty(0)).toBe(false)
    expect(clean({ a: '', b: { c: null, d: 1 }, e: [] })).toEqual({ b: { d: 1 } })
  })
})

describe('schema ↔ shaper round-trip', () => {
  const schema: FormSchema = [
    {
      type: 'section',
      title: 'Info',
      children: [
        { key: 'name', type: 'text', label: 'Name', rules: { required: true } },
        { key: 'role', type: 'select', label: 'Role', options: { source: 'roles' } },
      ],
    },
  ]

  it('adds ids then drops them on export', () => {
    const tree = schemaToShaper(schema)
    expect(tree).toHaveLength(1)
    expect(tree[0]!.id).toMatch(/^n/)
    expect(tree[0]!.children).toHaveLength(2)
    expect(shaperToSchema(tree)).toEqual(schema)
  })

  it('preserves source names (declarative) and key order', () => {
    const out = shaperToSchema(schemaToShaper(schema))
    const role = (out[0] as { children: Array<{ key: string, options?: { source?: string } }> }).children[1]!
    expect(role.options?.source).toBe('roles')
    expect(Object.keys(role)[0]).toBe('type')
  })
})

describe('tree operations', () => {
  function sampleTree(): ShaperNode[] {
    return schemaToShaper([
      {
        type: 'section',
        title: 'A',
        children: [
          { key: 'a', type: 'text', label: 'A' },
          { key: 'b', type: 'text', label: 'B' },
        ],
      },
      { key: 'c', type: 'switch', label: 'C' },
    ])
  }

  it('walk / findNode / fieldKeys / duplicateKeys', () => {
    const nodes = sampleTree()
    const ids: string[] = []
    walk(nodes, n => ids.push(n.id))
    expect(ids).toHaveLength(4)

    const hit = findNode(nodes, nodes[0]!.children![1]!.id)
    expect(hit?.node.schema.key).toBe('b')
    expect(hit?.index).toBe(1)

    expect(fieldKeys(nodes)).toEqual(['a', 'b', 'c'])
    expect(duplicateKeys(nodes).size).toBe(0)

    nodes[1]!.schema.key = 'a'
    expect([...duplicateKeys(nodes)]).toEqual(['a'])
  })

  it('nextKey and cloneNode assign fresh keys and ids', () => {
    expect(nextKey('text', ['text_1', 'text_2'])).toBe('text_3')
    const nodes = sampleTree()
    const original = nodes[0]!.children![0]!
    const copy = cloneNode(original, new Set(fieldKeys(nodes)))
    expect(copy.id).not.toBe(original.id)
    expect(copy.schema.key).toBe('a_1')
  })

  it('setPath writes and prunes empty parents', () => {
    const obj: Record<string, any> = {}
    setPath(obj, 'rules.required', true)
    expect(obj).toEqual({ rules: { required: true } })
    setPath(obj, 'rules.required', false)
    expect(obj).toEqual({})
  })
})
