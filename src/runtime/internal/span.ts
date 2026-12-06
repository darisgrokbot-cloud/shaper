// Literal class strings so Tailwind's scanner keeps every variant (via @source on this runtime dir)
const BASE = ['', 'col-span-1', 'col-span-2', 'col-span-3', 'col-span-4', 'col-span-5', 'col-span-6', 'col-span-7', 'col-span-8', 'col-span-9', 'col-span-10', 'col-span-11', 'col-span-12']
const MD = ['', '@md:col-span-1', '@md:col-span-2', '@md:col-span-3', '@md:col-span-4', '@md:col-span-5', '@md:col-span-6', '@md:col-span-7', '@md:col-span-8', '@md:col-span-9', '@md:col-span-10', '@md:col-span-11', '@md:col-span-12']

export type SpanValue = number | { base?: number, sm?: number, md?: number, lg?: number, xl?: number } | undefined

/** Canvas column classes; the canvas is a query container, so `md` follows canvas width */
export function canvasSpan(span: SpanValue): string {
  if (typeof span === 'number') return BASE[span] ?? 'col-span-12'
  const base = BASE[span?.base ?? 12] ?? 'col-span-12'
  const md = span?.md ?? span?.lg ?? span?.sm
  return md ? `${base} ${MD[md] ?? ''}` : base
}
