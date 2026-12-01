# Changelog

## 1.3.0

- The generator asks what to include when run in a terminal: resources, prompt, skill, the `greet` tool that asks the
  user for input, an MCP App and the HTTP transport. Every answer has an option (`--apps`, `--no-skills`, `--yes`,
  `--install` / `--no-install`, ...), and without a terminal the defaults apply, so scripts and AI agents never hit a
  question. `--help` lists the options; unknown options are rejected.
- New optional MCP App example (`--apps`): the `show-time` tool with an interactive UI, bundled with `Bun.build`, served
  through `@modelcontextprotocol/ext-apps`.
- Generated projects contain only the picked examples: their files, tests, dependencies, scripts and README sections.
- README: creating a project with options, MCP Apps, running several HTTP instances (a shared event bus for change
  notifications, with a Redis example), and the Inspector's connect switch.
- README: the Inspector's CLI mode for scripts and AI agents: calling tools, reading resources and prompts, and checking
  tool schemas, skills and MCP Apps from the terminal. The commands run in tests.
- README: register the server with `claude mcp add` (stdio and HTTP); drop the wrong `.claude/settings.json` hint and the
  ESLint/Prettier claim, which only applies to the generator, not to generated projects.
- README: what happens when a handler keeps asking for input, per client era; the protocol version and the oldest
  version still served.
- Template tests check cache hints for both protocol eras and that skills appear among the resources.
- The README samples are compiled and called in tests.

## 1.2.0

- The template now shows every server feature: a resource (`about://server`), a resource template
  (`greeting://{name}`), a prompt (`review-code`) and a skill (`skills/using-this-server`) next to the `ping` tool.
- New `greet` tool asks the user for a missing name through a multi round-trip request (`input_required`) on the
  `2026-07-28` revision and through `elicitation/create` for 2025-era stdio clients.
- Skills are served through the MCP skills extension (`io.modelcontextprotocol/skills`) from the `skills/` folder.
- Cache hints (`ttlMs`, `cacheScope`) on `tools/list` and on the `about://server` resource.
- Tests cover every feature over stdio and HTTP for both protocol eras.
- README documents resources, prompts, skills, input requests, cache hints and the MCP Apps and Tasks extensions.
- Dev dependencies updated.

## 1.1.1

- README: create a project with `bun create bun-mcp`.

## 1.1.0

- The template speaks MCP protocol revision `2026-07-28` on stdio and HTTP and still serves 2025-era clients.
- The HTTP server is stateless (`createMcpHandler`) and rejects foreign browser origins.
- The template ships `bun test` tests that drive the server through a real MCP client over both transports, plus a
  `check` script for type checking.
- `inspect` scripts use MCP Inspector v2.
- New `--no-install` flag skips installing dependencies.
- A local run of the generator now copies exactly the files npm publishes, and generated projects no longer inherit
  the generator's `homepage` field.
- Dependencies updated to their latest versions (`@modelcontextprotocol/server` 2.4); the unused
  `@cfworker/json-schema` dependency is gone.

## 1.0.2

- Repository metadata.

## 1.0.1

- Initial release.
