<script setup lang="ts">
import type { FormSchema } from '@stackcloud/schema-form'
import { mockSources } from './utils/mock-sources'

const locale = ref<'th' | 'en'>('th')

// Nuxt UI's color mode; the choice is saved in localStorage
const colorMode = useColorMode()
const colorModes = computed(() => [
  { value: 'light', icon: 'i-lucide-sun', label: locale.value === 'th' ? 'สว่าง' : 'Light' },
  { value: 'dark', icon: 'i-lucide-moon', label: locale.value === 'th' ? 'มืด' : 'Dark' },
  { value: 'system', icon: 'i-lucide-monitor', label: locale.value === 'th' ? 'ตามระบบ' : 'System' },
])

const schema = ref<FormSchema>([
  {
    type: 'section',
    title: 'ข้อมูลผู้สมัคร',
    children: [
      { key: 'first_name', type: 'text', label: 'ชื่อ', rules: { required: true }, layout: { span: { base: 12, md: 6 } } },
      { key: 'last_name', type: 'text', label: 'นามสกุล', rules: { required: true }, layout: { span: { base: 12, md: 6 } } },
      { key: 'email', type: 'email', label: 'อีเมล', rules: { email: true } },
      { key: 'level', type: 'select', label: 'ระดับ', options: { items: ['Junior', 'Mid', 'Senior'] }, layout: { span: { base: 12, md: 6 } } },
      { key: 'years', type: 'number', label: 'ประสบการณ์ (ปี)', layout: { span: { base: 12, md: 6 } }, visibleWhen: { field: 'level', is: 'Senior' } },
    ],
  },
  {
    type: 'section',
    title: 'ที่อยู่และการจ่ายเงิน (โหลดจาก mock API)',
    children: [
      { key: 'province', type: 'autocomplete', label: 'จังหวัด', options: { source: 'provinces' }, layout: { span: { base: 12, md: 4 } } },
      { key: 'district', type: 'select', label: 'อำเภอ / เขต', options: { source: 'districts', params: { province: '{{province}}' }, dependsOn: ['province'] }, layout: { span: { base: 12, md: 4 } } },
      { key: 'subdistrict', type: 'select', label: 'ตำบล / แขวง', options: { source: 'subdistricts', params: { district: '{{district}}' }, dependsOn: ['district'] }, layout: { span: { base: 12, md: 4 } } },
      { key: 'bank', type: 'select', label: 'ธนาคาร', options: { source: 'banks' }, layout: { span: { base: 12, md: 6 } } },
      { key: 'manager', type: 'autocomplete', label: 'ผู้จัดการ', placeholder: 'พิมพ์ชื่อหรือรหัสพนักงาน', options: { source: 'users' }, layout: { span: { base: 12, md: 6 } } },
    ],
  },
])

// Example custom block: registered app-side, no change to Shaper needed
const blocks = [
  defineShaperBlock({
    type: 'rating',
    label: { th: 'ให้คะแนน (custom)', en: 'Rating (custom)' },
    icon: 'i-lucide-star',
    group: 'advanced',
    defaults: () => ({ type: 'slider', min: 1, max: 5, step: 1, showValue: true }),
  }),
]
</script>

<template>
  <UApp>
    <div class="flex h-dvh flex-col gap-3 overflow-hidden p-4">
      <header class="flex items-center gap-3">
        <UIcon name="i-lucide-shapes" class="size-6 text-primary" />
        <h1 class="text-lg font-semibold">
          Shaper <span class="text-sm font-normal text-muted">playground</span>
        </h1>
        <div class="flex-1" />
        <UFieldGroup size="sm">
          <UButton label="TH" :variant="locale === 'th' ? 'solid' : 'outline'" color="neutral" @click="locale = 'th'" />
          <UButton label="EN" :variant="locale === 'en' ? 'solid' : 'outline'" color="neutral" @click="locale = 'en'" />
        </UFieldGroup>
        <!-- color mode is only known in the browser, so render after hydration -->
        <ClientOnly>
          <UFieldGroup size="sm">
            <UTooltip v-for="m in colorModes" :key="m.value" :text="m.label">
              <UButton
                :icon="m.icon"
                :aria-label="m.label"
                :variant="colorMode.preference === m.value ? 'solid' : 'outline'"
                color="neutral"
                @click="colorMode.preference = m.value"
              />
            </UTooltip>
          </UFieldGroup>
          <template #fallback>
            <div class="h-8 w-[84px]" />
          </template>
        </ClientOnly>
      </header>
      <ShaperBuilder v-model="schema" :locale="locale" :blocks="blocks" :sources="mockSources" class="min-h-0 flex-1" />
    </div>
  </UApp>
</template>
