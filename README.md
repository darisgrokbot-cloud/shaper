<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/icon-dark.svg" />
    <img src="assets/brand/icon-light.svg" alt="Shaper mark" width="64" height="64" />
  </picture>
</p>

# Shaper (`@stackcloud/shaper`)

Drag & drop **low-code form builder** for Nuxt 4, built on [`@stackcloud/schema-form`](https://www.npmjs.com/package/@stackcloud/schema-form) and Nuxt UI.
Drag blocks onto a canvas, edit their properties, preview the real form, and export a plain JSON schema that `<SfForm>` renders directly.

---

## English

### Install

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

### Client-only builder

`<ShaperBuilder>` is registered as a **client-only** component (`.client`). It does not render during SSR, so drag-and-drop and Nuxt UI overlays cannot break hydration. You do not need to wrap it in `<ClientOnly>` yourself; a short placeholder is fine if you want a loading shell:

```vue
<ShaperBuilder v-model="schema" class="h-screen" />
<!-- optional shell while the client bundle mounts: -->
<!-- <ClientOnly><ShaperBuilder v-model="schema" /></ClientOnly> -->
```

### Usage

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
| `v-model` | `FormSchema` | The schema being edited (plain JSON array, safe to store in a DB) |
| `locale` | `'th' \| 'en'` | Builder UI language |
| `blocks` | `ShaperBlock[]` | Extra palette blocks, or overrides of built-ins by `type` |
| `sources` | `Record<string, SourceFn \| ShaperSource>` | Named option sources: a picker in Properties + live data in Preview |
| `rules` | `Record<string, RuleFn>` | Named custom rules, passed to the Preview form |

### schemaVersion & import/export

Copy/download from the JSON tab (and `exportSchema` / `stringifySchema`) emit a versioned document:

```json
{
  "schemaVersion": 1,
  "fields": [ { "type": "text", "key": "name", "label": "Name" } ]
}
```

- `v-model` stays a plain `FormSchema` array for `<SfForm>`.
- Rules and sources are referenced **by name only** — no functions in the exported JSON.
- Import (JSON tab **Apply**, or `importSchema` / `useShaperSchema`) validates **item by item**: invalid nodes are skipped with per-item errors; valid siblings still load. Unknown keys are kept. Documents without `schemaVersion` are treated as **v1**. Import never uses `eval` / `new Function`.

```ts
const { exportSchema, importSchema, isImportOk, SCHEMA_VERSION } = useShaperSchema()

const doc = exportSchema(schema.value) // { schemaVersion: 1, fields: [...] }
const result = importSchema(pastedJson)
if (isImportOk(result)) schema.value = result.fields
```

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

The playground ships a mock REST API (`playground/server/api/mock/[resource].get.ts`) with sample provinces,
districts and sub-districts, banks, countries, employees (server search + paging),
products by category, and a `flaky` endpoint that fails ~40% of the time.

### Features

- Palette of all schema-form field types + `section`, `row`, `slot` layout blocks (click or drag)
- Nested drag & drop across sections/rows, 12-column widths per breakpoint
- Properties panel (itself rendered by schema-form): key, label, rules, type options, visibility condition
- Live canvas renders the real inputs; duplicate keys and broken condition references are flagged
- Preview tab with create / edit / view modes and submitted payload
- JSON tab: edit, apply, copy, download (versioned `schemaVersion` document)
- Full keyboard accessibility (roving tabindex, move/insert/delete, screen-reader announcements)
- Undo / redo (Ctrl+Z / Ctrl+Shift+Z), Delete, Esc

### Keyboard shortcuts

The builder is fully usable without a mouse. Press **?** in the design view (or the help button in the toolbar) for an in-app cheat sheet.

| Keys | Action |
| --- | --- |
| `↑` / `↓` | Move focus between sibling nodes |
| `→` | Focus the first child of a container |
| `←` | Focus the parent container |
| `Enter` / `Space` | Select the focused node (opens Properties) |
| `Esc` | Return focus to the canvas (second press clears selection) |
| `Alt`+`↑` / `Alt`+`↓` | Move the node among its siblings |
| `Alt`+`→` | Move into the previous sibling container (as last child) |
| `Alt`+`←` | Move out to the parent level (after its container) |
| `Delete` / `Backspace` | Remove the selected node (undoable) |
| `Ctrl/⌘`+`D` | Duplicate the selected node |
| `Ctrl/⌘`+`Z` | Undo |
| `Ctrl/⌘`+`Shift`+`Z` | Redo |
| Palette `Enter` / `Space` | Insert the block after the selection (or inside a selected container) |

All structural moves go through the same tree operations as drag-and-drop, so undo/redo stays consistent. After move, insert, delete, undo, or redo, focus lands on a sensible node and an `aria-live` region announces the change (localized `th` / `en`).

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

### Development

```bash
npm install
npm run dev:prepare
npm run dev        # playground at http://localhost:3000
npm test           # vitest unit tests
npm run prepack    # build dist/
```

Publishing to npm is documented in [RELEASING.md](./RELEASING.md).

---

## ไทย

### ติดตั้ง

```bash
npm i @stackcloud/shaper @stackcloud/schema-form @nuxt/ui @internationalized/date
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@stackcloud/shaper'],
  shaper: {
    // locale: 'th' | 'en'   (ค่าเริ่มต้น 'th')
    // prefix: 'Shaper'       (ค่าเริ่มต้น → <ShaperBuilder>)
    // css: true
  },
})
```

### Client-only

`<ShaperBuilder>` เป็นคอมโพเนนต์ **ฝั่ง client เท่านั้น** (ไฟล์ `.client`) จึงไม่เรนเดอร์ตอน SSR และไม่ทำให้ hydration พังจาก drag-and-drop / overlay ของ Nuxt UI — ไม่จำเป็นต้องห่อด้วย `<ClientOnly>` เอง

### การใช้งาน

```vue
<script setup lang="ts">
import type { FormSchema } from '@stackcloud/schema-form'
const schema = ref<FormSchema>([])
</script>

<template>
  <UApp>
    <ShaperBuilder v-model="schema" class="h-screen" />
    <SfForm :schema="schema" submit-label="บันทึก" @submit="save" />
  </UApp>
</template>
```

`v-model` เป็น array ของฟิลด์ (FormSchema) ตามที่ `<SfForm>` ใช้ได้เลย

### schemaVersion และการนำเข้า/ส่งออก

แท็บ JSON (คัดลอก/ดาวน์โหลด) รวมถึง `exportSchema` จะได้เอกสารที่มี `schemaVersion` (เริ่มที่ **1**) และ `fields`:

```json
{
  "schemaVersion": 1,
  "fields": [ { "type": "text", "key": "name", "label": "ชื่อ" } ]
}
```

- rules / sources อ้างอิงด้วย**ชื่อเท่านั้น** — ไม่มีฟังก์ชันใน JSON ที่ส่งออก
- การนำเข้า (ปุ่มใช้ JSON หรือ `importSchema` / `useShaperSchema`) ตรวจทีละรายการ: รายการที่ผิดจะข้ามพร้อมรายงาน error ต่อรายการ โดยไม่ทำให้ทั้งฟอร์มล้ม และเก็บ key ที่ไม่รู้จักไว้
- ไฟล์ที่ไม่มี `schemaVersion` จะถือเป็น **v1**
- ไม่ใช้ `eval` / `new Function`

```ts
const { exportSchema, importSchema, isImportOk } = useShaperSchema()
const result = importSchema(pastedJson)
if (isImportOk(result)) schema.value = result.fields
```

### Features

- Palette ของ field ทุกชนิดใน schema-form + บล็อกเลย์เอาต์ `section` / `row` / `slot`
- Drag & drop ซ้อนใน section/row, ปรับความกว้าง 12 คอลัมน์ตาม breakpoint
- แผงคุณสมบัติ, แคนวาสสด, แท็บ Preview / JSON
- ใช้คีย์บอร์ดได้ครบ (roving tabindex, ย้าย/แทรก/ลบ, ประกาศ screen reader)
- Undo / redo (Ctrl+Z / Ctrl+Shift+Z), Delete, Esc

### ทางลัดแป้นพิมพ์

ใช้ builder ได้โดยไม่ต้องใช้เมาส์ กด **?** ในโหมดออกแบบ (หรือปุ่มช่วยเหลือบนแถบเครื่องมือ) เพื่อดูสรุปในแอป

| คีย์ | การทำงาน |
| --- | --- |
| `↑` / `↓` | เลื่อนโฟกัสระหว่างโหนดพี่น้อง |
| `→` | โฟกัสลูกตัวแรกของคอนเทนเนอร์ |
| `←` | โฟกัสกลับไปที่พ่อแม่ |
| `Enter` / `Space` | เลือกโหนดที่โฟกัส (เปิดคุณสมบัติ) |
| `Esc` | คืนโฟกัสไปที่ผืนผ้าใบ (กดซ้ำเพื่อยกเลิกการเลือก) |
| `Alt`+`↑` / `Alt`+`↓` | ย้ายโหนดระหว่างพี่น้อง |
| `Alt`+`→` | ย้ายเข้าคอนเทนเนอร์พี่น้องก่อนหน้า (เป็นลูกตัวสุดท้าย) |
| `Alt`+`←` | ย้ายออกไประดับพ่อแม่ (ถัดจากคอนเทนเนอร์) |
| `Delete` / `Backspace` | ลบโหนดที่เลือก (ย้อนกลับได้) |
| `Ctrl/⌘`+`D` | ทำสำเนาโหนดที่เลือก |
| `Ctrl/⌘`+`Z` | ย้อนกลับ |
| `Ctrl/⌘`+`Shift`+`Z` | ทำซ้ำ |
| Palette `Enter` / `Space` | แทรกบล็อกหลังโหนดที่เลือก (หรือภายในคอนเทนเนอร์ที่เลือก) |

การย้ายทั้งหมดใช้ tree ops เดียวกับลากวาง จึงใช้ undo/redo ได้ และหลังย้าย/แทรก/ลบ/undo/redo โฟกัสจะไปที่โหนดที่เหมาะสม พร้อมประกาศผ่าน `aria-live` (ภาษา `th` / `en`)

### พัฒนา

```bash
npm install
npm run dev:prepare
npm run dev
npm test
npm run prepack
```

วิธีปล่อยเวอร์ชันขึ้น npm ดูที่ [RELEASING.md](./RELEASING.md)
