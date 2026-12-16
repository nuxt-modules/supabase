import { resolve } from 'node:path'
import { buildNuxt, loadNuxt } from '@nuxt/kit'
import { expect, it } from 'vitest'

it.each([
  { enabled: true, redirect: true, early: true },
  { enabled: true, redirect: false, early: true },
  { enabled: true, redirect: true, challenge: '', early: false },
  { enabled: false, redirect: true, early: false },
  { enabled: false, redirect: false, early: false },
])('orders global middleware with %o', async ({ enabled, redirect, challenge = '/challenge', early }) => {
  const nuxt = await loadNuxt({
    cwd: resolve('playground'),
    overrides: {
      _prepare: true,
      buildDir: resolve('node_modules/.cache/middleware-test'),
      supabase: { redirect, mfa: { enabled, challenge } },
      hooks: {
        'app:resolve': (app) => {
          app.middleware.push({ name: 'supabase-auth', global: true, path: resolve('profile.global.ts') })
        },
      },
    },
  })
  try {
    await buildNuxt(nuxt)
    const globals = nuxt.apps.default.middleware.filter(m => m.global).map(m => m.name)
    expect(globals.filter(name => name === '@nuxtjs/supabase:auth' || name === 'supabase-auth'))
      .toEqual(early ? ['@nuxtjs/supabase:auth', 'supabase-auth'] : ['supabase-auth'])
    const plugins = nuxt.apps.default.plugins.map(plugin => plugin.src)
    expect(plugins.some(path => path.includes('/plugins/auth-redirect'))).toBe(redirect && !early)
    expect(plugins.some(path => path.includes('/plugins/sign-out.client'))).toBe(redirect || enabled)
  }
  finally {
    await nuxt.close()
  }
})
