<script setup lang="ts">
import { VueDraggable } from 'vue-draggable-plus'
import { useShaperState } from '../composables/useShaperState'
import type { ShaperNode } from '../core/types'
import CanvasNode from './CanvasNode.vue'

const props = withDefaults(defineProps<{
  list: ShaperNode[]
  root?: boolean
  level?: number
}>(), {
  root: false,
  level: 1,
})

const state = useShaperState()
const { t } = state

function update(next: ShaperNode[]) {
  props.list.splice(0, props.list.length, ...next)
}

function onAdd(e: { data?: ShaperNode, clonedData?: ShaperNode }) {
  const node = e.clonedData ?? e.data
  if (node?.id) {
    state.select(node.id)
    state.requestDomFocus(node.id)
    state.announce('a11y.inserted', { name: state.displayName(node) })
  }
  state.commit()
}
</script>

<template>
  <div
    class="relative"
    :role="root ? 'tree' : 'group'"
    :aria-label="root ? t('canvas.tree') : undefined"
  >
    <VueDraggable
      :model-value="list"
      group="shaper"
      :animation="150"
      :swap-threshold="0.65"
      :force-fallback="true"
      :fallback-on-body="true"
      ghost-class="shaper-ghost"
      :empty-insert-threshold="24"
      :class="[
        'grid grid-cols-12 content-start gap-3',
        // the bottom padding is a drop band, so a block can always be appended after the last child
        root ? 'min-h-48 pb-10' : 'min-h-16 rounded-md border border-dashed border-default p-2 pb-8',
      ]"
      @update:model-value="update"
      @add="onAdd"
      @update="state.commit()"
    >
      <CanvasNode
        v-for="(node, i) in list"
        :key="node.id"
        :node="node"
        :level="level"
        :index="i"
        :setsize="list.length"
      />
    </VueDraggable>

    <div
      v-if="!list.length"
      class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-md border-2 border-dashed border-accented text-sm text-dimmed"
    >
      <span class="flex items-center gap-2">
        <UIcon name="i-lucide-mouse-pointer-click" class="size-4" />
        {{ root ? t('canvas.empty') : t('canvas.dropHere') }}
      </span>
    </div>
  </div>
</template>

<style>
.shaper-ghost {
  opacity: 0.5;
  outline: 2px dashed var(--ui-primary);
  outline-offset: 2px;
  border-radius: calc(var(--ui-radius) * 1.5);
}
</style>
