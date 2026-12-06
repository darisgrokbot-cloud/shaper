<script setup lang="ts">
import { computed, ref } from 'vue'
import { VueDraggable } from 'vue-draggable-plus'
import { useShaperState } from '../composables/useShaperState'
import type { ShaperBlock, ShaperNode } from '../core/types'
import type { MessageKey } from '../core/i18n'

const state = useShaperState()
const { t, label } = state
const search = ref('')

const groups = computed(() => {
  const q = search.value.trim().toLowerCase()
  return state.groups.value
    .map(g => ({
      ...g,
      // VueDraggable needs a mutable array; the palette never changes it (put: false, sort: false)
      blocks: [...g.blocks.filter(b => !q || label(b).toLowerCase().includes(q) || b.type.includes(q))],
    }))
    .filter(g => g.blocks.length)
})

function clone(block: ShaperBlock): ShaperNode {
  return state.createNode(block)
}

function insert(type: string) {
  state.add(type)
}
</script>

<template>
  <aside class="flex min-h-0 flex-col" :aria-label="t('palette.title')">
    <div class="border-b border-default p-3">
      <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
        {{ t('palette.title') }}
      </p>
      <UInput v-model="search" size="sm" icon="i-lucide-search" :placeholder="t('palette.search')" class="w-full" />
    </div>
    <div class="flex-1 space-y-4 overflow-y-auto p-3">
      <section v-for="g in groups" :key="g.group" :aria-label="t(`group.${g.group}` as MessageKey)">
        <p class="mb-1.5 text-xs font-medium text-dimmed">
          {{ t(`group.${g.group}` as MessageKey) }}
        </p>
        <VueDraggable
          v-model="g.blocks"
          :group="{ name: 'shaper', pull: 'clone', put: false }"
          :sort="false"
          :clone="clone"
          :force-fallback="true"
          class="grid grid-cols-1 gap-1"
          role="list"
        >
          <button
            v-for="b in g.blocks"
            :key="b.type"
            type="button"
            role="listitem"
            class="flex cursor-grab items-center gap-2 rounded-md border border-default bg-default px-2.5 py-1.5 text-left text-sm text-default transition hover:border-primary hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
            :title="b.type"
            :aria-label="t('palette.insert', { name: label(b) })"
            @click="insert(b.type)"
            @keydown.enter.prevent="insert(b.type)"
            @keydown.space.prevent="insert(b.type)"
          >
            <UIcon :name="b.icon" class="size-4 shrink-0 text-muted" />
            <span class="truncate">{{ label(b) }}</span>
          </button>
        </VueDraggable>
      </section>
    </div>
  </aside>
</template>
