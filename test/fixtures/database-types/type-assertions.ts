// Strict type equality, `any` never equals another type
export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false

// Fails type-checking unless the given type is `true`
export function assertType<_T extends true>() {}

// Lost database types do not always surface as a plain `any`: an unresolved type import
// turns into an error type that also passes `Equal`. That is why every check in the
// `type-checks.ts` files is paired with a `@ts-expect-error` on an unknown column,
// which only fails (as an unused directive) when the types are lost.
