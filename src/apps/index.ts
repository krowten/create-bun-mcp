import type { McpServer } from '@modelcontextprotocol/server'

import clock from './clock'

export default function (server: McpServer) {
  clock(server)
}
