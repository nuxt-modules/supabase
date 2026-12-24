import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import { defu } from 'defu'
import { relative } from 'pathe'
import { defineNuxtModule, addPlugin, addServerHandler, addServerPlugin, createResolver, addTemplate, useLogger, addImportsDir, extendViteConfig } from '@nuxt/kit'
import * as kit from '@nuxt/kit'
import type { CookieOptions } from 'nuxt/app'
import type { SupabaseClientOptions } from '@supabase/supabase-js'
import type { NitroConfig, NitroRouteConfig } from 'nitropack'
import { defaultCookiePrefix } from './runtime/utils/cookie-prefix'
import type { MfaOptions, RedirectOptions } from './types'

export * from './types'

export interface ModuleOptions {
  /**
   * Supabase API URL
   * @default process.env.NUXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
   * @example 'https://*.supabase.co'
   * @type string
   * @docs https://supabase.com/docs/reference/javascript/initializing#parameters
   */
  url: string

  /**
   * Supabase Client publishable API Key (previously known as 'anon key')
   * @default process.env.NUXT_PUBLIC_SUPABASE_KEY || process.env.SUPABASE_KEY
   * @example '123456789'
   * @type string
   * @docs https://supabase.com/docs/reference/javascript/initializing#parameters
   */
  key: string

  /**
   * Supabase Legacy 'service_role' key (deprecated)
   * @default process.env.NUXT_SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_KEY
   * @example '123456789'
   * @type string
   * @docs https://supabase.com/docs/reference/javascript/initializing#parameters
   * @deprecated Use `secretKey` instead. Will be removed in a future version.
   */
  serviceKey: string

  /**
   * Supabase Secret key
   * @default process.env.NUXT_SUPABASE_SECRET_KEY || process.env.SUPABASE_SECRET_KEY
   * @example '123456789'
   * @type string
   * @docs https://supabase.com/blog/jwt-signing-keys
   */
  secretKey: string

  /**
   * Redirect automatically to login page if user is not authenticated
   * @default `true`
   * @type boolean
   */
  redirect?: boolean

  /**
   * Redirection options, set routes for login and callback redirect
   * @default
   * {
      login: '/login',
      callback: '/confirm',
      exclude: [],
    }
   * @type RedirectOptions
   */
  redirectOptions?: RedirectOptions

  /**
   * Multi-factor authentication (Authenticator Assurance Level) enforcement options.
   * When enabled, the global auth middleware redirects `aal1` sessions that have to reach `aal2` to the `challenge` route.
   * @default
   * {
      enabled: false,
      mode: 'optional',
      challenge: '/mfa/challenge',
      enroll: undefined,
      exclude: [],
      verifyFactorsOnServer: true,
    }
   * @type MfaOptions
   * @docs https://supabase.com/docs/guides/auth/auth-mfa
   */
  mfa?: Partial<MfaOptions>

  /**
   * Cookie name used for storing the redirect path when using the `redirect` option, added in front of `-redirect-path` to form the full cookie name e.g. `sb-redirect-path`
   * @default 'sb'
   * @type string
   * @deprecated Use `cookiePrefix` instead.
   */
  cookieName?: string

  /**
   * The prefix used for all supabase cookies, and the redirect cookie.
   * @default The default storage key from the supabase-js client.
   * @type string
   */
  cookiePrefix?: string

  /**
   * If true, the supabase client will use cookies to store the session, allowing the session to be used from the server in ssr mode.
   * Some `clientOptions` are not configurable when this is enabled. See the docs for more details.
   *
   * If false, the server will not be able to access the session.
   * @default true
   * @type boolean
   */
  useSsrCookies?: boolean

  /**
   * Cookie options
   * @default {
      maxAge: 60 * 60 * 8,
      sameSite: 'lax',
      secure: true,
    }
   * @type CookieOptions
   * @docs https://nuxt.com/docs/api/composables/use-cookie#options
   */
  cookieOptions?: CookieOptions

  /**
   * Path to Supabase database type definitions file
   * @default '~/types/database.types.ts'
   * @type string
   */
  types?: string | false

