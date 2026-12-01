import type { McpServer } from '@modelcontextprotocol/server'

import { acceptedContent, inputRequired, inputResponse } from '@modelcontextprotocol/server' // @feature elicitation
import * as z from 'zod'

// @feature elicitation
const nameSchema = z.object({ name: z.string().min(1) })

// @end
export default function (server: McpServer) {
  server.registerTool(
    'ping',
    {
      title: 'Ping',
      description: 'Accepts a word and returns pong with it',
      inputSchema: z.object({
        word: z.string(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ word }) => ({
      content: [{ type: 'text', text: `pong ${word}` }],
    }),
  )
  // @feature elicitation

  // Asks the user for input mid-call. On the 2026-07-28 revision this is a multi round-trip request:
  // the tool returns `input_required`, the client asks the user and calls again with the answer.
  // For 2025-era clients the SDK turns it into a classic `elicitation/create` request.
  server.registerTool(
    'greet',
    {
      title: 'Greet',
      description: 'Greets a person by name, asking the user for the name when it is not given',
      inputSchema: z.object({
        name: z.string().optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ name }, ctx) => {
      if (name) return { content: [{ type: 'text', text: `Hello, ${name}!` }] }

      // On the retry the user's answer arrives under the key we asked with
      const response = inputResponse(ctx.mcpReq.inputResponses, 'name')
      if (response.kind === 'elicit' && response.action !== 'accept') {
        return { content: [{ type: 'text', text: 'Nobody to greet.' }] }
      }
      const answer = acceptedContent(ctx.mcpReq.inputResponses, 'name', nameSchema)
      if (answer) return { content: [{ type: 'text', text: `Hello, ${answer.name}!` }] }

      return inputRequired({
        inputRequests: {
          name: inputRequired.elicit({ message: 'Who should I greet?', requestedSchema: nameSchema }),
        },
      })
    },
  )
  // @end
}
