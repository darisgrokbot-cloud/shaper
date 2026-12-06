<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useShaperState } from '../composables/useShaperState'
import { isImportOk, stringifySchema, importSchema } from '../core/serialize'

const state = useShaperState()
const { t } = state

const current = computed(() => stringifySchema(state.schema.value))
const draft = ref(current.value)
const error = ref<string | null>(null)
const itemErrors = ref<string[]>([])
const notice = ref<string | null>(null)
const dirty = computed(() => draft.value !== current.value)

watch(current, (value) => {
  if (!dirty.value) draft.value = value
})

function apply() {
  error.value = null
  itemErrors.value = []
  const result = importSchema(draft.value)
  if (!isImportOk(result)) {
    error.value = result.errors.find(e => e.index === -1)?.message ?? t('json.invalid')
    return
  }
  const skipped = result.errors.filter(e => e.index >= 0)
  if (skipped.length) {
    itemErrors.value = skipped.map(e => t('json.itemError', { index: String(e.index), message: e.message }))
  }
  state.load(result.fields)
  draft.value = current.value
  flash(skipped.length ? t('json.appliedPartial', { count: String(skipped.length) }) : t('json.applied'))
}

function reset() {
  draft.value = current.value
  error.value = null
  itemErrors.value = []
}

async function copy() {
  await navigator.clipboard.writeText(current.value)
  flash(t('toolbar.copied'))
}

function download() {
  const blob = new Blob([current.value], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'form-schema.json'
  a.click()
  URL.revokeObjectURL(a.href)
}

let timer: ReturnType<typeof setTimeout> | undefined
function flash(msg: string) {
  notice.value = msg
  clearTimeout(timer)
  timer = setTimeout(() => (notice.value = null), 2000)
}
</script>

<template>
  <div class="flex min-h-0 flex-col">
    <div class="flex flex-wrap items-center gap-2 border-b border-default px-3 py-2">
      <UButton icon="i-lucide-check" size="sm" :label="t('json.apply')" :disabled="!dirty" @click="apply" />
      <UButton icon="i-lucide-rotate-ccw" size="sm" color="neutral" variant="ghost" :disabled="!dirty" @click="reset" />
      <span v-if="notice" class="text-sm text-success">{{ notice }}</span>
      <div class="flex-1" />
      <UButton icon="i-lucide-copy" size="sm" color="neutral" variant="outline" :label="t('toolbar.copy')" @click="copy" />
      <UButton icon="i-lucide-download" size="sm" color="neutral" variant="outline" :label="t('toolbar.download')" @click="download" />
    </div>
    <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-x" :title="error" class="m-3 mb-0" />
    <UAlert
      v-else-if="itemErrors.length"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('json.partialTitle')"
      class="m-3 mb-0"
      :description="itemErrors.join('\n')"
    />
    <textarea
      v-model="draft"
      spellcheck="false"
      class="min-h-0 flex-1 resize-none bg-default p-4 font-mono text-xs leading-relaxed text-default outline-none"
    />
  </div>
</template>
