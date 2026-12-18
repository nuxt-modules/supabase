import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'

const fixtureDir = fileURLToPath(new URL('./fixtures/database-types', import.meta.url))

function run(command: string, args: string[]) {
  const result = spawnSync('pnpm', ['exec', command, ...args], {
    cwd: fixtureDir,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  })
  return { status: result.status, output: `${result.stdout}${result.stderr}` }
}

// Type errors in the fixture itself. Errors inside the module source (`../../../src`) are left
// to the module's own typecheck, users only ever see its built declarations.
function fixtureTypeErrors(output: string) {
  return output
    .split('\n')
    .filter(line => /error TS\d+/.test(line) && !line.startsWith('../'))
}

describe('database types', () => {
  beforeAll(() => {
    const { status, output } = run('nuxi', ['prepare'])
    expect(status, output).toBe(0)
  }, 120_000)

  // The app context matters for the client side of API routes: `$fetch` and `useFetch` infer
  // their result from the server handler, type-checked with the app tsconfig (#535)
  it.each(['app', 'server'])('are inferred in the %s context', (context) => {
    const { status, output } = run('vue-tsc', ['--noEmit', '-p', `.nuxt/tsconfig.${context}.json`])
    // A failing run without any type error means vue-tsc did not run at all
    if (status !== 0) {
      expect(output, output).toMatch(/error TS\d+/)
    }
    expect(fixtureTypeErrors(output)).toEqual([])
  }, 120_000)
})
