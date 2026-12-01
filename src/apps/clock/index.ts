import type { McpServer } from '@modelcontextprotocol/server'

import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from '@modelcontextprotocol/ext-apps/server'
import { build } from 'bun'
import { join } from 'node:path'
import * as z from 'zod'

const resourceUri = 'ui://clock/app.html'

// Hosts render the page in a sandboxed iframe that cannot fetch files from the server, so the browser code
// is bundled into one inline script. Built on the first read and reused after that.
let page: Promise<string> | undefined

async function buildPage() {
  const result = await build({ entrypoints: [join(import.meta.dir, 'app.ts')], target: 'browser', minify: true })
  if (!result.success) throw new AggregateError(result.logs, 'Could not bundle src/apps/clock/app.ts')
  // A literal "</script" inside the bundle would end the inline script early
  const script = (await result.outputs[0]!.text()).replaceAll('</script', '<\\/script')
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Clock</title></head>
  <body>
    <p>Server time: <strong id="time">waiting for the tool result…</strong></p>
    <button id="refresh" type="button">Refresh</button>
    <script type="module">${script}</script>
  </body>
</html>`
}

export default function (server: McpServer) {
  // A tool with a UI: hosts that support MCP Apps show the page from `resourceUri` next to the result.
  // Other clients just get the text result.
  registerAppTool(
    server,
    'show-time',
    {
      title: 'Show time',
      description: 'Shows the current server time in an interactive clock',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri } },
    },
    async () => ({ content: [{ type: 'text', text: new Date().toISOString() }] }),
  )

  registerAppResource(server, 'Clock', resourceUri, { description: 'The clock UI' }, async () => ({
    contents: [{ uri: resourceUri, mimeType: RESOURCE_MIME_TYPE, text: await (page ??= buildPage()) }],
  }))
}
