import { dirname } from 'node:path'
import { addComponentsDir, addImports, addTemplate, createResolver, defineNuxtModule, resolvePath } from '@nuxt/kit'
import { defu } from 'defu'
import type { ModuleDependencies, Nuxt } from '@nuxt/schema'

export type { ShaperBlock, ShaperNode, ShaperLocale, ShaperSource } from './runtime/core/types'
export type { ShaperDocument, ImportResult, ImportItemError } from './runtime/core/serialize'

export interface ModuleOptions {
  /** Component prefix, e.g. Shaper → <ShaperBuilder> (default: 'Shaper') */
  prefix: string
  /** Builder UI locale: 'th' | 'en' (default: 'th') */
  locale: 'th' | 'en'
  /**
   * Inject Tailwind + Nuxt UI CSS with @source for Shaper and schema-form (default: true).
   * When true, schema-form's own CSS injection is turned off so Tailwind is imported once.
   */
  css: boolean
}

const defaults: ModuleOptions = {
  prefix: 'Shaper',
  locale: 'th',
  css: true,
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@stackcloud/shaper',
    configKey: 'shaper',
    compatibility: { nuxt: '>=4.0.0' },
  },
  defaults,
  moduleDependencies: (nuxt: Nuxt): ModuleDependencies => {
    const css = (nuxt.options as { shaper?: Partial<ModuleOptions> }).shaper?.css ?? defaults.css
    return {
      '@nuxt/ui': {},
      // Shaper imports Tailwind once with both @source paths, so schema-form must not inject it again.
      '@stackcloud/schema-form': css ? { overrides: { css: false } } : {},
    }
  },
  async setup(options, nuxt) {
    const { resolve } = createResolver(import.meta.url)
    const runtimeDir = resolve('./runtime')
    const resolved = defu(options, defaults)

    const publicConfig = nuxt.options.runtimeConfig.public as Record<string, unknown>
    publicConfig.shaper = defu(publicConfig.shaper as object, { locale: resolved.locale })

    // Builder.client.vue → client-only <ShaperBuilder> (avoids SSR/hydration breakage from drag-and-drop UI)
    addComponentsDir({
      path: resolve('./runtime/components'),
      prefix: resolved.prefix,
      pathPrefix: false,
    })
    addImports([
      { name: 'defineShaperBlock', from: resolve('./runtime/core/blocks') },
      { name: 'shaperToSchema', from: resolve('./runtime/core/tree') },
      { name: 'schemaToShaper', from: resolve('./runtime/core/tree') },
      { name: 'exportSchema', from: resolve('./runtime/core/serialize') },
      { name: 'importSchema', from: resolve('./runtime/core/serialize') },
      { name: 'stringifySchema', from: resolve('./runtime/core/serialize') },
      { name: 'isImportOk', from: resolve('./runtime/core/serialize') },
      { name: 'SCHEMA_VERSION', from: resolve('./runtime/core/serialize') },
      { name: 'useShaperSchema', from: resolve('./runtime/composables/useShaperSchema') },
    ])
    nuxt.options.build.transpile.push(runtimeDir)

    const toPosix = (p: string) => p.replaceAll('\\', '/')
    const schemaFormRuntime = toPosix(`${dirname(await resolvePath('@stackcloud/schema-form'))}/runtime`)
    // schema-form does not export its component; reach it by path so the user's `schemaForm.prefix` doesn't matter
    nuxt.options.alias['#shaper/sf-form'] = `${schemaFormRuntime}/components/Form.vue`

    if (resolved.css) {
      const template = addTemplate({
        filename: 'shaper.css',
        write: true,
        getContents: () => [
          '@import "tailwindcss";',
          '@import "@nuxt/ui";',
          `@source "${toPosix(schemaFormRuntime)}";`,
          `@source "${toPosix(runtimeDir)}";`,
          '',
        ].join('\n'),
      })
      nuxt.options.css.unshift(template.dst)
    }
  },
})
