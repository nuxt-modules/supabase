import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'pathe'
import { loadNuxt } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import type { NitroConfig } from 'nitropack'
import { expect, it } from 'vitest'

const ssrPkg = createRequire(import.meta.url).resolve('@supabase/ssr/package.json')
const ssrModuleBuild = join(dirname(ssrPkg), JSON.parse(readFileSync(ssrPkg, 'utf8')).module)

async function nitroAliases(server?: object) {
  let alias: NitroConfig['alias']
  const nuxt = await loadNuxt({
    cwd: fileURLToPath(new URL('./fixtures/database-types', import.meta.url)),
    overrides: { server, hooks: { 'nitro:config': (config) => { alias = config.alias } } },
  })
  await nuxt.close()
  return alias!
}

// Nitro v3 inlines the CJS `main` build otherwise, whose externals it requires as `file://` URLs
it('points Nitro to the ESM build of `@supabase/ssr` with the `nuxt/server` adapter', async () => {
  // A builder other than Nitro v2 makes the module pick the `nuxt/server` adapter, like Nuxt 5
  const alias = await nitroAliases({
    builder: { bundle: (nuxt: Nuxt) => nuxt.callHook('nitro:config', { buildDir: nuxt.options.buildDir, alias: {}, virtual: {} }) },
  })
  expect(alias['#supabase/server-adapter']).toMatch(/adapters[\\/]nuxt$/)
  expect(alias['@supabase/ssr']).toBe(ssrModuleBuild)
}, 60_000)

it('leaves `@supabase/ssr` resolution to Nitro v2', async () => {
  const alias = await nitroAliases()
  expect(alias['#supabase/server-adapter']).toMatch(/adapters[\\/]nitro2$/)
  expect(alias['@supabase/ssr']).toBeUndefined()
}, 60_000)
