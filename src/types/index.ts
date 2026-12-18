import type { AuthenticatorAssuranceLevels, SupabaseClientOptions } from '@supabase/supabase-js'
import type { CookieOptions } from 'nuxt/app'

declare module '@nuxt/schema' {
  interface PublicRuntimeConfig {
    supabase: {
      url: string
      key: string
      redirect: boolean
      redirectOptions: RedirectOptions
      mfa: MfaOptions
      cookieName: string
      cookiePrefix: string
      useSsrCookies: boolean
      cookieOptions: CookieOptions
      types: string | false
      clientOptions: SupabaseClientOptions<string>
      timezone: string
    }
  }
}

declare module 'nuxt/app' {
  interface PageMeta {
    /**
     * Per-route override for the MFA enforcement of the `@nuxtjs/supabase` module.
     * - `false`: skip the MFA check for this route.
     * - `'optional'`: only users with a verified factor must reach `aal2`.
     * - `'required'`: the route needs an `aal2` session. Visitors without a session are sent to the `login` route,
     *   also when the `redirect` option is disabled.
     * Requires `supabase.mfa.enabled` to be `true`. Routes outside of `redirectOptions.include` or matching an
     * `exclude` option are not checked.
     */
    supabaseMfa?: MfaRouteMeta
  }
}

declare module 'vue-router' {
  interface RouteMeta {
    supabaseMfa?: MfaRouteMeta
  }
}

export interface RedirectOptions {
  login: string
  callback: string
  include?: string[]
  exclude?: string[]
  /**
   * @deprecated Use `saveRedirectToCookie` instead.
   */
  cookieRedirect?: boolean

  /**
   * If true, when automatically redirected the redirect path will be saved to a cookie, allowing retrieval later with the `useSupabaseRedirect` composable.
   * @default false
   */
  saveRedirectToCookie?: boolean

  /**
   * If true, when the session ends (sign out, revoked or expired session) the current route is re-checked, redirecting to the login page unless it is excluded.
   * @default false
   */
  redirectOnSignOut?: boolean
}

/**
 * - `optional`: only users who enrolled at least one verified factor must complete the MFA challenge (`aal1` → `aal2`).
 * - `required`: the route needs an `aal2` session. Users without a verified factor are sent to the `enroll` route,
 *   visitors without a session to the `login` route (also when the `redirect` option is disabled).
 */
export type MfaMode = 'optional' | 'required'

export type MfaRouteMeta = MfaMode | false

export interface MfaOptions {
  /**
   * Enable the MFA (Authenticator Assurance Level) enforcement in the global auth middleware.
   * @default false
   */
  enabled: boolean

  /**
   * Enforcement mode, can be overridden per route with `definePageMeta({ supabaseMfa })`.
   * @default 'optional'
   */
  mode: MfaMode

  /**
   * Route the user is redirected to when the session is `aal1` but `aal2` is attainable (a verified factor exists).
   * @default '/mfa/challenge'
   */
  challenge: string

  /**
   * Route the user is redirected to in `required` mode when no verified factor is enrolled yet.
   * Falls back to `challenge` when not set.
   */
  enroll?: string

  /**
   * Routes excluded from the MFA check, same glob syntax as `redirectOptions.exclude`.
   * The `login`, `callback`, `challenge` and `enroll` routes and `redirectOptions.exclude` are always excluded.
   * @default []
   */
  exclude?: string[]

  /**
   * When true, the server fetches the authenticated user from Supabase Auth (`auth.getUser()`) to determine the
   * verified factors during SSR, so protected pages are never rendered for an `aal1` session that should be `aal2`.
   * The cookie-stored user object is not authenticated and must not be trusted for this decision.
   * When false, the server only checks the verified `aal` claim and the factor check happens on the client.
   * Only affects server-rendered pages, `serverSupabaseMfa()` verifies the factors unless told otherwise.
   * @default true
   */
  verifyFactorsOnServer: boolean
}

/**
 * Resolved MFA state of the current session, exposed by `useSupabaseMfa()` and `serverSupabaseMfa()`.
 */
export interface MfaState {
  /** AAL of the current access token (`aal` claim). `null` when there is no session or the state was not resolved yet. */
  currentLevel: AuthenticatorAssuranceLevels | null
  /** Highest AAL the user can reach: `aal2` when a verified factor exists. `null` when unknown or no session. */
  nextLevel: AuthenticatorAssuranceLevels | null
  /** Whether the user has at least one verified factor. `null` when the factors have not been resolved. */
  hasVerifiedFactors: boolean | null
  /**
   * `true` when the factors could not be resolved because of an error (revoked session, Auth server unreachable, ...).
   * The module then fails closed: `nextLevel` is set to `aal2` so the session is treated as one that still has to complete MFA.
   */
  failed: boolean
}
