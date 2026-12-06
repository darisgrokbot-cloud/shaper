<script setup lang="ts">
import { computed } from 'vue'
import { useShaperState } from '../composables/useShaperState'

const open = defineModel<boolean>({ default: false })
const state = useShaperState()
const { t } = state

const rows = computed(() => [
  { keys: '↑ / ↓', desc: t('help.focus') },
  { keys: '→', desc: t('help.focusChild') },
  { keys: '←', desc: t('help.focusParent') },
  { keys: 'Enter / Space', desc: t('help.select') },
  { keys: 'Esc', desc: t('help.escape') },
  { keys: 'Alt+↑ / Alt+↓', desc: t('help.move') },
  { keys: 'Alt+→', desc: t('help.moveInto') },
  { keys: 'Alt+←', desc: t('help.moveOut') },
  { keys: 'Delete / Backspace', desc: t('help.delete') },
  { keys: 'Ctrl/⌘+D', desc: t('help.duplicate') },
  { keys: 'Ctrl/⌘+Z', desc: t('help.undo') },
  { keys: 'Ctrl/⌘+Shift+Z', desc: t('help.redo') },
  { keys: 'Enter / Space', desc: `${t('help.palette')} (${t('palette.title')})` },
  { keys: '?', desc: t('help.open') },
])
</script>

<template>
  <UPopover v-model:open="open" :content="{ align: 'end', side: 'bottom' }">
    <UButton
      icon="i-lucide-circle-help"
      size="sm"
      color="neutral"
      variant="ghost"
      :aria-label="t('help.open')"
      :aria-expanded="open"
      aria-haspopup="dialog"
    />
    <template #content>
      <div class="w-80 p-3" role="dialog" :aria-label="t('help.title')">
        <p class="mb-2 text-sm font-semibold text-highlighted">
          {{ t('help.title') }}
        </p>
        <ul class="space-y-1.5 text-sm">
          <li v-for="row in rows" :key="row.keys + row.desc" class="flex gap-3">
            <kbd class="shrink-0 rounded border border-default bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-muted">{{ row.keys }}</kbd>
            <span class="text-default">{{ row.desc }}</span>
          </li>
        </ul>
      </div>
    </template>
  </UPopover>
</template>