  /**
   * Supabase client options (overrides default options from `@supabase/ssr`)
   * @default { }
   * @type object
   * @docs https://supabase.com/docs/reference/javascript/initializing#parameters
   */
  clientOptions?: SupabaseClientOptions<string>

  /**
   * Time zone sent to PostgREST in the `Prefer: timezone` header.
   * Use `'browser'` for the viewer's zone, ignored on the server.
   * @default ''
   * @example 'America/New_York'
   * @type string
   * @docs https://docs.postgrest.org/en/v12/references/api/preferences.html#timezone
   */
  timezone?: 'browser' | (string & {})
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@nuxtjs/supabase',
    configKey: 'supabase',
    compatibility: {
      nuxt: '>=3.0.0',
    },
  },
  defaults: {
    // Env var resolution order: NUXT_PUBLIC_*/NUXT_* (recommended) → SUPABASE_* (legacy fallback) → undefined
    url: process.env.NUXT_PUBLIC_SUPABASE_URL
      || process.env.SUPABASE_URL || undefined,
    key: process.env.NUXT_PUBLIC_SUPABASE_KEY
      || process.env.SUPABASE_KEY
      || process.env.SUPABASE_PUBLISHABLE_KEY
      || process.env.SUPABASE_ANON_KEY
      || process.env.NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      || process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    serviceKey: process.env.NUXT_SUPABASE_SERVICE_KEY
      || process.env.SUPABASE_SERVICE_KEY || undefined,
    secretKey: process.env.NUXT_SUPABASE_SECRET_KEY
      || process.env.SUPABASE_SECRET_KEY
      || process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
    redirect: true,
    redirectOptions: {
      login: '/login',
      callback: '/confirm',
      exclude: [],
      cookieRedirect: false,
      saveRedirectToCookie: false,
      redirectOnSignOut: false,
    },
    mfa: {
      enabled: false,
      mode: 'optional',
      challenge: '/mfa/challenge',
      enroll: undefined,
      exclude: [],
      verifyFactorsOnServer: true,
    },
    cookieName: 'sb',
    cookiePrefix: undefined,
    useSsrCookies: true,
    cookieOptions: {
      maxAge: 60 * 60 * 8,
      sameSite: 'lax',
      secure: true,
    } as CookieOptions,
    types: '~/types/database.types.ts',
    clientOptions: {} as SupabaseClientOptions<string>,
    timezone: '',
  },
  setup(options, nuxt) {
    const logger = useLogger('@nuxt/supabase')
    const { resolve, resolvePath } = createResolver(import.meta.url)

    // Public runtimeConfig
    nuxt.options.runtimeConfig.public.supabase = defu(nuxt.options.runtimeConfig.public.supabase, {
      url: options.url,
      key: options.key,
      redirect: options.redirect,
      redirectOptions: options.redirectOptions,
      mfa: options.mfa,
      cookieName: options.cookieName,
      cookiePrefix: options.cookiePrefix,
      useSsrCookies: options.useSsrCookies,
      cookieOptions: options.cookieOptions,
      clientOptions: options.clientOptions,
      timezone: options.timezone,
    })

    // Private runtimeConfig
    nuxt.options.runtimeConfig.supabase = defu(nuxt.options.runtimeConfig.supabase || {}, {
      serviceKey: options.serviceKey,
      secretKey: options.secretKey,
    })

    const finalUrl = nuxt.options.runtimeConfig.public.supabase.url

    // Warn if the url isn't set.
    if (!finalUrl) {
      logger.warn('Missing `NUXT_PUBLIC_SUPABASE_URL`, set it in `.env` or via `runtimeConfig.public.supabase.url` in `nuxt.config.ts`.')
    }
    else {
      try {
        // Use the default storage key as defined by the supabase-js client if no cookiePrefix is set.
        const defaultStorageKey = defaultCookiePrefix(finalUrl)
        const currentPrefix = nuxt.options.runtimeConfig.public.supabase.cookiePrefix
        nuxt.options.runtimeConfig.public.supabase.cookiePrefix = currentPrefix || defaultStorageKey
      }
      catch (error) {
        logger.error(
          `Invalid Supabase URL: "${finalUrl}". `
          + `Please provide a valid URL (e.g., https://example.supabase.co or http://localhost:5432)`, error)

        // Use fallback prefix
        const currentPrefix = nuxt.options.runtimeConfig.public.supabase.cookiePrefix
        nuxt.options.runtimeConfig.public.supabase.cookiePrefix = currentPrefix || 'sb-auth-token'

        // Fail build in production
        if (!nuxt.options.dev) {
          throw new Error(`Invalid Supabase URL: "${finalUrl}". Provide a valid URL or leave it unset for runtime configuration.`, { cause: error })
        }
      }
    }

    // Warn if the key isn't set.
    if (!nuxt.options.runtimeConfig.public.supabase.key) {
      logger.warn('Missing `NUXT_PUBLIC_SUPABASE_KEY`, set it in `.env` or via `runtimeConfig.public.supabase.key` in `nuxt.config.ts`.')
    }

    // Warn for deprecated features.
    if (nuxt.options.runtimeConfig.public.supabase.redirectOptions.cookieRedirect) {
      logger.warn('The `cookieRedirect` option is deprecated, use `saveRedirectToCookie` instead.')
    }
    if (nuxt.options.runtimeConfig.public.supabase.cookieName != 'sb') {
      logger.warn('The `cookieName` option is deprecated, use `cookiePrefix` instead.')
    }

    // Warn about service key deprecation and check for secret key
    const supabaseConfig = nuxt.options.runtimeConfig.supabase as { serviceKey?: string, secretKey?: string }
    const hasServiceKey = !!supabaseConfig?.serviceKey
    const hasSecretKey = !!supabaseConfig?.secretKey

    if (hasServiceKey && !hasSecretKey) {
      logger.warn('`SUPABASE_SERVICE_KEY` is deprecated. Migrate to `NUXT_SUPABASE_SECRET_KEY`. See: https://supabase.com/blog/jwt-signing-keys')
    }

    // ensure callback URL is not using SSR
    const mergedOptions = nuxt.options.runtimeConfig.public.supabase
    if (mergedOptions.redirect && mergedOptions.redirectOptions.callback) {
      const routeRules: NitroConfig['routeRules'] = {}
      routeRules[mergedOptions.redirectOptions.callback] = { ssr: false } as NitroRouteConfig
      nuxt.options.nitro = defu(nuxt.options.nitro, {
        routeRules,
      })
    }

    // Transpile runtime
    const runtimeDir = fileURLToPath(new URL('./runtime', import.meta.url))
    nuxt.options.build.transpile.push(runtimeDir)

    // Add supabase plugins on server and client
    addPlugin(resolve(runtimeDir, 'plugins', 'supabase.client'))
    addPlugin(resolve(runtimeDir, 'plugins', 'supabase.server'))

    // Validate MFA options
    if (mergedOptions.mfa?.enabled) {
      if (!mergedOptions.mfa.challenge) {
        logger.warn('`mfa.enabled` is set but `mfa.challenge` is empty, the MFA enforcement in the auth middleware is disabled.')
      }
      // The middleware compares these options with the route path, anything else would redirect in a loop
      for (const name of ['challenge', 'enroll'] as const) {
        const route = mergedOptions.mfa[name]
        if (route && (!route.startsWith('/') || /[?#]/.test(route))) {
          logger.warn(`\`mfa.${name}\` must be a route path starting with \`/\` without query or hash, got "${route}".`)
        }
      }
      if (!['optional', 'required'].includes(mergedOptions.mfa.mode)) {
        logger.warn(`Unknown \`mfa.mode\` "${mergedOptions.mfa.mode}", it is treated as \`required\`. Use \`optional\` or \`required\`.`)
      }
      if (!mergedOptions.useSsrCookies && mergedOptions.mfa.verifyFactorsOnServer) {
        logger.info('`mfa.verifyFactorsOnServer` has no effect when `useSsrCookies` is disabled, the MFA check runs on the client only.')
      }
    }

    // Add route middleware plugin for redirect and MFA enforcement
    if (mergedOptions.redirect || mergedOptions.mfa?.enabled) {
      addPlugin(resolve(runtimeDir, 'plugins', 'auth-redirect'))
    }

    // Add composables imports
    addImportsDir(resolve('./runtime/composables'))

    // Nitro v2 hosts and older @nuxt/kit versions get the h3 adapter, other server runtimes the `nuxt/server` one
    const nitro2Adapter = resolve('./runtime/server/adapters/nitro2')
    const serverAdapter = kit.resolveServerVariant?.({
      nuxt: resolve('./runtime/server/adapters/nuxt'),
      nitro2: nitro2Adapter,
    }) ?? nitro2Adapter
    nuxt.options.alias['#supabase/server-adapter'] = serverAdapter
    addServerHandler({ middleware: true, handler: resolve('./runtime/server/middleware/isr') })
    addServerPlugin(resolve(`./runtime/server/plugins/${serverAdapter === nitro2Adapter ? 'isr-nitro2' : 'isr-nitro3'}`))
    // Nitro v3 dev otherwise loads the `module` build of `@supabase/ssr`, which Node cannot import
    if (serverAdapter !== nitro2Adapter) {
      nuxt.options.build.transpile.push('@supabase/ssr')
    }

    nuxt.hook('nitro:config', (nitroConfig) => {
      nitroConfig.alias = nitroConfig.alias || {}

      // Inline module runtime in Nitro bundle
      nitroConfig.externals = defu(typeof nitroConfig.externals === 'object' ? nitroConfig.externals : {}, {
        inline: [resolve('./runtime')],
      })
      nitroConfig.alias['#supabase/server'] = resolve('./runtime/server/services')
      nitroConfig.alias['#supabase/server-adapter'] = serverAdapter
      nitroConfig.alias['#supabase/database'] = resolve(nitroConfig.buildDir!, 'types/supabase-database')
      // Nitro v3 otherwise inlines the CJS `main` build, which requires its dependencies as `file://` URLs that Node cannot load
      if (serverAdapter !== nitro2Adapter) {
        nitroConfig.alias['@supabase/ssr'] = fileURLToPath(import.meta.resolve('@supabase/ssr/dist/module/index.js'))
      }
    })

    addTemplate({
      filename: 'types/supabase.d.ts',
      getContents: () =>
        [
          'declare module \'#supabase/server\' {',
          `  const serverSupabaseClient: typeof import('${resolve('./runtime/server/services')}').serverSupabaseClient`,
          `  const serverSupabaseServiceRole: typeof import('${resolve(
            './runtime/server/services',
          )}').serverSupabaseServiceRole`,
          `  const serverSupabaseUser: typeof import('${resolve('./runtime/server/services')}').serverSupabaseUser`,
          `  const serverSupabaseSession: typeof import('${resolve('./runtime/server/services')}').serverSupabaseSession`,
          `  const serverSupabaseMfa: typeof import('${resolve('./runtime/server/services')}').serverSupabaseMfa`,
          '}',
        ].join('\n'),
    })

    addTemplate({
      filename: 'types/supabase-database.d.ts',
      getContents: async () => {
        if (options.types) {
          try {
            // resolvePath is used to minify user input error.
            const path = await resolvePath(options.types)
            const typesPath = resolve(nuxt.options.buildDir, 'types')

            if (fs.existsSync(path)) {
              // Make the path relative to the "types" directory.
              return `export * from '${relative(typesPath, path)}'`
            }
            else {
              logger.warn(
                `Database types configured at "${options.types}" but file not found at "${path}". `
                + `Using "Database = any".`,
              )
            }
          }
          catch (error) {
            logger.error(`Failed to load Supabase database types from "${options.types}":`, error)
          }
        }

        return `export type Database = any`
      },
    })

    nuxt.hook('prepare:types', async (options) => {
      options.references.push({ path: resolve(nuxt.options.buildDir, 'types/supabase.d.ts') })
    })

    // Transpile websocket only for non dev environments (except cloudflare)
    if (!nuxt.options.dev && !['cloudflare'].includes(process.env.NITRO_PRESET as string)) {
      nuxt.options.build.transpile.push('websocket')
    }

    extendViteConfig((config) => {
      config.optimizeDeps = config.optimizeDeps || {}
      config.optimizeDeps.include = config.optimizeDeps.include || []
      config.optimizeDeps.include.push('@nuxtjs/supabase > @supabase/ssr > cookie')
    })
  },
})
