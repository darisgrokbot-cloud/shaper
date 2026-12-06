/**
 * @vitest-environment happy-dom
 */
import { describe, expect, it } from 'vitest'
import { isEditableTarget, resolveShaperKey, type KeyLike } from '../src/runtime/core/keyboard'

function key(partial: Partial<KeyLike> & Pick<KeyLike, 'key'>): KeyLike {
  return {
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...partial,
  }
}

describe('resolveShaperKey', () => {
  it('maps focus and selection keys', () => {
    expect(resolveShaperKey(key({ key: 'ArrowUp' }))).toEqual({ type: 'focusSibling', delta: -1 })
    expect(resolveShaperKey(key({ key: 'ArrowDown' }))).toEqual({ type: 'focusSibling', delta: 1 })
    expect(resolveShaperKey(key({ key: 'ArrowRight' }))).toEqual({ type: 'focusChild' })
    expect(resolveShaperKey(key({ key: 'ArrowLeft' }))).toEqual({ type: 'focusParent' })
    expect(resolveShaperKey(key({ key: 'Enter' }))).toEqual({ type: 'select' })
    expect(resolveShaperKey(key({ key: ' ' }))).toEqual({ type: 'select' })
    expect(resolveShaperKey(key({ key: 'Escape' }))).toEqual({ type: 'escapeCanvas' })
  })

  it('maps Alt move commands', () => {
    expect(resolveShaperKey(key({ key: 'ArrowUp', altKey: true }))).toEqual({ type: 'moveSibling', delta: -1 })
    expect(resolveShaperKey(key({ key: 'ArrowDown', altKey: true }))).toEqual({ type: 'moveSibling', delta: 1 })
    expect(resolveShaperKey(key({ key: 'ArrowRight', altKey: true }))).toEqual({ type: 'moveInto' })
    expect(resolveShaperKey(key({ key: 'ArrowLeft', altKey: true }))).toEqual({ type: 'moveOut' })
  })

  it('maps edit / history / help shortcuts', () => {
    expect(resolveShaperKey(key({ key: 'Delete' }))).toEqual({ type: 'remove' })
    expect(resolveShaperKey(key({ key: 'Backspace' }))).toEqual({ type: 'remove' })
    expect(resolveShaperKey(key({ key: 'd', metaKey: true }))).toEqual({ type: 'duplicate' })
    expect(resolveShaperKey(key({ key: 'd', ctrlKey: true }))).toEqual({ type: 'duplicate' })
    expect(resolveShaperKey(key({ key: 'z', metaKey: true }))).toEqual({ type: 'undo' })
    expect(resolveShaperKey(key({ key: 'z', metaKey: true, shiftKey: true }))).toEqual({ type: 'redo' })
    expect(resolveShaperKey(key({ key: 'y', ctrlKey: true }))).toEqual({ type: 'redo' })
    expect(resolveShaperKey(key({ key: '?' }))).toEqual({ type: 'help' })
  })

  it('ignores canvas keys while typing, but keeps Escape and history', () => {
    expect(resolveShaperKey(key({ key: 'ArrowDown' }), { inEditable: true })).toBeNull()
    expect(resolveShaperKey(key({ key: 'Delete' }), { inEditable: true })).toBeNull()
    expect(resolveShaperKey(key({ key: 'd', metaKey: true }), { inEditable: true })).toBeNull()
    expect(resolveShaperKey(key({ key: 'Escape' }), { inEditable: true })).toEqual({ type: 'escapeCanvas' })
    expect(resolveShaperKey(key({ key: 'z', metaKey: true }), { inEditable: true })).toBeNull()
  })

  it('limits non-design views to global shortcuts', () => {
    expect(resolveShaperKey(key({ key: 'ArrowDown' }), { designView: false })).toBeNull()
    expect(resolveShaperKey(key({ key: 'z', ctrlKey: true }), { designView: false })).toEqual({ type: 'undo' })
    expect(resolveShaperKey(key({ key: '?' }), { designView: false })).toEqual({ type: 'help' })
  })
})

describe('isEditableTarget', () => {
  it('detects inputs and contenteditable', () => {
    const input = document.createElement('input')
    const wrap = document.createElement('div')
    wrap.appendChild(input)
    expect(isEditableTarget(input)).toBe(true)
    expect(isEditableTarget(wrap)).toBe(false)

    const editable = document.createElement('div')
    editable.setAttribute('contenteditable', 'true')
    expect(isEditableTarget(editable)).toBe(true)
  })
})
