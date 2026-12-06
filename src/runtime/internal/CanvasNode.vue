<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { FormSchema } from '@stackcloud/schema-form'
import SfForm from '#shaper/sf-form'
import { useShaperState } from '../composables/useShaperState'
import { isFieldType } from '../core/tree'
import type { ShaperNode } from '../core/types'
import NodeList from './NodeList.vue'
import { canvasSpan } from './span'

const props = defineProps<{
  node: ShaperNode
  level: number
  index: number
  setsize: number
}>()

const state = useShaperState()
const { t } = state

const rootEl = ref<HTMLElement | null>(null)
const s = computed(() => props.node.schema)
const block = computed(() => state.blockOf(s.value.type))
const isSelected = computed(() => state.selectedId.value === props.node.id)
const isFocused = computed(() => state.focusedId.value === props.node.id)
const isField = computed(() => isFieldType(s.value.type))
const hasDupKey = computed(() => isField.value && state.dupKeys.value.has(String(s.value.key)))
const hasCondition = computed(() => !!s.value.visibleWhen)
const name = computed(() => state.displayName(props.node))

const tabIndex = computed(() => {
  if (isFocused.value) return 0
  // First root item is the entry point when nothing is focused yet
  if (!state.focusedId.value && props.level === 1 && props.index === 0) return 0
  return -1
})

/**
 * The field rendered alone, as the real schema-form input.
 * Logic that depends on other fields or remote data is stripped so it always shows.
 */
const previewSchema = computed<FormSchema>(() => {
  const { visibleWhen, requiredWhen, disabledWhen, readonlyWhen, layout, standard, ...rest } = s.value
  const field: Record<string, any> = { ...rest, key: rest.key || '_preview' }
  if (field.options) {
    const { source, dependsOn, params, ...options } = field.options
    // a field fed by an API shows empty here; its static items (if any) are not what users will see
    field.options = { ...options, items: source ? [] : options.items ?? [] }
  }
  return [field as FormSchema[number]]
})
const previewValues = ref({})

function onSelect() {
  state.select(props.node.id)
  state.announce('a11y.selected', { name: name.value })
}

function onFocus() {
  state.focusedId.value = props.node.id
}

watch(
  () => state.focusToken.value,
  async () => {
    if (state.focusedId.value !== props.node.id) return
    await nextTick()
    rootEl.value?.focus({ preventScroll: false })
  },
)
</script>

