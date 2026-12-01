import type { McpServer } from '@modelcontextprotocol/server'

import { ResourceTemplate } from '@modelcontextprotocol/server'

export default function (server: McpServer) {
  // A fixed resource. `cacheHint` lets 2026-07-28 clients reuse the result instead of reading it again.
  server.registerResource(
    'about',
    'about://server',
    {
      title: 'About this server',
      description: 'What this server is and what it offers',
      mimeType: 'text/markdown',
      cacheHint: { ttlMs: 60_000, cacheScope: 'public' },
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'text/markdown', text: '# About\n\nAn MCP server built with Bun.' }],
    }),
  )

  // A templated resource: one handler serves every URI that matches the pattern
  server.registerResource(
    'greeting',
    new ResourceTemplate('greeting://{name}', { list: undefined }),
    { title: 'Greeting', description: 'A greeting for the given name', mimeType: 'text/plain' },
    async (uri, { name }) => ({
      contents: [{ uri: uri.href, mimeType: 'text/plain', text: `Hello, ${name}!` }],
    }),
  )
}
