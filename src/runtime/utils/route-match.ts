/**
 * Match a path against glob-like patterns where `*` matches any sequence of characters.
 */
export function matchesAnyPattern(path: string, patterns: (string | undefined)[]): boolean {
  return patterns.some((pattern) => {
    if (!pattern) return false
    const regex = new RegExp(`^${pattern.replace(/\*/g, '.*')}$`)
    return regex.test(path)
  })
}
