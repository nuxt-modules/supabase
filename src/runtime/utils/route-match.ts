const globToRegExpSource = (pattern: string): string => pattern.replace(/\*/g, '.*')

const exactCache = new Map<string, RegExp>()
const looseCache = new Map<string, RegExp[]>()

function toRegExp(pattern: string): RegExp {
  let regex = exactCache.get(pattern)
  if (!regex) {
    regex = new RegExp(`^${globToRegExpSource(pattern)}$`)
    exactCache.set(pattern, regex)
  }
  return regex
}

/**
 * The pattern without regard to the case. A pattern that ends with a slash also gets a variant without it, so
 * `/admin/` covers `/admin` too.
 */
function toLooseRegExps(pattern: string): RegExp[] {
  let regexes = looseCache.get(pattern)
  if (!regexes) {
    regexes = [new RegExp(`^${globToRegExpSource(pattern)}$`, 'i')]

    const trimmed = trimTrailingSlashes(pattern)
    if (trimmed !== pattern) {
      try {
        regexes.push(new RegExp(`^(?:${globToRegExpSource(trimmed)})$`, 'i'))
      }
      catch {
        // The slash was part of the pattern's syntax, there is no variant without it
      }
    }
    looseCache.set(pattern, regexes)
  }
  return regexes
}

function decodePath(path: string): string {
  try {
    return decodeURIComponent(path)
  }
  catch {
    return path
  }
}

function trimTrailingSlashes(path: string): string {
  let end = path.length
  while (end > 1 && path.charCodeAt(end - 1) === 47) end--
  return path.slice(0, end)
}

/**
 * Other spellings of a path that the router can resolve to the same page: percent-encoded, with repeated slashes or
 * with a trailing slash.
 */
function pathVariants(path: string): string[] {
  const variants = new Set<string>()
  for (const candidate of [path, decodePath(path)]) {
    variants.add(candidate)
    variants.add(trimTrailingSlashes(candidate.replace(/\/{2,}/g, '/')))
  }
  return [...variants]
}

/**
 * Match a path against glob-like patterns where `*` matches any sequence of characters.
 */
export function matchesAnyPattern(path: string, patterns: (string | undefined)[]): boolean {
  return patterns.some(pattern => !!pattern && toRegExp(pattern).test(path))
}

/**
 * Like `matchesAnyPattern`, but also matches the other spellings the router resolves to the same page: a different
 * case, a trailing slash, repeated slashes and percent-encoded characters.
 *
 * Use it where a miss leaves a page unprotected: `/admin/` and `/ADMIN` render the `/admin` page, so they have to match
 * an `/admin` pattern as well. Every path `matchesAnyPattern` matches is matched here too.
 */
export function matchesAnyPatternLoose(path: string, patterns: (string | undefined)[]): boolean {
  if (matchesAnyPattern(path, patterns)) return true

  const variants = pathVariants(path)
  return patterns.some((pattern) => {
    if (!pattern) return false
    return toLooseRegExps(pattern).some(regex => variants.some(variant => regex.test(variant)))
  })
}

/**
 * Whether a path is the route a redirect target leads to. The target can carry a query or a hash (`/login?from=guard`),
 * which a pattern match on the path never covers.
 */
export function isRedirectTarget(path: string, target: string | undefined): boolean {
  return !!target && path === target.split(/[?#]/)[0]
}
