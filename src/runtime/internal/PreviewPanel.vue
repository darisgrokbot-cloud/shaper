<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FormMode, RuleFn, SourceFn } from '@stackcloud/schema-form'
import SfForm from '#shaper/sf-form'
import { useShaperState } from '../composables/useShaperState'

defineProps<{
  sources?: Record<string, SourceFn>
  rules?: Record<string, RuleFn>
}>()

const state = useShaperState()
const { t } = state

const values = ref<Record<string, unknown>>({})
const payload = ref<unknown>(null)
const mode = ref<FormMode>('create')
const MODE_ICONS = { create: 'i-lucide-file-plus-2', edit: 'i-lucide-pencil-line', view: 'i-lucide-eye' } as const
const modes = computed(() => (['create', 'edit', 'view'] as const).map(m => ({
  value: m,
  icon: MODE_ICONS[m],
  label: t(`mode.${m}`),
  hint: t(`mode.${m}Hint`),
})))
const active = computed(() => modes.value.find(m => m.value === mode.value)!)

function onSubmit(data: unknown) {
  payload.value = data
}
</script>

<template>
  <div class="flex min-h-0 flex-col lg:flex-row">
    <div class="min-h-0 flex-1 overflow-y-auto bg-muted/40 p-6">
      <!-- mode switcher: segmented control, one click per mode -->
      <div class="mx-auto mb-3 flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="flex min-w-0 items-center gap-2 text-sm text-muted">
          <UIcon :name="active.icon" class="size-4 shrink-0 text-primary" />
          <span class="truncate">{{ active.hint }}</span>
        </p>
        <div
          role="radiogroup"
          :aria-label="t('preview.mode')"
          class="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-elevated p-0.5 ring ring-default"
        >
          <button
            v-for="m in modes"
            :key="m.value"
            type="button"
            role="radio"
            :aria-checked="mode === m.value"
            :class="[
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
              mode === m.value
                ? 'bg-default text-highlighted shadow-xs ring ring-default'
                : 'text-muted hover:bg-accented/50 hover:text-default',
            ]"
            @click="mode = m.value"
          >
            <UIcon :name="m.icon" :class="['size-3.5', mode === m.value ? 'text-primary' : '']" />
            {{ m.label }}
          </button>
        </div>
      </div>
      <div class="mx-auto max-w-3xl rounded-lg border border-default bg-default p-5 shadow-sm">
        <SfForm
          v-model="values"
          :schema="state.schema.value"
          :locale="state.locale.value"
          :mode="mode"
          :sources="sources"
          :rules="rules"
          responsive="container"
          :submit-label="mode === 'view' ? undefined : t('preview.submit')"
          :reset-label="mode === 'view' ? undefined : t('preview.reset')"
          @submit="onSubmit"
        />
      </div>
    </div>

    <aside class="flex w-full shrink-0 flex-col border-t border-default lg:w-96 lg:border-l lg:border-t-0">
      <p class="border-b border-default p-3 text-xs font-semibold uppercase tracking-wide text-muted">
        {{ t('preview.payload') }}
      </p>
      <pre v-if="payload !== null" class="flex-1 overflow-auto p-3 font-mono text-xs text-default">{{ JSON.stringify(payload, null, 2) }}</pre>
      <p v-else class="p-3 text-sm text-dimmed">
        {{ t('preview.noPayload') }}
      </p>
    </aside>
  </div>
</template>
