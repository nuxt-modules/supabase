import { describe, expect, it } from 'vitest'
import { isRedirectTarget, matchesAnyPattern, matchesAnyPatternLoose } from '../src/runtime/utils/route-match'

describe('matchesAnyPattern', () => {
  it('matches exact paths and wildcards', () => {
    expect(matchesAnyPattern('/login', ['/login'])).toBe(true)
    expect(matchesAnyPattern('/public/a/b', ['/unprotected', '/public/*'])).toBe(true)
    expect(matchesAnyPattern('/public/foo/bar', ['/public/**'])).toBe(true)
    expect(matchesAnyPattern('/private/foo', ['/public/*'])).toBe(false)
    expect(matchesAnyPattern('/admin', ['/admin(/*)?'])).toBe(true)
    expect(matchesAnyPattern('/admin/users', ['/admin(/*)?'])).toBe(true)
  })

  it('stays exact about the case and a trailing slash', () => {
    expect(matchesAnyPattern('/login/', ['/login'])).toBe(false)
    expect(matchesAnyPattern('/LOGIN', ['/login'])).toBe(false)
    expect(matchesAnyPattern('/public/Post', ['/public/post'])).toBe(false)
  })

  it('ignores empty patterns', () => {
    expect(matchesAnyPattern('/login', [])).toBe(false)
    expect(matchesAnyPattern('/login', [undefined, ''])).toBe(false)
    expect(matchesAnyPattern('/mfa/challenge', [undefined, '/mfa/challenge'])).toBe(true)
  })
})

describe('matchesAnyPatternLoose', () => {
  it('matches everything the exact match does', () => {
    expect(matchesAnyPatternLoose('/admin', ['/admin'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin/users', ['/admin/*'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin', ['/admin(/*)?'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin/users', ['/admin(/*)?'])).toBe(true)
    expect(matchesAnyPatternLoose('/user', ['/admin', '/user'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin/', ['/admin/'])).toBe(true)
  })

  it('does not match other paths', () => {
    expect(matchesAnyPatternLoose('/administrator', ['/admin'])).toBe(false)
    expect(matchesAnyPatternLoose('/admin/users', ['/admin'])).toBe(false)
    expect(matchesAnyPatternLoose('/foo/admin', ['/admin'])).toBe(false)
    expect(matchesAnyPatternLoose('/', ['/admin'])).toBe(false)
    expect(matchesAnyPatternLoose('/admin', [])).toBe(false)
    expect(matchesAnyPatternLoose('/admin', [undefined, ''])).toBe(false)
  })

  it('ignores a trailing slash and repeated slashes', () => {
    expect(matchesAnyPatternLoose('/admin/', ['/admin'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin//', ['/admin'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin/users/', ['/admin/users'])).toBe(true)
    expect(matchesAnyPatternLoose('//admin//users', ['/admin/users'])).toBe(true)
  })

  it('ignores the case', () => {
    expect(matchesAnyPatternLoose('/ADMIN', ['/admin'])).toBe(true)
    expect(matchesAnyPatternLoose('/Admin/', ['/admin'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin', ['/Admin'])).toBe(true)
    expect(matchesAnyPatternLoose('/ADMIN/users', ['/admin/*'])).toBe(true)
    expect(matchesAnyPatternLoose('/ADMIN/Users/', ['/admin(/*)?'])).toBe(true)
  })

  it('matches percent-encoded paths', () => {
    expect(matchesAnyPatternLoose('/caf%C3%A9', ['/café'])).toBe(true)
    expect(matchesAnyPatternLoose('/CAF%c3%a9/', ['/café'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin%2Fusers', ['/admin(/*)?'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin%', ['/admin'])).toBe(false)
  })

  it('matches the root path', () => {
    expect(matchesAnyPatternLoose('/', ['/'])).toBe(true)
    expect(matchesAnyPatternLoose('//', ['/'])).toBe(true)
    expect(matchesAnyPatternLoose('/', ['/*'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin', ['/'])).toBe(false)
  })

  it('covers the path without the trailing slash of a pattern', () => {
    expect(matchesAnyPatternLoose('/admin', ['/admin/'])).toBe(true)
    expect(matchesAnyPatternLoose('/ADMIN', ['/admin/'])).toBe(true)
    expect(matchesAnyPatternLoose('/admin/users', ['/admin/'])).toBe(false)
  })

  it('does not widen a pattern beyond that', () => {
    expect(matchesAnyPatternLoose('/admin', ['/admin/*'])).toBe(false)
    expect(matchesAnyPatternLoose('/about', ['/admin|/'])).toBe(false)
    expect(matchesAnyPatternLoose('/admin', ['/admin\\/'])).toBe(false)
  })

  it('never misses a path the exact match covers, also with negations in the pattern', () => {
    const patterns = ['/admin/(?!guide$).*', '/(?!public|login).*', '/[^p]*', '/admin(/*)?', '/*/edit', '/a|/b/']
    const segments = ['', 'admin', 'ADMIN', 'guide', 'GUIDE', 'public', 'Public', 'p', 'P', 'edit', 'a', 'b', 'x']
    const paths = segments.flatMap(a => segments.flatMap(b => [`/${a}`, `/${a}/`, `/${a}/${b}`, `/${a}/${b}/`, `//${a}/${b}`]))

    for (const pattern of patterns) {
      for (const path of paths) {
        if (matchesAnyPattern(path, [pattern])) {
          expect(matchesAnyPatternLoose(path, [pattern]), `${path} against ${pattern}`).toBe(true)
        }
      }
    }
  })

  it('handles a long run of slashes without slowing down', () => {
    const path = `/admin${'/'.repeat(50000)}x`
    const start = performance.now()

    expect(matchesAnyPatternLoose(path, ['/admin'])).toBe(false)
    expect(performance.now() - start).toBeLessThan(250)
  })
})

describe('isRedirectTarget', () => {
  it('matches the path of the target, with or without a query or a hash', () => {
    expect(isRedirectTarget('/login', '/login')).toBe(true)
    expect(isRedirectTarget('/login', '/login?from=guard')).toBe(true)
    expect(isRedirectTarget('/login', '/login#form')).toBe(true)
  })

  it('does not match another path or spelling', () => {
    expect(isRedirectTarget('/login/', '/login')).toBe(false)
    expect(isRedirectTarget('/LOGIN', '/login')).toBe(false)
    expect(isRedirectTarget('/admin', '/login?from=guard')).toBe(false)
    expect(isRedirectTarget('/login', undefined)).toBe(false)
  })
})
