import { banks, categories, countries, departments, districts, type Item, products, provinces, subdistricts, users } from '../../utils/mock-data'

/**
 * Mock REST endpoint: GET /api/mock/:resource
 *
 * Query:
 *   search    case-insensitive match on name/description
 *   page      1-based (default 1)
 *   pageSize  default 20, max 100
 *   include   comma-separated ids always returned (labels for already-selected values)
 *   <parent>  filters, e.g. province=P01, district=P01-D07, category=C2, department=DEP3
 *   delay     override latency in ms (default: random 250–700)
 *
 * Response: { items: Item[], hasMore: boolean, total: number }
 */
const RESOURCES: Record<string, { data: Item[], filters?: Record<string, string> }> = {
  provinces: { data: provinces },
  districts: { data: districts, filters: { province: 'provinceId' } },
  subdistricts: { data: subdistricts, filters: { district: 'districtId' } },
  banks: { data: banks },
  countries: { data: countries },
  users: { data: users, filters: { department: 'departmentId' } },
  departments: { data: departments },
  categories: { data: categories },
  products: { data: products, filters: { category: 'categoryId' } },
}

export default defineEventHandler(async (event) => {
  const resource = getRouterParam(event, 'resource') ?? ''
  const q = getQuery(event) as Record<string, string | undefined>

  await sleep(q.delay ? Number(q.delay) : 250 + Math.random() * 450)

  // Unreliable upstream: fails about 40% of the time, to exercise error states
  if (resource === 'flaky') {
    if (Math.random() < 0.4) throw createError({ statusCode: 503, statusMessage: 'Upstream service unavailable' })
    return page(banks, q)
  }

  const def = RESOURCES[resource]
  if (!def) throw createError({ statusCode: 404, statusMessage: `Unknown resource "${resource}"` })

  let rows = def.data
  for (const [param, field] of Object.entries(def.filters ?? {})) {
    if (param in q) {
      // a parent filter that is present but empty means "no parent chosen" → nothing to list
      rows = q[param] ? rows.filter(r => r[field] === q[param]) : []
    }
  }
  return page(rows, q, def.data)
})

function page(rows: Item[], q: Record<string, string | undefined>, all: Item[] = rows) {
  const search = (q.search ?? '').trim().toLowerCase()
  if (search) rows = rows.filter(r => `${r.name} ${r.description ?? ''} ${r.id}`.toLowerCase().includes(search))

  const pageSize = Math.min(Math.max(Number(q.pageSize) || 20, 1), 100)
  const pageNo = Math.max(Number(q.page) || 1, 1)
  const start = (pageNo - 1) * pageSize
  let items = rows.slice(start, start + pageSize)

  // Selected values outside this page still need their labels
  const include = (q.include ?? '').split(',').filter(Boolean)
  if (pageNo === 1 && include.length) {
    const extra = all.filter(r => include.includes(r.id) && !items.some(i => i.id === r.id))
    items = [...extra, ...items]
  }

  return { items, hasMore: start + pageSize < rows.length, total: rows.length }
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
