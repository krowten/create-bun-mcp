import type { McpServer } from '@modelcontextprotocol/server'

import * as z from 'zod'

export default function (server: McpServer) {
  // A reusable message template the user picks in the client (often as a slash command)
  server.registerPrompt(
    'review-code',
    {
      title: 'Review code',
      description: 'Asks the model to review a piece of code',
      argsSchema: z.object({
        code: z.string(),
      }),
    },
    ({ code }) => ({
      messages: [{ role: 'user', content: { type: 'text', text: `Please review this code:\n\n${code}` } }],
    }),
  )
}
