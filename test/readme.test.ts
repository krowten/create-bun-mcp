import type { Client as McpClient } from '@modelcontextprotocol/client'

import { $, file, write } from 'bun'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { cp, mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The README samples that are whole files start with a `// <path>` comment, optionally followed by a note in parentheses. They are dropped into a copy of the
// template, which must still typecheck and serve what the README promises.
const root = join(import.meta.dir, '..')
const readme = await file(join(root, 'README.md')).text()
const samples = [...readme.matchAll(/```typescript\n\/\/ (src\/[\w/.-]+\.ts)(?: \(.*\))?\n([\s\S]*?)```/g)].map(
  ([, path, code]) => ({
    path: path!,
    code: code!,
  }),
)
const skillSample = readme.match(/```markdown\n(---\nname: (\S+)\n[\s\S]*?)```/)

let project: string
let client: McpClient

beforeAll(async () => {
  project = await mkdtemp(join(tmpdir(), 'create-bun-mcp-readme-'))
  for (const entry of ['src', 'skills', 'package.json'])
    await cp(join(root, entry), join(project, entry), { recursive: true })
  await symlink(join(root, 'node_modules'), join(project, 'node_modules'))
  const tsconfig = await file(join(root, 'tsconfig.json')).json()
  await write(join(project, 'tsconfig.json'), JSON.stringify({ ...tsconfig, include: ['src/**/*'] }))

  for (const { path, code } of samples) await write(join(project, path), code)
  await write(join(project, 'skills', skillSample![2]!, 'SKILL.md'), skillSample![1]!)

  client = new Client(
    { name: 'test', version: '1.0.0' },
    { versionNegotiation: { mode: { pin: '2026-07-28' } }, capabilities: { elicitation: { form: {} } } },
  )
  client.setRequestHandler('elicitation/create', async () => ({ action: 'decline' }))
  await client.connect(new StdioClientTransport({ command: 'bun', args: ['src/index.ts'], cwd: project }))
})

afterAll(async () => {
  await client?.close()
  await rm(project, { recursive: true, force: true })
})

describe('README samples', () => {
  test('are found', () => {
    expect(samples.map((sample) => sample.path).sort()).toEqual([
      'src/apps/clock/app.ts',
      'src/apps/clock/index.ts',
      'src/event-bus.ts',
      'src/prompts/index.ts',
      'src/resources/index.ts',
      'src/tools/common.ts',
      'src/tools/index.ts',
      'src/tools/my-tools.ts',
    ])
    expect(skillSample?.[2]).toBe('deploying')
  })

  test('typecheck', async () => {
    const result = await $`bunx tsc --noEmit -p .`.cwd(project).nothrow().quiet()
    expect(result.stdout.toString()).toBe('')
  })

  test('the tools work', async () => {
    const add = await client.callTool({ name: 'add', arguments: { a: 2, b: 3 } })
    expect(add.content).toEqual([{ type: 'text', text: '5' }])

    const greet = await client.callTool({ name: 'greet', arguments: {} })
    expect(greet.content).toEqual([{ type: 'text', text: 'Nobody to greet.' }])
  })

  test('the resources work', async () => {
    const config = await client.readResource({ uri: 'config://app' })
    expect(config.contents).toEqual([{ uri: 'config://app', mimeType: 'application/json', text: '{"debug":false}' }])

    const user = await client.readResource({ uri: 'users://42' })
    expect(user.contents).toEqual([{ uri: 'users://42', mimeType: 'application/json', text: '{"id":"42"}' }])
  })

  test('the prompt works', async () => {
    const { messages } = await client.getPrompt({ name: 'explain', arguments: { topic: 'MCP' } })
    expect(messages).toEqual([{ role: 'user', content: { type: 'text', text: 'Explain MCP in simple terms.' } }])
  })

  test('the MCP App is served', async () => {
    const { tools } = await client.listTools()
    expect(tools.find((tool) => tool.name === 'show-time')?._meta).toMatchObject({
      ui: { resourceUri: 'ui://clock/app.html' },
    })
    const { contents } = await client.readResource({ uri: 'ui://clock/app.html' })
    expect((contents[0] as { text: string }).text).toContain('<script type="module">')
  })

  test('the skill is served', async () => {
    const { resources } = await client.listResources()
    expect(resources.map((resource) => resource.uri)).toContain('skill://deploying/SKILL.md')
  })
})

// Run against the template itself: the samples above replace its prompt and resources
const inspectorCommands = readme.match(/^bunx mcp-inspector --cli .* bun run src\/index\.ts$/gm) ?? []

describe('README Inspector CLI commands', () => {
  test('are found', () => expect(inspectorCommands.length).toBe(7))

  test.each(inspectorCommands)('%s', async (command) => {
    const result = await $`${{ raw: command }}`.cwd(root).nothrow().quiet()
    expect(result.stdout.toString()).not.toStartWith('{"error"')
    expect(result.exitCode).toBe(0)
  })
})
