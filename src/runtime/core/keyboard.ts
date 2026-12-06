/**
 * Pure keyboard → action mapping for the canvas tree.
 * Kept free of Vue so unit tests can exercise every binding.
 */

export type ShaperKeyAction =
  | { type: 'focusSibling', delta: -1 | 1 }
  | { type: 'focusChild' }
  | { type: 'focusParent' }
  | { type: 'select' }
  | { type: 'escapeCanvas' }
  | { type: 'moveSibling', delta: -1 | 1 }
  | { type: 'moveInto' }
  | { type: 'moveOut' }
  | { type: 'remove' }
  | { type: 'duplicate' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'help' }

export interface KeyLike {
  key: string
  code?: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
}

/** True when the event target is (or is inside) an editable control */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  const el = target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]')
  return !!el
}

/**
 * Resolve a keydown on the design canvas / builder chrome.
 * Returns null when the key should pass through (or when typing in an editable).
 */
export function resolveShaperKey(
  e: KeyLike,
  opts: { inEditable?: boolean, designView?: boolean } = {},
): ShaperKeyAction | null {
  const { inEditable = false, designView = true } = opts
  const mod = e.metaKey || e.ctrlKey
  const key = e.key

  // Undo / redo always (even outside design), but never while typing
  if (!inEditable && mod && !e.altKey && key.toLowerCase() === 'z') {
    return e.shiftKey ? { type: 'redo' } : { type: 'undo' }
  }
  if (!inEditable && mod && !e.altKey && key.toLowerCase() === 'y') {
    return { type: 'redo' }
  }

  if (!inEditable && !mod && !e.altKey && (key === '?' || (key === '/' && e.shiftKey))) {
    return { type: 'help' }
  }

  if (!designView) return null

  // Escape always returns focus to the canvas (even from properties inputs)
  if (key === 'Escape') return { type: 'escapeCanvas' }

  if (inEditable) return null

  if (mod && !e.altKey && key.toLowerCase() === 'd') return { type: 'duplicate' }

  if (!mod && !e.altKey && (key === 'Delete' || key === 'Backspace')) return { type: 'remove' }

  if (e.altKey && !mod) {
    if (key === 'ArrowUp') return { type: 'moveSibling', delta: -1 }
    if (key === 'ArrowDown') return { type: 'moveSibling', delta: 1 }
    if (key === 'ArrowRight') return { type: 'moveInto' }
    if (key === 'ArrowLeft') return { type: 'moveOut' }
  }

  if (!mod && !e.altKey) {
    if (key === 'ArrowUp') return { type: 'focusSibling', delta: -1 }
    if (key === 'ArrowDown') return { type: 'focusSibling', delta: 1 }
    if (key === 'ArrowRight') return { type: 'focusChild' }
    if (key === 'ArrowLeft') return { type: 'focusParent' }
    if (key === 'Enter') return { type: 'select' }
    if (key === ' ') return { type: 'select' }
  }

  return null
}
