import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'

function run(fixture: string, buildDir: string, command: string, args: string[]) {
  const result = spawnSync('pnpm', ['exec', command, ...args], {
    cwd: fileURLToPath(new URL(`./fixtures/${fixture}`, import.meta.url)),
    encoding: 'utf8',
    env: { ...process.env, TEST_BUILD_DIR: buildDir },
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

describe.each([
  ['database types', 'database-types', '.nuxt'],
  ['database types with a nested `buildDir`', 'database-types', '.nuxt/nested/build'],
  ['clients without a types file', 'database-types-missing', '.nuxt'],
])('%s', (_name, fixture, buildDir) => {
  beforeAll(() => {
    const { status, output } = run(fixture, buildDir, 'nuxi', ['prepare'])
    expect(status, output).toBe(0)
  }, 120_000)

  // The app context matters for the client side of API routes: `$fetch` and `useFetch` infer
  // their result from the server handler, type-checked with the app tsconfig (#535)
  it.each(['app', 'server'])('are typed correctly in the %s context', (context) => {
    const { status, output } = run(fixture, buildDir, 'vue-tsc', ['--noEmit', '-p', `${buildDir}/tsconfig.${context}.json`])
    // A failing run without any type error means vue-tsc did not run at all
    if (status !== 0) {
      expect(output, output).toMatch(/error TS\d+/)
    }
    expect(fixtureTypeErrors(output)).toEqual([])
  }, 120_000)
})
