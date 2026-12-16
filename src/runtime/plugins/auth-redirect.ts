import auth from '../middleware/auth'
import type { Plugin } from '#app'
import { addRouteMiddleware, defineNuxtPlugin } from '#imports'

export default defineNuxtPlugin({
  name: 'auth-redirect',
  setup() {
    addRouteMiddleware('global-auth', auth, { global: true })
  },
}) as Plugin
