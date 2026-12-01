import { McpServer } from '@modelcontextprotocol/server'
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node' // @feature skills
import { join } from 'node:path' // @feature skills

import registerApps from './apps' // @feature apps
import registerPrompts from './prompts' // @feature prompts
import registerResources from './resources' // @feature resources
import registerTools from './tools'

// @feature skills
// Skills (the MCP skills extension): every folder under skills/ with a SKILL.md. Loaded once and
// shared by every server the factory builds.
const skills = await loadSkills(join(import.meta.dir, '..', 'skills'))

// @end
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
  registerResources(server) // @feature resources
  registerPrompts(server) // @feature prompts
  registerApps(server) // @feature apps
  skills.attach(server) // @feature skills

  return server
}
