# Shaper (`@stackcloud/shaper`)

Drag & drop **low-code form builder** for Nuxt 4, built on [`@stackcloud/schema-form`](https://www.npmjs.com/package/@stackcloud/schema-form) and Nuxt UI.
Drag blocks onto a canvas, edit their properties, preview the real form, and export a plain JSON schema that `<SfForm>` renders directly.

## Install

```bash
npm i @stackcloud/shaper @stackcloud/schema-form @nuxt/ui @internationalized/date
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@stackcloud/shaper'], // pulls in @nuxt/ui and @stackcloud/schema-form
  shaper: {
    // locale: 'th' | 'en'   (default 'th')
    // prefix: 'Shaper'       (default → <ShaperBuilder>)
    // css: true              (imports Tailwind + Nuxt UI once, with @source for both packages)
  },
})
```

## Usage

```vue
<script setup lang="ts">
import type { FormSchema } from '@stackcloud/schema-form'
const schema = ref<FormSchema>([])
</script>

<template>
  <UApp>
    <ShaperBuilder v-model="schema" class="h-screen" />
    <!-- later, anywhere: -->
    <SfForm :schema="schema" submit-label="Save" @submit="save" />
  </UApp>
</template>
```

| Prop | Type | |
| --- | --- | --- |
| `v-model` | `FormSchema` | The schema being edited (plain JSON, safe to store in a DB) |
| `locale` | `'th' \| 'en'` | Builder UI language |
| `blocks` | `ShaperBlock[]` | Extra palette blocks, or overrides of built-ins by `type` |
| `sources` | `Record<string, SourceFn \| ShaperSource>` | Named option sources: a picker in Properties + live data in Preview |
| `rules` | `Record<string, RuleFn>` | Named custom rules, passed to the Preview form |

### Option sources (API-backed options)

Register sources once; authors then pick them from a dropdown instead of typing names, and bind each
source parameter to another field to build cascades (province → district → sub-district) without writing JSON.

```ts
import type { ShaperSource } from '@stackcloud/shaper'

const sources: Record<string, ShaperSource> = {
  provinces: {
    load: ctx => $fetch('/api/provinces', { query: { search: ctx.search, page: ctx.page, include: ctx.selected.join(',') }, signal: ctx.signal }),
    label: { th: 'จังหวัด', en: 'Provinces' },
  },
  districts: {
    load: ctx => $fetch('/api/districts', { query: { ...ctx.params, page: ctx.page }, signal: ctx.signal }),
    label: { th: 'อำเภอ', en: 'Districts' },
    params: [{ name: 'province', label: { th: 'จังหวัด', en: 'province' } }], // bindable in Properties
  },
}
```

Binding `province` to a field writes `options.params: { province: '{{province}}' }` and `options.dependsOn: ['province']`,
so the field clears and reloads whenever its parent changes. At runtime pass the same loaders to `<SfForm :sources>`.

The playground ships a mock REST API (`playground/server/api/mock/[resource].get.ts`) with all 77 Thai provinces,
districts and sub-districts for sample provinces, banks, countries, 160 employees (server search + paging),
products by category, and a `flaky` endpoint that fails ~40% of the time.

### Features

- Palette of all schema-form field types + `section`, `row`, `slot` layout blocks (click or drag)
- Nested drag & drop across sections/rows, 12-column widths per breakpoint
- Properties panel (itself rendered by schema-form): key, label, rules, type options, visibility condition
- Live canvas renders the real inputs; duplicate keys and broken condition references are flagged
- Preview tab with create / edit / view modes and submitted payload
- JSON tab: edit, apply, copy, download
- Undo / redo (Ctrl+Z / Ctrl+Shift+Z), Delete, Esc

### Custom blocks

```ts
const blocks = [
  defineShaperBlock({
    type: 'rating',               // palette id
    label: { th: 'ให้คะแนน', en: 'Rating' },
    icon: 'i-lucide-star',
    group: 'advanced',
    // a preset: drops a slider pre-configured as a 1–5 rating
    defaults: () => ({ type: 'slider', min: 1, max: 5, step: 1 }),
  }),
]
```

For a brand-new field component, register it with schema-form's registry and add a block with the same `type`; `properties` takes a schema-form schema whose keys are dot paths into the node (e.g. `rules.maxLength`).

## Development

```bash
npm install
npm run dev:prepare
npm run dev        # playground at http://localhost:3000
npm run prepack    # build dist/
```
