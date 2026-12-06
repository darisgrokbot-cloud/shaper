<script setup lang="ts">
/**
 * Client-only entry (`Builder.client.vue` → <ShaperBuilder>).
 * Drag-and-drop and Nuxt UI overlays must not run during SSR/hydration.
 */
import { computed, ref, toRef, watch } from 'vue'
import type { FormSchema, RuleFn, SourceFn } from '@stackcloud/schema-form'
import { defineShortcuts, useRuntimeConfig } from '#imports'
import { createShaperState } from '../composables/useShaperState'
import type { ShaperBlock, ShaperLocale, ShaperSource } from '../core/types'
import Palette from '../internal/Palette.vue'
import Canvas from '../internal/Canvas.vue'
import Properties from '../internal/Properties.vue'
import PreviewPanel from '../internal/PreviewPanel.vue'
import JsonPanel from '../internal/JsonPanel.vue'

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

defineShortcuts({
  meta_z: () => state.undo(),
  meta_shift_z: () => state.redo(),
  meta_y: () => state.redo(),
  delete: () => view.value === 'design' && state.selectedId.value && state.remove(state.selectedId.value),
  escape: () => state.select(null),
})

defineExpose({ state })
</script>

<template>
  <div class="shaper flex h-full min-h-[560px] flex-col overflow-hidden rounded-lg border border-default bg-default">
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
