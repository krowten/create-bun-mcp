import type { Transport } from '@modelcontextprotocol/client'

import { serve } from 'bun' // @feature http
import { afterAll, describe, expect, test } from 'bun:test'
import { Client } from '@modelcontextprotocol/client'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/client' // @feature http
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills' // @feature skills
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

import app from './http' // @feature http

// @feature http
const http = serve({ port: 0, fetch: app.fetch })
afterAll(() => http.stop(true))

// @end
const transports: Record<string, () => Transport> = {
  stdio: () => new StdioClientTransport({ command: 'bun', args: ['src/index.ts'], cwd: `${import.meta.dir}/..` }),
  http: () => new StreamableHTTPClientTransport(new URL('/mcp', http.url)), // @feature http
}

const eras = { modern: { pin: '2026-07-28' }, legacy: 'legacy' } as const

// @feature elicitation
// What the simulated user answers when the `greet` tool asks for a name
let userReply: { action: 'accept'; content: { name: string } } | { action: 'decline' }

// @end
async function connect(transport: string, era: keyof typeof eras) {
  const client = new Client(
    { name: 'test', version: '1.0.0' },
    {
      versionNegotiation: { mode: eras[era] },
      capabilities: { elicitation: { form: {} } }, // @feature elicitation
    },
  )
  client.setRequestHandler('elicitation/create', async () => userReply) // @feature elicitation
  await client.connect(transports[transport]!())
  return client
}

describe.each(Object.keys(transports))('%s', (transport) => {
  describe.each(Object.keys(eras) as (keyof typeof eras)[])('%s client', (era) => {
    let client: Client
    afterAll(() => client?.close())

    test('connects in its protocol era', async () => {
      client = await connect(transport, era)
      expect(client.getProtocolEra()).toBe(era)
    })

    test('lists and calls tools', async () => {
      const { tools } = await client.listTools()
      expect(tools.map((tool) => tool.name)).toContain('ping')

      const result = await client.callTool({ name: 'ping', arguments: { word: 'hello' } })
      expect(result.content).toEqual([{ type: 'text', text: 'pong hello' }])
    })

    test('sends cache hints to 2026-07-28 clients only', async () => {
      const list = await client.listTools()
      if (era === 'modern') expect(list).toMatchObject({ ttlMs: 60_000, cacheScope: 'public' })
      else expect(list).not.toHaveProperty('ttlMs')
    })

    // @feature elicitation
    test('asks the user for missing input', async () => {
      const given = await client.callTool({ name: 'greet', arguments: { name: 'Bob' } })
      expect(given.content).toEqual([{ type: 'text', text: 'Hello, Bob!' }])

      userReply = { action: 'accept', content: { name: 'Ada' } }
      const accepted = await client.callTool({ name: 'greet', arguments: {} })
      userReply = { action: 'decline' }
      const declined = await client.callTool({ name: 'greet', arguments: {} })

      // @feature http
      if (transport === 'http' && era === 'legacy') {
        // Stateless HTTP builds a fresh server per request, so it cannot ask a 2025-era client anything
        expect(accepted.isError).toBe(true)
        expect(declined.isError).toBe(true)
        return
      }
      // @end
      expect(accepted.content).toEqual([{ type: 'text', text: 'Hello, Ada!' }])
      expect(declined.content).toEqual([{ type: 'text', text: 'Nobody to greet.' }])
    })

    // @end
    // @feature resources
    test('reads resources', async () => {
      const { resources } = await client.listResources()
      expect(resources.map((resource) => resource.uri)).toContain('about://server')

      const about = await client.readResource({ uri: 'about://server' })
      expect(about.contents[0]).toMatchObject({ uri: 'about://server', mimeType: 'text/markdown' })
      if (era === 'modern') expect(about).toMatchObject({ ttlMs: 60_000, cacheScope: 'public' })

      const greeting = await client.readResource({ uri: 'greeting://Ada' })
      expect(greeting.contents).toEqual([{ uri: 'greeting://Ada', mimeType: 'text/plain', text: 'Hello, Ada!' }])
    })

    // @end
    // @feature prompts
    test('gets a prompt', async () => {
      const { messages } = await client.getPrompt({ name: 'review-code', arguments: { code: 'let x = 1' } })
      expect(messages).toEqual([
        { role: 'user', content: { type: 'text', text: 'Please review this code:\n\nlet x = 1' } },
      ])
    })

    // @end
    // @feature skills
    test('serves skills', async () => {
      const skills = new SkillsClient(client)
      expect(skills.supported).toBe(true)

      const { skills: entries } = await skills.list()
      expect(entries.map((skill) => skill.frontmatter.name)).toEqual(['using-this-server'])

      const manifest = await skills.read(entries[0]!)
      expect(manifest.verified).toBe(true)
      expect(manifest.body).toContain('# Using this server')

      // Clients without the skills extension still find SKILL.md among the resources
      const { resources } = await client.listResources()
      expect(resources.map((resource) => resource.uri)).toContain('skill://using-this-server/SKILL.md')
    })

    // @end
    // @feature apps
    test('serves an MCP App', async () => {
      const { tools } = await client.listTools()
      expect(tools.find((tool) => tool.name === 'show-time')?._meta).toMatchObject({
        ui: { resourceUri: 'ui://clock/app.html' },
      })

      const result = await client.callTool({ name: 'show-time', arguments: {} })
      expect(result.content).toEqual([{ type: 'text', text: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) }])

      const { contents } = await client.readResource({ uri: 'ui://clock/app.html' })
      expect(contents[0]).toMatchObject({ mimeType: 'text/html;profile=mcp-app' })
      const html = (contents[0] as { text: string }).text
      expect(html).toContain('<script type="module">')
      // Bundled: no bare imports left for the sandboxed iframe to resolve
      expect(html).not.toContain('@modelcontextprotocol/ext-apps')
    })
    // @end
  })
})
// @feature http

describe('http endpoint', () => {
  test('answers 404 outside /mcp', async () => {
    const response = await fetch(new URL('/other', http.url))
    expect(response.status).toBe(404)
  })

  test('rejects a foreign Origin', async () => {
    const response = await fetch(new URL('/mcp', http.url), {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(response.status).toBe(403)
  })
})
// @end
