type FeatureInfo = {
  label: string
  hint: string
  default: boolean
  /** Files and folders that only this feature uses */
  paths: string[]
  dependencies?: string[]
  scripts?: string[]
}

// Keeps the keys as a union while typing every value as FeatureInfo
const defineFeatures = <Name extends string>(list: Record<Name, FeatureInfo>) => list

// The optional parts of the template. Each one maps to a `--<name>` / `--no-<name>` flag and to the
// `@feature <name>` markers in the template's files.
export const features = defineFeatures({
  resources: {
    label: 'Resources',
    hint: 'about://server and the greeting://{name} template',
    default: true,
    paths: ['src/resources'],
  },
  prompts: { label: 'Prompt', hint: 'review-code', default: true, paths: ['src/prompts'] },
  skills: {
    label: 'Skill',
    hint: 'skills/using-this-server, via the MCP skills extension',
    default: true,
    paths: ['skills'],
  },
  elicitation: { label: 'Tool that asks the user for input', hint: 'greet', default: true, paths: [] },
  apps: {
    label: 'MCP App with an interactive UI',
    hint: 'show-time, adds @modelcontextprotocol/ext-apps',
    default: false,
    paths: ['src/apps'],
    dependencies: ['@modelcontextprotocol/ext-apps'],
  },
  http: {
    label: 'HTTP transport',
    hint: 'src/http.ts, next to stdio',
    default: true,
    paths: ['src/http.ts'],
    scripts: ['dev:http', 'start:http', 'inspect:http'],
  },
})

export type Feature = keyof typeof features

export const featureNames = Object.keys(features) as Feature[]

// `@feature generator` marks parts that only the template's own repository keeps.
// `// @feature x` or `<!-- @feature x -->` on its own line opens a block that `// @end` / `<!-- @end -->` closes.
// The same marker at the end of a line applies to that line only. Blocks nest.
const blockStart = /^\s*(?:\/\/|<!--)\s*@feature\s+(\S+?)\s*(?:-->)?\s*$/
const blockEnd = /^\s*(?:\/\/|<!--)\s*@end\s*(?:-->)?\s*$/
const lineMarker = /^(.*?)\s*(?:\/\/|<!--)\s*@feature\s+(\S+?)\s*(?:-->)?\s*$/

/** Drops the marked parts of disabled features and strips the markers of enabled ones. */
export function applyFeatures(text: string, enabled: ReadonlySet<Feature>, source = 'template'): string {
  const isEnabled = (name: string, line: number) => {
    // Parts about the generator itself (how to create a project, how to develop the template): never generated
    if (name === 'generator') return false
    if (!(name in features)) throw new Error(`${source}:${line}: unknown feature "${name}"`)
    return enabled.has(name as Feature)
  }

  const kept: string[] = []
  const open: boolean[] = []
  text.split('\n').forEach((line, index) => {
    const start = line.match(blockStart)
    if (start) return void open.push(isEnabled(start[1]!, index + 1))
    if (blockEnd.test(line)) {
      if (open.pop() === undefined) throw new Error(`${source}:${index + 1}: @end without @feature`)
      return
    }
    if (open.includes(false)) return
    const marked = line.match(lineMarker)
    if (marked) return void (isEnabled(marked[2]!, index + 1) && kept.push(marked[1]!))
    kept.push(line)
  })
  if (open.length > 0) throw new Error(`${source}: ${open.length} @feature block(s) without @end`)

  // A dropped block can leave two blank lines in a row, or one right before a closing bracket
  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n\n(\s*[}\])])/g, '\n$1')
}
