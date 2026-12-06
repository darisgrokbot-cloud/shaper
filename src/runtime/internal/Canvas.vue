<script setup lang="ts">
import { useShaperState } from '../composables/useShaperState'
import NodeList from './NodeList.vue'

const state = useShaperState()
const { t } = state
</script>

<template>
  <div class="flex min-h-0 flex-col bg-muted/40" @click.self="state.select(null)">
    <div class="flex-1 overflow-y-auto p-6" @click.self="state.select(null)">
      <div class="@container mx-auto max-w-3xl rounded-lg border border-default bg-default p-5 shadow-sm">
        <NodeList :list="state.nodes.value" root />
      </div>

      <div v-if="state.issues.value.length" class="mx-auto mt-4 max-w-3xl">
        <UAlert
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="t('issues.title')"
        >
          <template #description>
            <ul class="list-disc space-y-0.5 pl-4">
              <li v-for="issue in state.issues.value" :key="issue.id + issue.message">
                <button type="button" class="underline-offset-2 hover:underline" @click="state.select(issue.id)">
                  {{ issue.message }}
                </button>
              </li>
            </ul>
          </template>
        </UAlert>
      </div>
    </div>
  </div>
</template>
