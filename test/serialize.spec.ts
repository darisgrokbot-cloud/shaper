import { describe, expect, it } from 'vitest'
import {
  SCHEMA_VERSION,
  exportSchema,
  importSchema,
  isImportOk,
  stringifySchema,
} from '../src/runtime/core/serialize'
import type { FormSchema } from '../src/runtime/core/types'

const sample: FormSchema = [
  { key: 'title', type: 'text', label: 'Title', rules: { required: true }, customMeta: 'keep-me' } as any,
  { key: 'owner', type: 'autocomplete', label: 'Owner', options: { source: 'employees' } },
]

describe('exportSchema / stringifySchema', () => {
  it('wraps fields with schemaVersion 1', () => {
    const doc = exportSchema(sample)
    expect(doc.schemaVersion).toBe(SCHEMA_VERSION)
    expect(doc.schemaVersion).toBe(1)
    expect(doc.fields).toHaveLength(2)
    expect(JSON.parse(stringifySchema(sample)).schemaVersion).toBe(1)
  })

  it('strips functions so output stays declarative JSON', () => {
    const dirty = [
      {
        key: 'x',
        type: 'text',
        rules: { required: true, custom: () => true },
        options: { source: 'employees', load: () => [] },
        onChange: () => {},
      },
    ] as any
    const doc = exportSchema(dirty)
    const json = JSON.stringify(doc)
    expect(json).not.toContain('function')
    expect(doc.fields[0]).toMatchObject({
      key: 'x',
      type: 'text',
      rules: { required: true },
      options: { source: 'employees' },
    })
    expect((doc.fields[0] as any).onChange).toBeUndefined()
    expect((doc.fields[0] as any).rules.custom).toBeUndefined()
  })
})

describe('importSchema', () => {
  it('accepts versioned documents', () => {
    const result = importSchema({ schemaVersion: 1, fields: sample })
    expect(isImportOk(result)).toBe(true)
    expect(result.schemaVersion).toBe(1)
    expect(result.fields).toEqual(exportSchema(sample).fields)
  })

  it('treats missing schemaVersion as v1', () => {
    const fromArray = importSchema(sample)
    expect(isImportOk(fromArray)).toBe(true)
    expect(fromArray.schemaVersion).toBe(1)
    expect(fromArray.warnings.some(w => /schemaVersion/i.test(w))).toBe(true)

    const fromFields = importSchema({ fields: sample })
    expect(isImportOk(fromFields)).toBe(true)
    expect(fromFields.schemaVersion).toBe(1)
  })

  it('keeps unknown keys on valid items', () => {
    const result = importSchema([
      { key: 'a', type: 'text', label: 'A', futureFlag: true, nested: { x: 1 } },
    ])
    expect(result.fields[0]).toMatchObject({ futureFlag: true, nested: { x: 1 } })
  })

  it('reports per-item errors without failing the whole import', () => {
    const result = importSchema({
      schemaVersion: 1,
      fields: [
        { key: 'ok', type: 'text', label: 'OK' },
        null,
        { key: 'missing-type', label: 'Bad' },
        'nope',
        { key: 'also', type: 'switch', label: 'Also' },
      ],
    })
    expect(isImportOk(result)).toBe(true)
    expect(result.fields.map(f => (f as any).key)).toEqual(['ok', 'also'])
    expect(result.errors).toHaveLength(3)
    expect(result.errors.every(e => e.index >= 0)).toBe(true)
  })

  it('fails document-level on invalid JSON / shape', () => {
    const badJson = importSchema('{not json')
    expect(isImportOk(badJson)).toBe(false)
    expect(badJson.fields).toEqual([])

    const badShape = importSchema({ schemaVersion: 1, nope: true })
    expect(isImportOk(badShape)).toBe(false)

    const badVersion = importSchema({ schemaVersion: 'one', fields: sample })
    expect(isImportOk(badVersion)).toBe(false)
  })

  it('never evaluates code — function-looking strings stay strings', () => {
    const result = importSchema([
      { key: 'a', type: 'text', label: '() => alert(1)', help: 'new Function("return 1")' },
    ])
    expect(isImportOk(result)).toBe(true)
    expect((result.fields[0] as any).label).toBe('() => alert(1)')
    expect((result.fields[0] as any).help).toBe('new Function("return 1")')
  })

  it('imports nested containers with per-child error reporting', () => {
    const result = importSchema([
      {
        type: 'section',
        title: 'Box',
        children: [
          { key: 'good', type: 'text' },
          { label: 'no type' },
        ],
      },
    ])
    expect(isImportOk(result)).toBe(true)
    expect(result.fields).toHaveLength(1)
    expect((result.fields[0] as any).children).toHaveLength(1)
    expect(result.errors.some(e => /children\[1\]/.test(e.message))).toBe(true)
  })
})
