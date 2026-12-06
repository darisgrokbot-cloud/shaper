import { describe, expect, it } from 'vitest'
import {
  clean,
  cloneNode,
  duplicateKeys,
  fieldKeys,
  findNode,
  findParent,
  isContainerType,
  isEmpty,
  isFieldType,
  moveAmongSiblings,
  moveIntoPrevSibling,
  moveOutOfParent,
  neighborAfterRemove,
  nextKey,
  nodeLabel,
  nodeLevel,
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

  it('findParent / nodeLevel / nodeLabel', () => {
    const nodes = sampleTree()
    const child = nodes[0]!.children![0]!
    expect(findParent(nodes, child.id)?.node.schema.title).toBe('A')
    expect(findParent(nodes, nodes[0]!.id)).toBeNull()
    expect(nodeLevel(nodes, child.id)).toBe(2)
    expect(nodeLevel(nodes, nodes[1]!.id)).toBe(1)
    expect(nodeLabel(child)).toBe('A')
    expect(nodeLabel(nodes[0]!)).toBe('A')
  })

  it('moveAmongSiblings swaps within the same list', () => {
    const nodes = sampleTree()
    const a = nodes[0]!.children![0]!
    const b = nodes[0]!.children![1]!
    expect(moveAmongSiblings(nodes, a.id, 1)?.index).toBe(1)
    expect(nodes[0]!.children!.map(n => n.schema.key)).toEqual(['b', 'a'])
    expect(moveAmongSiblings(nodes, a.id, 1)).toBeNull()
    expect(moveAmongSiblings(nodes, b.id, 1)?.index).toBe(1)
    expect(nodes[0]!.children!.map(n => n.schema.key)).toEqual(['a', 'b'])
  })

  it('moveIntoPrevSibling nests into the previous container', () => {
    const nodes = sampleTree()
    const field = nodes[1]!
    const result = moveIntoPrevSibling(nodes, field.id)
    expect(result).not.toBeNull()
    expect(nodes).toHaveLength(1)
    expect(nodes[0]!.children).toHaveLength(3)
    expect(nodes[0]!.children![2]!.schema.key).toBe('c')
    expect(result!.index).toBe(2)
    // Cannot move into a non-container previous sibling
    expect(moveIntoPrevSibling(nodes, nodes[0]!.children![1]!.id)).toBeNull()
  })

  it('moveOutOfParent lifts a child after its container', () => {
    const nodes = sampleTree()
    const child = nodes[0]!.children![1]!
    const result = moveOutOfParent(nodes, child.id)
    expect(result).not.toBeNull()
    expect(nodes.map(n => n.schema.key ?? n.schema.title)).toEqual(['A', 'b', 'c'])
    expect(nodes[0]!.children).toHaveLength(1)
    expect(result!.formerParent.schema.title).toBe('A')
    expect(moveOutOfParent(nodes, nodes[0]!.id)).toBeNull()
  })

  it('neighborAfterRemove prefers next, then previous, then parent', () => {
    const nodes = sampleTree()
    const kids = nodes[0]!.children!
    expect(neighborAfterRemove(nodes, kids[0]!.id)).toBe(kids[1]!.id)
    expect(neighborAfterRemove(nodes, kids[1]!.id)).toBe(kids[0]!.id)
    // Remove both children conceptually: only parent remains as neighbor of last child
    const only = schemaToShaper([{ type: 'section', title: 'Solo', children: [{ key: 'x', type: 'text', label: 'X' }] }])
    expect(neighborAfterRemove(only, only[0]!.children![0]!.id)).toBe(only[0]!.id)
  })
})
