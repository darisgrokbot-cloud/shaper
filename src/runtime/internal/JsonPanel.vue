<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FormSchema } from '@stackcloud/schema-form'
import { useShaperState } from '../composables/useShaperState'

const state = useShaperState()
const { t } = state

const current = computed(() => JSON.stringify(state.schema.value, null, 2))
const draft = ref(current.value)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const dirty = computed(() => draft.value !== current.value)

function parse(): FormSchema | null {
  let data: unknown
  try {
    data = JSON.parse(draft.value)
  }
  catch (e) {
    error.value = `${t('json.invalid')}: ${(e as Error).message}`
    return null
  }
  if (data && !Array.isArray(data) && typeof data === 'object' && Array.isArray((data as { fields?: unknown }).fields))
    data = (data as { fields: unknown[] }).fields
  if (!Array.isArray(data) || data.some(n => !n || typeof n !== 'object' || typeof (n as { type?: unknown }).type !== 'string')) {
    error.value = t('json.notArray')
    return null
  }
  return data as FormSchema
}

function apply() {
  error.value = null
  const schema = parse()
  if (!schema) return
  state.load(schema)
  draft.value = current.value
  flash(t('json.applied'))
}

function reset() {
  draft.value = current.value
  error.value = null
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
    <textarea
      v-model="draft"
      spellcheck="false"
      class="min-h-0 flex-1 resize-none bg-default p-4 font-mono text-xs leading-relaxed text-default outline-none"
    />
  </div>
</template>
