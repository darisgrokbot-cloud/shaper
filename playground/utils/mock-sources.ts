import type { SourceContext } from '@stackcloud/schema-form'
import type { ShaperSource } from '../../src/runtime/core/types'

/**
 * Loader for the playground's mock REST API (server/api/mock/[resource].get.ts).
 * Sends search, paging, the selected ids (so their labels resolve in edit/view mode) and any bound params.
 */
function api(resource: string) {
  return (ctx: SourceContext) => $fetch<{ items: unknown[], hasMore: boolean, total: number }>(`/api/mock/${resource}`, {
    query: {
      search: ctx.search || undefined,
      page: ctx.page,
      pageSize: ctx.pageSize,
      include: ctx.selected.length ? ctx.selected.join(',') : undefined,
      ...ctx.params,
    },
    signal: ctx.signal,
  })
}

export const mockSources: Record<string, ShaperSource> = {
  provinces: {
    load: api('provinces'),
    label: { th: 'จังหวัด (77)', en: 'Provinces (77)' },
    description: { th: 'GET /api/mock/provinces', en: 'GET /api/mock/provinces' },
  },
  districts: {
    load: api('districts'),
    label: { th: 'อำเภอ / เขต', en: 'Districts' },
    description: { th: 'ตามจังหวัด · มีข้อมูล กทม. เชียงใหม่ ภูเก็ต นนทบุรี ชลบุรี ขอนแก่น', en: 'By province · sample data for 6 provinces' },
    params: [{ name: 'province', label: { th: 'จังหวัด', en: 'province' } }],
  },
  subdistricts: {
    load: api('subdistricts'),
    label: { th: 'ตำบล / แขวง', en: 'Sub-districts' },
    description: { th: 'ตามอำเภอ · ตัวอย่าง: เมืองภูเก็ต กะทู้ ถลาง ปทุมวัน จตุจักร บางรัก เมืองเชียงใหม่', en: 'By district · sample data for 7 districts' },
    params: [{ name: 'district', label: { th: 'อำเภอ', en: 'district' } }],
  },
  banks: {
    load: api('banks'),
    label: { th: 'ธนาคาร', en: 'Banks' },
    description: { th: '15 ธนาคารพร้อมรหัส', en: '15 Thai banks with codes' },
  },
  countries: {
    load: api('countries'),
    label: { th: 'ประเทศ', en: 'Countries' },
    description: { th: '30 ประเทศ พร้อมธง', en: '30 countries with flags' },
  },
  departments: {
    load: api('departments'),
    label: { th: 'แผนก', en: 'Departments' },
  },
  users: {
    load: api('users'),
    label: { th: 'พนักงาน (160 คน)', en: 'Employees (160)' },
    description: { th: 'ค้นหาฝั่ง server + แบ่งหน้า · กรองตามแผนกได้', en: 'Server search + paging · filter by department' },
    params: [{ name: 'department', label: { th: 'แผนก', en: 'department' } }],
  },
  categories: {
    load: api('categories'),
    label: { th: 'หมวดสินค้า', en: 'Product categories' },
  },
  products: {
    load: api('products'),
    label: { th: 'สินค้า', en: 'Products' },
    description: { th: 'ตามหมวดสินค้า', en: 'By category' },
    params: [{ name: 'category', label: { th: 'หมวด', en: 'category' } }],
  },
  flaky: {
    load: api('flaky'),
    label: { th: '⚠️ API ไม่เสถียร', en: '⚠️ Unreliable API' },
    description: { th: 'ล้มเหลว ~40% ไว้ทดสอบสถานะ error', en: 'Fails ~40% of the time, to test error states' },
  },
}
