import { $, Glob, file } from 'bun'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Run without a terminal, as in CI or from an AI agent: the generator must not ask anything
const bin = join(import.meta.dir, '..', 'bin', 'index.ts')
let workDir: string

beforeAll(async () => {
  workDir = await mkdtemp(join(tmpdir(), 'create-bun-mcp-'))
})
afterAll(() => rm(workDir, { recursive: true, force: true }))

const create = (...args: string[]) => $`bun ${bin} ${args} < /dev/null`.cwd(workDir).nothrow().quiet()

async function files(project: string) {
  return (await Array.fromAsync(new Glob('**/*').scan({ cwd: project, dot: true })))
    .filter((path) => !path.startsWith('node_modules/') && path !== 'bun.lock')
    .sort()
}

async function leftoverMarkers(project: string) {
  const found: string[] = []
  for (const path of await files(project)) {
    if (/@feature|@end/.test(await file(join(project, path)).text())) found.push(path)
  }
  return found
}

describe('create-bun-mcp', () => {
  test('--help prints the options', async () => {
    const result = await create('--help')
    expect(result.exitCode).toBe(0)
    expect(result.stdout.toString()).toContain('--no-elicitation')
    expect(await readdir(workDir)).toEqual([])
  })

  test('rejects an unknown option', async () => {
    const result = await create('app', '--bogus')
    expect(result.exitCode).toBe(1)
    expect(result.stderr.toString()).toContain("Unknown option '--bogus'")
    expect(await readdir(workDir)).toEqual([])
  })

  test('uses the defaults without a terminal', async () => {
    const result = await create('defaults', '--no-install')
    expect(result.exitCode).toBe(0)
    const project = join(workDir, 'defaults')

    expect(await files(project)).toEqual([
      '.gitignore',
      'README.md',
      'package.json',
      'skills/using-this-server/SKILL.md',
      'src/http.ts',
      'src/index.ts',
      'src/prompts/index.ts',
      'src/resources/index.ts',
      'src/server.test.ts',
      'src/server.ts',
      'src/tools/common.ts',
      'src/tools/index.ts',
      'tsconfig.json',
    ])
    expect(await leftoverMarkers(project)).toEqual([])

    const pkg = await file(join(project, 'package.json')).json()
    expect(pkg.name).toBe('defaults')
    for (const field of ['bin', 'version', 'repository', 'homepage', 'files', 'author'])
      expect(pkg).not.toHaveProperty(field)
    expect(Object.keys(pkg.scripts)).not.toContain('prepublishOnly')
    expect(Object.keys(pkg.scripts)).toContain('dev:http')
    expect(Object.keys(pkg.dependencies)).toEqual(['@modelcontextprotocol/server', 'zod'])
    expect(Object.keys(pkg.devDependencies)).not.toContain('eslint')

    expect(await file(join(project, 'src', 'server.ts')).text()).toContain(`name: 'defaults'`)
  })

  test('refuses a non-empty directory', async () => {
    const result = await create('defaults', '--no-install')
    expect(result.exitCode).toBe(1)
    expect(result.stderr.toString()).toContain('already exists and is not empty')
  })

  // The real thing: install from the registry, then typecheck and run the project's own tests
  test(
    'a minimal project installs, typechecks and passes its tests',
    async () => {
      const off = ['--no-resources', '--no-prompts', '--no-skills', '--no-elicitation', '--no-http']
      expect((await create('minimal', ...off)).exitCode).toBe(0)
      const project = join(workDir, 'minimal')

      expect(await files(project)).toEqual([
        '.gitignore',
        'README.md',
        'package.json',
        'src/index.ts',
        'src/server.test.ts',
        'src/server.ts',
        'src/tools/common.ts',
        'src/tools/index.ts',
        'tsconfig.json',
      ])
      expect(await leftoverMarkers(project)).toEqual([])
      const pkg = await file(join(project, 'package.json')).json()
      expect(Object.keys(pkg.scripts)).not.toContain('dev:http')

      await $`bun run check`.cwd(project).quiet()
      await $`bun test`.cwd(project).quiet()
    },
    { timeout: 120_000 },
  )

  test(
    'a project with every feature installs, typechecks and passes its tests',
    async () => {
      expect((await create('full', '--apps')).exitCode).toBe(0)
      const project = join(workDir, 'full')

      expect(await files(project)).toContain('src/apps/clock/app.ts')
      expect(await leftoverMarkers(project)).toEqual([])
      const pkg = await file(join(project, 'package.json')).json()
      expect(Object.keys(pkg.dependencies)).toEqual([
        '@modelcontextprotocol/ext-apps',
        '@modelcontextprotocol/server',
        'zod',
      ])

      await $`bun run check`.cwd(project).quiet()
      await $`bun test`.cwd(project).quiet()
    },
    { timeout: 120_000 },
  )
})