<template>
  <div
    ref="rootEl"
    role="treeitem"
    :tabindex="tabIndex"
    :aria-level="level"
    :aria-posinset="index + 1"
    :aria-setsize="setsize"
    :aria-selected="isSelected"
    :aria-label="name"
    :data-shaper-id="node.id"
    :class="[
      canvasSpan(s.layout?.span),
      'shaper-node @container/node relative min-w-0 cursor-grab rounded-md border bg-default p-3 transition active:cursor-grabbing',
      'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-default',
      isSelected
        ? 'border-primary ring-2 ring-primary/30'
        : hasDupKey ? 'border-error' : 'border-transparent hover:border-accented',
      isFocused && !isSelected ? 'border-accented' : '',
    ]"
    @click.stop="onSelect"
    @focus="onFocus"
  >
    <!-- floating toolbar -->
    <div
      :class="[
        'shaper-node-bar absolute -top-3 right-1 z-30 flex max-w-[calc(100%-0.5rem)] items-center gap-0.5 rounded-md border border-default bg-default px-1 py-0.5 shadow-sm transition',
        isSelected ? 'opacity-100' : 'opacity-0',
      ]"
    >
      <!-- key label only when the card is wide enough; narrow cards keep just the actions -->
      <UIcon v-if="block" :name="block.icon" class="hidden size-3.5 shrink-0 text-muted @[9rem]/node:block" />
      <span class="hidden min-w-0 truncate font-mono text-[11px] text-muted @[12rem]/node:inline">{{ isField ? s.key : s.type }}</span>
      <UTooltip v-if="s.options?.source" :text="t('canvas.source', { name: String(s.options.source) })">
        <UIcon name="i-lucide-plug" class="size-3.5 shrink-0 text-info" />
      </UTooltip>
      <UTooltip v-if="hasCondition" :text="t('canvas.hidden')">
        <UIcon name="i-lucide-eye-off" class="size-3.5 shrink-0 text-warning" />
      </UTooltip>
      <UTooltip :text="`${t('canvas.moveUp')} (Alt+↑)`">
        <UButton
          icon="i-lucide-arrow-up"
          size="xs"
          color="neutral"
          variant="ghost"
          :disabled="!state.canMoveUp(node.id)"
          :aria-label="t('canvas.moveUp')"
          @click.stop="state.moveUp(node.id)"
        />
      </UTooltip>
      <UTooltip :text="`${t('canvas.moveDown')} (Alt+↓)`">
        <UButton
          icon="i-lucide-arrow-down"
          size="xs"
          color="neutral"
          variant="ghost"
          :disabled="!state.canMoveDown(node.id)"
          :aria-label="t('canvas.moveDown')"
          @click.stop="state.moveDown(node.id)"
        />
      </UTooltip>
      <UTooltip :text="`${t('canvas.moveInto')} (Alt+→)`">
        <UButton
          icon="i-lucide-indent-increase"
          size="xs"
          color="neutral"
          variant="ghost"
          :disabled="!state.canMoveInto(node.id)"
          :aria-label="t('canvas.moveInto')"
          @click.stop="state.moveInto(node.id)"
        />
      </UTooltip>
      <UTooltip :text="`${t('canvas.moveOut')} (Alt+←)`">
        <UButton
          icon="i-lucide-indent-decrease"
          size="xs"
          color="neutral"
          variant="ghost"
          :disabled="!state.canMoveOut(node.id)"
          :aria-label="t('canvas.moveOut')"
          @click.stop="state.moveOut(node.id)"
        />
      </UTooltip>
      <UButton icon="i-lucide-copy" size="xs" color="neutral" variant="ghost" :aria-label="t('canvas.duplicate')" @click.stop="state.duplicate(node.id)" />
      <UButton icon="i-lucide-trash-2" size="xs" color="error" variant="ghost" :aria-label="t('canvas.delete')" @click.stop="state.remove(node.id)" />
    </div>

    <UBadge v-if="hasDupKey" color="error" variant="subtle" size="sm" class="absolute -top-2.5 left-1 z-20 max-w-[calc(100%-0.5rem)] truncate">
      {{ t('canvas.dupKey') }}
    </UBadge>

    <!-- section -->
    <template v-if="s.type === 'section'">
      <div class="mb-3 flex min-w-0 items-start gap-2">
        <UIcon v-if="s.collapsible" name="i-lucide-chevron-down" class="mt-0.5 size-4 shrink-0 text-muted" />
        <div class="min-w-0 break-words">
          <p class="text-base font-semibold text-highlighted">
            {{ s.title || state.label(block) }}
          </p>
          <p v-if="s.description" class="text-sm text-muted">
            {{ s.description }}
          </p>
        </div>
      </div>
      <NodeList :list="node.children!" :level="level + 1" />
    </template>

    <!-- row -->
    <template v-else-if="s.type === 'row'">
      <p class="mb-2 flex items-center gap-1 text-xs text-dimmed">
        <UIcon name="i-lucide-columns-3" class="size-3.5" /> row
      </p>
      <NodeList :list="node.children!" :level="level + 1" />
    </template>

    <!-- slot -->
    <div v-else-if="s.type === 'slot'" class="truncate rounded-md border-2 border-dashed border-accented p-4 text-center font-mono text-sm text-muted">
      #slot:{{ s.name }}
    </div>

    <!-- field: real input under a click-catching overlay -->
    <div v-else class="shaper-field relative min-w-0">
      <SfForm v-model="previewValues" :schema="previewSchema" :locale="state.locale.value" mode="create" :focus-on-error="false" />
      <div class="absolute inset-0 z-10" />
    </div>
  </div>
</template>

<style>
/*
 * Field previews must shrink to the card, however narrow the span.
 * The preview form holds one field, so schema-form's 12-column grid (11 gaps ≈ 176px minimum) is dropped.
 */
.shaper-field form > .grid {
  display: block;
}
.shaper-field,
.shaper-field form,
.shaper-field form > *,
.shaper-field [class*="col-span"] {
  min-width: 0;
}
/* At 1–2/12 a real input cannot fit: clip inside the card instead of spilling onto neighbours */
.shaper-field {
  overflow: hidden;
}
.shaper-field label {
  overflow-wrap: anywhere;
}
.shaper-field input,
.shaper-field button,
.shaper-field textarea {
  min-width: 0;
  max-width: 100%;
}

/* Show the toolbar only for the innermost hovered node, not every ancestor's children */
.shaper-node:hover:not(:has(.shaper-node:hover)) > .shaper-node-bar {
  opacity: 1;
}
</style>
