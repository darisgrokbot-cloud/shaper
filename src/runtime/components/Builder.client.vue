<script setup lang="ts">
/**
 * Client-only entry (`Builder.client.vue` → <ShaperBuilder>).
 * Drag-and-drop and Nuxt UI overlays must not run during SSR/hydration.
 */
import { computed, ref, toRef, watch } from 'vue'
import type { FormSchema, RuleFn, SourceFn } from '@stackcloud/schema-form'
import { useRuntimeConfig } from '#imports'
import { createShaperState } from '../composables/useShaperState'
import { isEditableTarget, resolveShaperKey } from '../core/keyboard'
import type { ShaperBlock, ShaperLocale, ShaperSource } from '../core/types'
import Palette from '../internal/Palette.vue'
import Canvas from '../internal/Canvas.vue'
import Properties from '../internal/Properties.vue'
import PreviewPanel from '../internal/PreviewPanel.vue'
import JsonPanel from '../internal/JsonPanel.vue'
import ShortcutsHelp from '../internal/ShortcutsHelp.vue'

const props = defineProps<{
  /** Builder UI locale (default: module option `shaper.locale`) */
  locale?: ShaperLocale
  /** Extra blocks, or overrides of built-ins with the same `type` */
  blocks?: ShaperBlock[]
  /**
   * Named option sources for `options.source`. Plain functions work; `ShaperSource` objects add a label,
   * description and bindable `params`, which the properties panel turns into a source picker and cascade wiring.
   */
  sources?: Record<string, SourceFn | ShaperSource>
  /** Named custom rules, passed to the preview form */
  rules?: Record<string, RuleFn>
}>()

const model = defineModel<FormSchema>({ default: () => [] })

let configLocale: ShaperLocale = 'th'
try {
  configLocale = (useRuntimeConfig().public.shaper as { locale?: ShaperLocale } | undefined)?.locale ?? 'th'
}
catch { /* outside Nuxt */ }

const state = createShaperState({
  initial: model.value,
  locale: computed(() => props.locale ?? configLocale),
  blocks: toRef(props, 'blocks'),
  sources: toRef(props, 'sources'),
})
const { t } = state

// ── v-model sync ──
let lastEmitted = JSON.stringify(state.schema.value)
watch(state.schema, (schema) => {
  const json = JSON.stringify(schema)
  if (json === lastEmitted) return
  lastEmitted = json
  model.value = schema
})
watch(model, (schema) => {
  const json = JSON.stringify(schema ?? [])
  if (json === lastEmitted) return
  lastEmitted = json
  state.load(schema ?? [])
}, { deep: true })

type View = 'design' | 'preview' | 'json'
const view = ref<View>('design')
const helpOpen = ref(false)
const views = computed(() => [
  { value: 'design' as const, label: t('toolbar.design'), icon: 'i-lucide-pencil-ruler' },
  { value: 'preview' as const, label: t('toolbar.preview'), icon: 'i-lucide-play' },
  { value: 'json' as const, label: t('toolbar.json'), icon: 'i-lucide-braces' },
])

function clearAll() {
  if (!state.nodes.value.length) return
  if (!window.confirm(t('toolbar.clearConfirm'))) return
  state.load([])
}

function activeId() {
  return state.focusedId.value ?? state.selectedId.value
}

function isChromeControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  // Toolbar / palette / property controls handle their own activation keys
  return !!target.closest('button, a, input, textarea, select, [role="menuitem"], [role="switch"], [role="combobox"]')
}

