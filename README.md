# Bun MCP Starter

A modern, fast [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server built with [Bun](https://bun.sh/). This project is a clean starter for building your own MCP servers with TypeScript and Bun.

## Features

- **Built with Bun**: High performance, fast startup, and native TypeScript support
- **Official MCP SDK**: Uses `@modelcontextprotocol/server`
- **Latest protocol**: Speaks MCP protocol version `2026-07-28` (the current spec revision) and still serves clients on every earlier version, back to `2024-11-05`
- **TypeScript First**: Simple setup for modern Bun development
- **Pick what you need**: optional examples of resources, prompts, skills, a tool that asks the user for input, and an MCP App with an interactive UI
- **Transport Support**: **stdio**, plus stateless **Streamable HTTP** if you want it
- **Tested**: Ships with `bun test` tests that drive the server through a real MCP client
- **Clean Structure**: Tools, resources, prompts, skills and apps each in their own place, separate from the transport entry points

## Why Bun?

Bun provides native high-performance APIs that make MCP servers simpler and faster:

- **Native SQLite**
- **Native S3**
- **Native Redis**
- **Fast startup and execution**
- **Direct TypeScript execution**

<!-- @feature generator -->

## Creating a Project

You need [Bun](https://bun.sh/) installed. Then:

```bash
bun create bun-mcp my-mcp
```

In a terminal it asks where to create the project, which examples to include and whether to install dependencies. Every question has a matching option, so the same project can be created in one command, for example by a script or an AI agent:

```bash
bun create bun-mcp my-mcp --apps --no-prompts --yes
```

| Option                               | Adds                                                                               | Default |
| ------------------------------------ | ---------------------------------------------------------------------------------- | ------- |
| `--resources` / `--no-resources`     | Resource `about://server` and resource template `greeting://{name}`                | yes     |
| `--prompts` / `--no-prompts`         | Prompt `review-code`                                                               | yes     |
| `--skills` / `--no-skills`           | Skill `using-this-server`, served through the MCP skills extension                 | yes     |
| `--elicitation` / `--no-elicitation` | Tool `greet`, which asks the user for a missing name                               | yes     |
| `--apps` / `--no-apps`               | MCP App `show-time` with an interactive UI (adds `@modelcontextprotocol/ext-apps`) | no      |
| `--http` / `--no-http`               | HTTP transport (`src/http.ts`) next to stdio                                       | yes     |
| `--install` / `--no-install`         | Runs `bun install` in the new project                                              | yes     |
| `--yes`                              | Uses the defaults for everything not given, without asking                         |         |
| `--help`                             | Prints the options                                                                 |         |

- The `ping` tool and the stdio transport are always included.
- Giving any example option (`--apps`, `--no-skills`, ...) skips the examples question; the examples you did not mention keep their defaults.
- Without a terminal (CI, piped input, most AI agents) nothing is asked and the defaults apply, as with `--yes`.
- The directory defaults to `my-mcp-server` and must be empty or not exist yet.
- `bun create` rejects short flags it doesn't know, so write `--yes`, not `-y`. `bunx create-bun-mcp my-mcp ...` works the same way and accepts both.
- Ctrl+C at any question exits without creating anything.

<!-- @end -->

## Structure

- `src/index.ts`: stdio entry point
- `src/http.ts`: HTTP entry point <!-- @feature http -->
- `src/server.ts`: builds the server from everything below
- `src/server.test.ts`: tests that talk to the server through a real MCP client
- `src/tools/`: tools (`common.ts` holds the examples, `index.ts` registers them)
- `src/resources/`: resources <!-- @feature resources -->
- `src/prompts/`: prompts <!-- @feature prompts -->
- `skills/`: skills, one folder each <!-- @feature skills -->
- `src/apps/`: MCP Apps, one folder each <!-- @feature apps -->

## What's Included

Each example lives in its own file and is registered in `src/server.ts`; delete what you don't need.

- **`ping`** tool: takes `{ word: string }` and returns `pong <word>`.
- **`greet`** tool: takes `{ name?: string }` and returns `Hello, <name>!`. Without a name it asks the user for one (see [Asking the user for input](#asking-the-user-for-input)). <!-- @feature elicitation -->
- **`about://server`** resource: a short markdown description of the server. <!-- @feature resources -->
- **`greeting://{name}`** resource template: `Hello, <name>!` as plain text for any name in the URI. <!-- @feature resources -->
- **`review-code`** prompt: takes `{ code: string }` and returns one user message asking the model to review it. <!-- @feature prompts -->
- **`using-this-server`** skill: tells the agent how to use the tools (see [Skills](#skills)). <!-- @feature skills -->
- **`show-time`** MCP App: a tool that returns the server time and a UI that shows it with a refresh button (see [MCP Apps](#mcp-apps)). <!-- @feature apps -->
- **Cache hints** on `tools/list` (see [Cache hints](#cache-hints)).

## Using it in Claude Code

To use your new server in [Claude Code](https://github.com/anthropics/claude-code), register it from the project where you want to use it:

```bash
claude mcp add --scope project my-mcp -- bun run ./my-mcp/src/index.ts
```

This writes the server to `.mcp.json` in the project root, which you can also edit by hand and commit for your team:

```json
{
  "mcpServers": {
    "my-mcp": {
      "command": "bun",
      "args": ["run", "./my-mcp/src/index.ts"]
    }
  }
}
```

The first time Claude Code opens a project with a new `.mcp.json` server, it asks you to approve it. Relative paths are resolved from the directory Claude Code was started in, so start it from the project root (or use an absolute path). Without `--scope project` the server is saved only for you, in `~/.claude.json`.

<!-- @feature http -->

For the HTTP transport, start the server with `bun run start:http` and register its URL instead:

```bash
claude mcp add --scope project --transport http my-mcp http://localhost:3000/mcp
```

<!-- @end -->

## Development

```bash
bun run dev       # stdio, restarts on changes
bun run start     # stdio
```

<!-- @feature http -->

```bash
bun run dev:http  # HTTP on http://localhost:3000/mcp, restarts on changes
bun run start:http
```

The HTTP server is stateless: every request is served by a fresh server instance, as the `2026-07-28` revision expects. Requests with a browser `Origin` other than localhost are rejected to prevent DNS rebinding; add your origins in `src/http.ts` before exposing the server to browsers. See [Running several instances](#running-several-instances) for deployment.

<!-- @end -->

Tests and type checking:

```bash
bun test
bun run check
```

## MCP Inspector

```bash
bun run inspect
```

opens the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) web UI with your server added over the `2026-07-28` protocol revision. Turn on the switch next to the server to connect, then use the tabs at the top: Tools, Resources, Prompts, Skills and Apps.

<!-- @feature http -->

To inspect the HTTP transport, start the server first:

```bash
bun run dev:http
bun run inspect:http   # in a second terminal
```

<!-- @end -->

### From the terminal

The Inspector also has a CLI mode that prints JSON and needs no browser, which suits scripts and AI agents. It starts the server, makes one request and exits:

```bash
bunx mcp-inspector --cli --method tools/list bun run src/index.ts
bunx mcp-inspector --cli --method tools/call --tool-name ping --tool-arg word=hi bun run src/index.ts
```

<!-- @feature resources -->

```bash
bunx mcp-inspector --cli --method resources/read --uri about://server bun run src/index.ts
```

<!-- @end -->
<!-- @feature prompts -->

```bash
bunx mcp-inspector --cli --method prompts/get --prompt-name review-code --prompt-args code='let x = 1' bun run src/index.ts
```

<!-- @end -->

Unlike the `inspect` script, which hands the server command over after `--`, the CLI must get its options before any `--`: everything after it goes to the server, and the Inspector answers `Method is required`. `--tool-arg` and `--prompt-args` take several `key=value` pairs. `bunx mcp-inspector --cli --help` lists every method and option.

<!-- @feature http -->

To reach the HTTP server started with `bun run dev:http`, pass its URL instead of the command: `bunx mcp-inspector --cli --method tools/list http://localhost:3000/mcp`.

<!-- @end -->

It can also check the server:

```bash
bunx mcp-inspector --cli --method tools/list --strict bun run src/index.ts
```

reports tool schemas that some clients cannot use and exits with code 6 if any is an error.

<!-- @feature skills -->

```bash
bunx mcp-inspector --cli --method skills/list --verify bun run src/index.ts
```

checks every skill against the skills extension spec and its digest, and exits with a non-zero code if one fails.

<!-- @end -->
<!-- @feature apps -->

```bash
bunx mcp-inspector --cli --method tools/list --app-info --advertise-apps bun run src/index.ts
```

prints one JSON line per tool, saying whether it has an MCP App and which `ui://` resource it renders.

<!-- @end -->

## Adding Tools

Create a new file in `src/tools/` and register your tools:

```typescript
// src/tools/my-tools.ts
import type { McpServer } from '@modelcontextprotocol/server'

import * as z from 'zod'

export default function (server: McpServer) {
  server.registerTool(
    'add',
    {
      title: 'Add',
      description: 'Adds two numbers',
      inputSchema: z.object({
        a: z.number(),
        b: z.number(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ a, b }) => {
      return {
        content: [{ type: 'text', text: String(a + b) }],
      }
    },
  )
}
```

Then register it in `src/tools/index.ts`:

```typescript
// src/tools/index.ts
import type { McpServer } from '@modelcontextprotocol/server'

import commonTools from './common'
import myTools from './my-tools'

export default function (server: McpServer) {
  commonTools(server)
  myTools(server)
}
```

<!-- @feature elicitation -->

## Asking the user for input

A tool, prompt or resource handler can stop and ask the user for something it is missing. The `greet` tool does this when called without a name:

```typescript
// src/tools/common.ts (the `ping` tool omitted)
import type { McpServer } from '@modelcontextprotocol/server'

import { acceptedContent, inputRequired, inputResponse } from '@modelcontextprotocol/server'
import * as z from 'zod'

const nameSchema = z.object({ name: z.string().min(1) })

export default function (server: McpServer) {
  server.registerTool(
    'greet',
    {
      title: 'Greet',
      description: 'Greets a person by name, asking the user for the name when it is not given',
      inputSchema: z.object({ name: z.string().optional() }),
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
}
```

- `inputRequired({ inputRequests })` asks the client for input. Each key names one request; `inputRequired.elicit` builds a form from a zod object schema (flat fields of strings, numbers, booleans and enums only; other shapes throw a `TypeError`).
- `inputResponse(responses, key)` tells what came back for a key: `{ kind: 'missing' }` on the first call, or `{ kind: 'elicit', action: 'accept' | 'decline' | 'cancel', content? }`.
- `acceptedContent(responses, key, schema)` returns the accepted answer validated against the schema, or `undefined` when it is missing, declined or invalid.

How it travels depends on the client:

- **`2026-07-28` clients** (stdio and HTTP): the handler returns an `input_required` result, the client shows the form, then calls the tool again with the answer in `ctx.mcpReq.inputResponses`. The server keeps no state between the two calls.
- **2025-era clients over stdio**: the SDK sends a classic `elicitation/create` request and calls the handler again with the answer, so the same code works.
- **2025-era clients over HTTP**: not possible, because the stateless HTTP server builds a fresh server per request and cannot send the client a request. The tool call returns an error result (`isError: true`) that says so. <!-- @feature http -->
- **The user declines or cancels**: `greet` stops and answers `Nobody to greet.` instead of asking again.
- **Rounds are limited**: if the handler keeps asking, a `2026-07-28` client gives up after 10 rounds and `callTool` throws an `SdkError` with code `INPUT_REQUIRED_ROUNDS_EXCEEDED` (`inputRequired.maxRounds` in the client options). Over stdio with a 2025-era client the server gives up after 8 rounds and the tool returns an `isError` result (`inputRequired.maxRounds` in the server options).

`acceptedContent` validates the answer against the schema, but it still comes from the client: treat it as untrusted input. To carry state between rounds, return `requestState` next to `inputRequests`; it also comes back through the client, so sign it if it affects access or business logic (`requestState.verify` in the server options).
<!-- @end -->
<!-- @feature resources -->

## Adding Resources

Resources are data the client reads by URI. Register them in `src/resources/index.ts`:

```typescript
// src/resources/index.ts
import type { McpServer } from '@modelcontextprotocol/server'

import { ResourceTemplate } from '@modelcontextprotocol/server'

export default function (server: McpServer) {
  // A fixed URI
  server.registerResource(
    'config',
    'config://app',
    { title: 'App config', mimeType: 'application/json' },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify({ debug: false }) }],
    }),
  )

  // A URI template: the variables arrive as the second argument
  server.registerResource(
    'user',
    new ResourceTemplate('users://{id}', { list: undefined }),
    { title: 'User', mimeType: 'application/json' },
    async (uri, { id }) => ({
      contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify({ id }) }],
    }),
  )
}
```

<!-- @end -->
<!-- @feature prompts -->

## Adding Prompts

Prompts are message templates the user picks in the client, often as slash commands. Register them in `src/prompts/index.ts`:

```typescript
// src/prompts/index.ts
import type { McpServer } from '@modelcontextprotocol/server'

import * as z from 'zod'

export default function (server: McpServer) {
  server.registerPrompt(
    'explain',
    {
      title: 'Explain',
      description: 'Asks the model to explain a topic',
      argsSchema: z.object({ topic: z.string() }),
    },
    ({ topic }) => ({
      messages: [{ role: 'user', content: { type: 'text', text: `Explain ${topic} in simple terms.` } }],
    }),
  )
}
```

<!-- @end -->
<!-- @feature skills -->

## Skills

The server publishes [Agent Skills](https://agentskills.io/) through the MCP skills extension (`io.modelcontextprotocol/skills`): instructions the agent loads when it needs them, served by the same server that provides the tools. Clients that support the extension list them with `skills/list` and read their files as `skill://` resources.

Every folder under `skills/` that contains a `SKILL.md` is one skill. The frontmatter needs `name` (the folder name) and `description` (when the agent should use it):

```markdown
---
name: deploying
description: How to deploy with this server's tools. Read it before calling deploy.
---

# Deploying

Steps, rules and examples for the agent.
```

A skill folder may also hold other files (`references/GUIDE.md`, scripts, templates); they are served next to `SKILL.md`. Skills are loaded once at startup in `src/server.ts`:

```typescript
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node'

const skills = await loadSkills(join(import.meta.dir, '..', 'skills'))
// in createServer():
skills.attach(server)
```

Things to know:

- A skill with a problem (missing or invalid frontmatter, a symlink inside, more than 512 files or 16 MiB) is skipped with a warning on stderr. Pass `{ strict: true }` to `loadSkills` to fail startup instead.
- Skills are read at startup. To pick up edits without a restart, call `await skills.reload()`.
- Clients that don't support the extension still see each `SKILL.md` as an ordinary resource in `resources/list` and can read it; the tools work as before.
- To read skills from a client, use `SkillsClient` from `@modelcontextprotocol/client/ext/skills` (see `src/server.test.ts`).

<!-- @end -->
<!-- @feature apps -->

## MCP Apps

An [MCP App](https://github.com/modelcontextprotocol/ext-apps) is a tool with an interactive UI. The tool points at a `ui://` resource that returns an HTML page; hosts that support the extension render the page in a sandboxed iframe next to the tool result, and the page can call the server's tools itself. Clients without MCP Apps support just get the tool's text result.

The `show-time` example has two parts. The server side registers the tool and the page:

```typescript
// src/apps/clock/index.ts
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
```

The browser side runs inside the iframe. It is bundled into the page, so it can import npm packages:

```typescript
// src/apps/clock/app.ts
/// <reference lib="dom" />
// Runs in the browser, inside the host's sandboxed iframe. `src/apps/clock/index.ts` bundles it into the page.
import { App } from '@modelcontextprotocol/ext-apps'

const time = document.querySelector<HTMLElement>('#time')
const refresh = document.querySelector<HTMLButtonElement>('#refresh')
if (!time || !refresh) throw new Error('The clock page is missing its #time or #refresh element')

const app = new App({ name: 'Clock', version: '1.0.0' })

const show = (result: { content?: { type: string; text?: string }[] }) => {
  time.textContent = result.content?.find((block) => block.type === 'text')?.text ?? 'No time in the result'
}

// The result of the tool call that opened this UI. Set before connect() so the first result is not missed.
app.ontoolresult = show

// The UI can call the server's tools itself, through the host
refresh.addEventListener('click', async () => show(await app.callServerTool({ name: 'show-time', arguments: {} })))

await app.connect()
```

- `registerAppTool` is `server.registerTool` plus `_meta.ui.resourceUri`, the link to the page. `registerAppResource` serves the page with the MIME type `text/html;profile=mcp-app` (`RESOURCE_MIME_TYPE`).
- The sandboxed iframe cannot load files from your server, so the page must carry its scripts inline. `Bun.build` bundles `app.ts` on the first read of the resource and the result is reused; a bundling error fails that `resources/read` with the build logs.
- `App` from `@modelcontextprotocol/ext-apps` talks to the host: `ontoolresult` receives the result of the call that opened the UI, `callServerTool` calls any tool of this server through the host.
- The page may not reach the network or load external scripts, images or fonts unless the resource declares them in `_meta.ui.csp` (`connectDomains` for fetch and WebSocket, `resourceDomains` for static files) in the `registerAppResource` config.
- `/// <reference lib="dom" />` at the top of `app.ts` gives that file the browser types; the rest of the project keeps the Bun types.

To try it, run `bun run inspect`, connect, open the **Apps** tab and pick **Show time**: the page shows the time from the tool result, and **Refresh** calls the tool again from inside the UI. `src/server.test.ts` checks the tool's UI link and that the page is served bundled.

To add another app, copy `src/apps/clock/` to a new folder, give it its own `ui://` URI and tool name, and register it in `src/apps/index.ts`.

<!-- @end -->

## Cache Hints

On the `2026-07-28` revision, list and read results can tell the client how long it may reuse them (`ttlMs`) and whether shared caches may store them (`cacheScope: 'public'`) or only the requesting client (`'private'`). Without a hint the SDK sends `ttlMs: 0`, `private`. Per method, for `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list` and `resources/read`, in `src/server.ts`:

```typescript
new McpServer(info, { cacheHints: { 'tools/list': { ttlMs: 60_000, cacheScope: 'public' } } })
```

<!-- @feature resources -->

Or per resource, as `about://server` does in `src/resources/index.ts`:

```typescript
server.registerResource('about', 'about://server', { cacheHint: { ttlMs: 60_000, cacheScope: 'public' } }, read)
```

<!-- @end -->

Only set `public` for data that is the same for every user. 2025-era clients ignore the hints.

<!-- @feature http -->

## Running Several Instances

The protocol keeps no session, so the HTTP server needs no session store, sticky sessions or shared memory: run as many instances as you like behind a load balancer, and any instance can answer any request. Requests that ask the user for input carry their state through the client as well.

Two things still need shared infrastructure:

- **Your own data**: whatever your tools read and write belongs in a database, not in memory.
- **Change notifications**: a `2026-07-28` client subscribes to list changes (`subscriptions/listen`) on whichever instance it reached, and `handler.notify.toolsChanged()` (also `promptsChanged()`, `resourcesChanged()`, `resourceUpdated(uri)`) only reaches subscribers of the same process by default. With several instances, give every handler a bus over your pub/sub, for example Redis through Bun's built-in client:

```typescript
// src/event-bus.ts
import type { ServerEvent, ServerEventBus } from '@modelcontextprotocol/server'

import { RedisClient } from 'bun'

// Shares change notifications between server instances through Redis pub/sub
export async function redisEventBus(url: string, channel = 'mcp:events'): Promise<ServerEventBus> {
  const publisher = new RedisClient(url)
  // A connection in subscriber mode cannot publish, so it gets its own
  const subscriber = new RedisClient(url)
  const listeners = new Set<(event: ServerEvent) => void>()

  await subscriber.subscribe(channel, (message) => {
    const event = JSON.parse(message) as ServerEvent
    for (const listener of listeners) listener(event)
  })

  return {
    publish: (event) => void publisher.publish(channel, JSON.stringify(event)),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
```

```typescript
// in src/http.ts
import { redisEventBus } from './event-bus'

const { PORT = '3000', REDIS_URL = 'redis://localhost:6379' } = process.env

const handler = createMcpHandler(createServer, { bus: await redisEventBus(REDIS_URL) })
```

A notification published on one instance then reaches clients subscribed on any of them. The template sends no notifications, so it doesn't need this until you do.

## Environment Variables

| Variable | Default | Description                              |
| -------- | ------- | ---------------------------------------- |
| `PORT`   | `3000`  | HTTP server port (used by `src/http.ts`) |

Bun reads environment variables from `.env`, but:

- .env is resolved relative to the current working directory
- this may differ depending on how MCP is launched
- safest approach is to use real environment variables

<!-- @end -->

## More Extensions

- [MCP Apps](https://github.com/modelcontextprotocol/ext-apps) (`@modelcontextprotocol/ext-apps`): tools that show an interactive UI in the client. `bun create bun-mcp --apps` includes an example.
- [MCP Tasks](https://github.com/modelcontextprotocol/ext-tasks) (`@modelcontextprotocol/ext-tasks`): long-running work the client can poll and cancel. Not included in the template.

## Debugging

When using **stdio** transport:

- ❌ Do NOT use `console.log`
- ✅ Use `console.error`

MCP uses **stdout** for protocol messages, so writing logs to stdout can break communication.

## Notes

- Designed for the Bun runtime; Node.js may require changes

<!-- @feature generator -->

## Developing the Generator

To work on this starter itself, clone the repository and run `bun install`. The repository is the template with every example enabled.

- Parts that belong to one example are wrapped in `// @feature <name>` ... `// @end` comments (`<!-- -->` in Markdown), or end with `// @feature <name>` when only one line belongs to it. `bin/features.ts` lists the examples, their files, dependencies and scripts; the generator drops what was not picked and strips the markers.
- `bun test` runs the template's tests, checks the markup for every combination of examples, generates projects and runs their own tests, and compiles the README samples that start with a `// src/...` comment.
- Releases go out from CI when a `v*` tag is pushed.

<!-- @end -->

## License

MIT © Vladimir Kraikovskii
