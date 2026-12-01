import { McpServer } from '@modelcontextprotocol/server'
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node'
import { join } from 'node:path'

import registerPrompts from './prompts'
import registerResources from './resources'
import registerTools from './tools'

// Skills (the MCP skills extension): every folder under skills/ with a SKILL.md. Loaded once and
// shared by every server the factory builds.
const skills = await loadSkills(join(import.meta.dir, '..', 'skills'))

export function createServer() {
  const server = new McpServer(
    {
      name: 'bun-mcp-starter',
      version: '1.0.0',
    },
    {
      // 2026-07-28 clients may cache the tool list for a minute instead of asking on every turn
      cacheHints: { 'tools/list': { ttlMs: 60_000, cacheScope: 'public' } },
    },
  )

  registerTools(server)
  registerResources(server)
  registerPrompts(server)
  skills.attach(server)

  return server
}