function onKeydown(e: KeyboardEvent) {
  // Ignore when focus is outside this builder (e.g. another widget on the page)
  const root = e.currentTarget as HTMLElement
  if (!root.contains(e.target as Node)) return

  const action = resolveShaperKey(e, {
    inEditable: isEditableTarget(e.target),
    designView: view.value === 'design',
  })
  if (!action) return

  // Let native button/link activation win for Enter/Space; still allow structural keys
  const chrome = isChromeControl(e.target)
  if (chrome && (action.type === 'select' || action.type === 'remove')) return

  const id = activeId()

  switch (action.type) {
    case 'undo':
      e.preventDefault()
      state.undo()
      break
    case 'redo':
      e.preventDefault()
      state.redo()
      break
    case 'help':
      e.preventDefault()
      helpOpen.value = !helpOpen.value
      break
    case 'escapeCanvas': {
      e.preventDefault()
      const target = state.selectedId.value ?? state.focusedId.value ?? state.nodes.value[0]?.id ?? null
      if (isEditableTarget(e.target) || document.activeElement !== root.querySelector(`[data-shaper-id="${target}"]`)) {
        // Return focus to the canvas node; keep selection so Properties stays useful
        if (target) state.requestDomFocus(target)
        else (e.currentTarget as HTMLElement).focus()
      }
      else {
        state.select(null)
        if (state.focusedId.value) state.requestDomFocus(state.focusedId.value)
      }
      break
    }
    case 'focusSibling':
      if (!id) break
      e.preventDefault()
      state.focusSibling(id, action.delta)
      break
    case 'focusChild':
      if (!id) break
      e.preventDefault()
      state.focusChild(id)
      break
    case 'focusParent':
      if (!id) break
      e.preventDefault()
      state.focusParent(id)
      break
    case 'select':
      if (!id) break
      e.preventDefault()
      state.select(id)
      state.announce('a11y.selected', { name: state.displayName(state.selected.value!) })
      break
    case 'moveSibling':
      if (!id) break
      e.preventDefault()
      if (action.delta < 0) state.moveUp(id)
      else state.moveDown(id)
      break
    case 'moveInto':
      if (!id) break
      e.preventDefault()
      state.moveInto(id)
      break
    case 'moveOut':
      if (!id) break
      e.preventDefault()
      state.moveOut(id)
      break
    case 'remove':
      if (!id) break
      e.preventDefault()
      state.remove(id)
      break
    case 'duplicate':
      if (!id) break
      e.preventDefault()
      state.duplicate(id)
      break
  }
}

defineExpose({ state })
</script>

<template>
  <div
    class="shaper flex h-full min-h-[560px] flex-col overflow-hidden rounded-lg border border-default bg-default"
    tabindex="-1"
    @keydown="onKeydown"
  >
    <div class="sr-only" aria-live="polite" aria-atomic="true">
      {{ state.announcement.value }}
    </div>

    <!-- toolbar -->
    <div class="flex flex-wrap items-center gap-2 border-b border-default px-3 py-2">
      <UFieldGroup size="sm">
        <UButton
          v-for="v in views"
          :key="v.value"
          :icon="v.icon"
          :label="v.label"
          :color="view === v.value ? 'primary' : 'neutral'"
          :variant="view === v.value ? 'solid' : 'outline'"
          @click="view = v.value"
        />
      </UFieldGroup>

      <div class="flex-1" />

      <UTooltip :text="`${t('toolbar.undo')} (Ctrl+Z)`">
        <UButton icon="i-lucide-undo-2" size="sm" color="neutral" variant="ghost" :disabled="!state.canUndo.value" :aria-label="t('toolbar.undo')" @click="state.undo()" />
      </UTooltip>
      <UTooltip :text="`${t('toolbar.redo')} (Ctrl+Shift+Z)`">
        <UButton icon="i-lucide-redo-2" size="sm" color="neutral" variant="ghost" :disabled="!state.canRedo.value" :aria-label="t('toolbar.redo')" @click="state.redo()" />
      </UTooltip>
      <UTooltip :text="t('toolbar.clear')">
        <UButton icon="i-lucide-trash-2" size="sm" color="neutral" variant="ghost" :disabled="!state.nodes.value.length" :aria-label="t('toolbar.clear')" @click="clearAll" />
      </UTooltip>
      <ShortcutsHelp v-model="helpOpen" />
    </div>

    <!-- design -->
    <div v-if="view === 'design'" class="flex min-h-0 flex-1">
      <Palette class="w-56 shrink-0 border-r border-default" />
      <Canvas class="min-w-0 flex-1" />
      <Properties class="w-[22rem] shrink-0 border-l border-default" />
    </div>

    <PreviewPanel v-else-if="view === 'preview'" class="min-h-0 flex-1" :sources="state.sourceFns.value" :rules="rules" />
    <JsonPanel v-else class="min-h-0 flex-1" />
  </div>
</template>
