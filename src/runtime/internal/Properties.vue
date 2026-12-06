<script setup lang="ts">
import { computed } from 'vue'
import { useShaperState } from '../composables/useShaperState'
import PropertyForm from './PropertyForm.vue'

const state = useShaperState()
const { t } = state
const node = computed(() => state.selected.value)
const block = computed(() => (node.value ? state.blockOf(node.value.schema.type) : undefined))
</script>

<template>
  <aside class="flex min-h-0 flex-col">
    <div class="flex items-center gap-2 border-b border-default p-3">
      <p class="flex-1 text-xs font-semibold uppercase tracking-wide text-muted">
        {{ t('props.title') }}
      </p>
      <UBadge v-if="node" color="neutral" variant="subtle" size="sm" :icon="block?.icon">
        {{ state.label(block) || node.schema.type }}
      </UBadge>
    </div>

    <div class="flex-1 overflow-y-auto p-3">
      <PropertyForm v-if="node" :key="`${node.id}:${state.version.value}`" :node="node" />
      <div v-else class="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-dimmed">
        <UIcon name="i-lucide-mouse-pointer-2" class="size-6" />
        {{ t('props.none') }}
      </div>
    </div>

  </aside>
</template>
