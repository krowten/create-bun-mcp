# Bun MCP Starter

A modern, fast [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server built with [Bun](https://bun.sh/). This project is a clean starter for building your own MCP servers with TypeScript and Bun.

## Features

- **Built with Bun**: High performance, fast startup, and native TypeScript support
- **Official MCP SDK**: Uses `@modelcontextprotocol/server`
- **Latest protocol**: Speaks MCP revision `2026-07-28` and still serves 2025-era clients
- **TypeScript First**: Simple setup for modern Bun development
- **Every server feature in one place**: sample tool, resource, resource template, prompt and skill, plus a tool that asks the user for input mid-call
- **Transport Support**: Supports both **stdio** and stateless **Streamable HTTP** transports
- **Tested**: Ships with `bun test` tests that drive the server through a real MCP client
- **Clean Structure**: Tools, resources, prompts and skills each in their own place, separate from the transport entry points

## Why Bun?

Bun provides native high-performance APIs that make MCP servers simpler and faster:

- **Native SQLite**
- **Native S3**
- **Native Redis**
- **Fast startup and execution**
- **Direct TypeScript execution**

## Structure

```
skills/
  using-this-server/
    SKILL.md     # sample skill
src/
  index.ts       # stdio transport entrypoint
  http.ts        # HTTP transport entrypoint
  server.ts      # builds the server: tools, resources, prompts, skills
  server.test.ts # tests over stdio and HTTP, for both protocol eras
  tools/
    index.ts     # registers all tools
    common.ts    # sample tools: ping, greet
  resources/
    index.ts     # sample resource and resource template
  prompts/
    index.ts     # sample prompt
```

## What's in the template

| Feature                 | Name                           | Where                                     |
| ----------------------- | ------------------------------ | ----------------------------------------- |
| Tool                    | `ping`                         | `src/tools/common.ts`                     |
| Tool that asks the user | `greet`                        | `src/tools/common.ts`                     |
| Resource                | `about://server`               | `src/resources/index.ts`                  |
| Resource template       | `greeting://{name}`            | `src/resources/index.ts`                  |
| Prompt                  | `review-code`                  | `src/prompts/index.ts`                    |
| Skill                   | `using-this-server`            | `skills/`                                 |
| Cache hints             | `tools/list`, `about://server` | `src/server.ts`, `src/resources/index.ts` |

Delete whatever you don't need: each feature lives in its own file and is registered in `src/server.ts`.

- **`ping`** takes `{ word: string }` and returns `pong <word>`.
- **`greet`** takes `{ name?: string }` and returns `Hello, <name>!`. Without a name it asks the user for one (see [Asking the user for input](#asking-the-user-for-input)).
- **`about://server`** returns a short markdown description of the server.
- **`greeting://{name}`** returns `Hello, <name>!` as plain text for any name in the URI.
- **`review-code`** takes `{ code: string }` and returns one user message asking the model to review it.
- **`using-this-server`** is a skill that tells the agent how to use the tools (see [Skills](#skills)).

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) installed

### Usage (Quick Start)

You can create a new MCP server project instantly with `bun create`:

```bash
bun create bun-mcp my-mcp
```

This will create a new directory, copy the boilerplate, and install all dependencies automatically. Pass `--no-install` to skip the install step.

### Integration with Claude Code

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

For the HTTP transport, start the server with `bun run start:http` and register its URL instead:

```bash
claude mcp add --scope project --transport http my-mcp http://localhost:3000/mcp
```

### Manual Installation (For Development)

If you want to modify this boilerplate itself:

1. Clone or download this repository
2. Install dependencies:

```bash
bun install
```

## Development

### Stdio mode

```bash
bun run dev
```

### HTTP mode

```bash
bun run dev:http
```

Default HTTP endpoint:

```
http://localhost:3000/mcp
```

The HTTP server is stateless: every request is served by a fresh server instance, as the `2026-07-28` revision expects. Requests with a browser `Origin` other than localhost are rejected to prevent DNS rebinding; add your origins in `src/http.ts` before exposing the server to browsers.

### Tests and type checking

```bash
bun test
bun run check
```

## MCP Inspector

### Inspect stdio

```bash
bun run inspect
```

### Inspect HTTP

1. Start server:

```bash
bun run dev:http
```

2. Start inspector:

```bash
bun run inspect:http
```

Both scripts open the Inspector web UI already connected to your server over the `2026-07-28` protocol revision.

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
- **2025-era clients over HTTP**: not possible, because the stateless HTTP server builds a fresh server per request and cannot send the client a request. The tool call returns an error result (`isError: true`) that says so.
- **The user declines or cancels**: `greet` stops and answers `Nobody to greet.` instead of asking again.
- **Rounds are limited**: if the handler keeps asking, a `2026-07-28` client gives up after 10 rounds and `callTool` throws an `SdkError` with code `INPUT_REQUIRED_ROUNDS_EXCEEDED` (`inputRequired.maxRounds` in the client options). Over stdio with a 2025-era client the server gives up after 8 rounds and the tool returns an `isError` result (`inputRequired.maxRounds` in the server options).

`acceptedContent` validates the answer against the schema, but it still comes from the client: treat it as untrusted input. To carry state between rounds, return `requestState` next to `inputRequests`; it also comes back through the client, so sign it if it affects access or business logic (`requestState.verify` in the server options).

## Adding Resources and Prompts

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

## Cache Hints

On the `2026-07-28` revision, list and read results can tell the client how long it may reuse them (`ttlMs`) and whether shared caches may store them (`cacheScope: 'public'`) or only the requesting client (`'private'`). Without a hint the SDK sends `ttlMs: 0`, `private`. The template sets hints in two places:

```typescript
// src/server.ts: per method, for tools/list, prompts/list, resources/list, resources/templates/list, resources/read
new McpServer(info, { cacheHints: { 'tools/list': { ttlMs: 60_000, cacheScope: 'public' } } })

// src/resources/index.ts: per resource
server.registerResource('about', 'about://server', { cacheHint: { ttlMs: 60_000, cacheScope: 'public' } }, read)
```

Only set `public` for data that is the same for every user. 2025-era clients ignore the hints.

## More Extensions

These are separate packages, not included in the template:

- [MCP Apps](https://github.com/modelcontextprotocol/ext-apps) (`@modelcontextprotocol/ext-apps`): tools that show an interactive UI in the client.
- [MCP Tasks](https://github.com/modelcontextprotocol/ext-tasks) (`@modelcontextprotocol/ext-tasks`): long-running work the client can poll and cancel.

## Environment Variables

| Variable | Default | Description                              |
| -------- | ------- | ---------------------------------------- |
| `PORT`   | `3000`  | HTTP server port (used by `src/http.ts`) |

Bun reads environment variables from `.env`, but:

- .env is resolved relative to the current working directory
- this may differ depending on how MCP is launched
- safest approach is to use real environment variables

## Debugging

When using **stdio** transport:

- ❌ Do NOT use `console.log`
- ✅ Use `console.error`

MCP uses **stdout** for protocol messages, so writing logs to stdout can break communication.

## Notes

- `index.ts` is for stdio
- `http.ts` is for HTTP
- Designed for Bun runtime
- Node.js may require changes

## License

MIT © Vladimir Kraikovskii
