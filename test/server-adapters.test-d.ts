import { expectTypeOf } from 'vitest'
import type * as nitro2 from '../src/runtime/server/adapters/nitro2'
import type * as nuxt from '../src/runtime/server/adapters/nuxt'

// The shared services resolve one adapter per app, so `pnpm typecheck` only checks their calls against nitro2
type Arities<T> = { [K in keyof T]: T[K] extends (...args: infer A) => unknown ? A['length'] : never }

expectTypeOf<Arities<typeof nuxt>>().toEqualTypeOf<Arities<typeof nitro2>>()
