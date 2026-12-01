#!/usr/bin/env bun
import type { Feature } from './features'

import { cancel, confirm, intro, isCancel, multiselect, outro, spinner, text } from '@clack/prompts'
import { $, Glob, file, write } from 'bun'
import { cp, readdir, rename, rm } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

import { applyFeatures, featureNames, features } from './features'

const templateRoot = join(import.meta.dir, '..')
const templatePkg = await file(join(templateRoot, 'package.json')).json()
const defaultDir = 'my-mcp-server'

const usage = `Usage: bun create bun-mcp [directory] [options]

Creates an MCP server project. Asks for anything not given as an option when run in a terminal;
otherwise (CI, AI agents, piped input) uses the defaults.

Options:
${[
  ...featureNames.map((name) => {
    const { label, hint, default: on } = features[name]
    return [`--${name}, --no-${name}`, `${label}: ${hint} (default: ${on ? 'yes' : 'no'})`]
  }),
  ['--install, --no-install', 'Install dependencies with bun (default: yes)'],
  ['-y, --yes', 'Use the defaults for everything not given, without asking'],
  ['-h, --help', 'Show this help'],
]
  .map(([flag, description]) => `  ${flag!.padEnd(34)}${description}`)
  .join('\n')}`

// Generator-only package.json fields, scripts and dependencies that make no sense in a new project
const generatorFields = [
  'bin',
  'version',
  'description',
  'author',
  'license',
  'repository',
  'homepage',
  'bugs',
  'keywords',
  'files',
  'engines',
]
const generatorScripts = ['lint', 'format', 'format:check', 'prepublishOnly']
const generatorDependencies = ['@clack/prompts']
const generatorDevDependencies = ['@eslint/js', 'eslint', 'globals', 'prettier', 'typescript-eslint']

function fail(message: string): never {
  console.error(`\n✖ ${message}\n`)
  process.exit(1)
}

function answered<T>(value: T): Exclude<T, symbol> {
  if (isCancel(value)) {
    cancel('Cancelled, nothing was created.')
    process.exit(1)
  }
  return value as Exclude<T, symbol>
}

let options
try {
  options = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    allowNegative: true,
    options: {
      ...(Object.fromEntries(featureNames.map((name) => [name, { type: 'boolean' }])) as Record<
        Feature,
        { type: 'boolean' }
      >),
      install: { type: 'boolean' },
      yes: { type: 'boolean', short: 'y' },
      help: { type: 'boolean', short: 'h' },
    },
  })
} catch (err) {
  fail(`${(err as Error).message}\n\n${usage}`)
}
const { values, positionals } = options
if (values.help) {
  console.log(usage)
  process.exit(0)
}
if (positionals.length > 1) fail(`Expected one directory, got: ${positionals.join(' ')}\n\n${usage}`)

const interactive = !values.yes && Boolean(process.stdin.isTTY && process.stdout.isTTY)
if (interactive) intro('create-bun-mcp')

const targetDir =
  positionals[0] ??
  (interactive
    ? answered(
        await text({
          message: 'Where should the project be created?',
          placeholder: defaultDir,
          defaultValue: defaultDir,
        }),
      )
    : defaultDir)
const resolvedTargetDir = resolve(targetDir)
const projectName = basename(resolvedTargetDir)

const existing = await readdir(resolvedTargetDir).catch((err: NodeJS.ErrnoException) => {
  if (err.code === 'ENOENT') return []
  throw err
})
if (existing.length > 0) fail(`Directory "${targetDir}" already exists and is not empty.`)

// Feature flags skip the question; features without a flag keep their default
const flagged = featureNames.filter((name) => values[name] !== undefined)
const enabled = new Set<Feature>(
  interactive && flagged.length === 0
    ? answered(
        await multiselect({
          message: 'What should the example include? (space to toggle, enter to confirm)',
          options: featureNames.map((name) => ({
            value: name,
            label: features[name].label,
            hint: features[name].hint,
          })),
          initialValues: featureNames.filter((name) => features[name].default),
          required: false,
        }),
      )
    : featureNames.filter((name) => values[name] ?? features[name].default),
)

const install =
  values.install ??
  (interactive ? answered(await confirm({ message: 'Install dependencies with bun?', initialValue: true })) : true)

try {
  // Copy exactly what npm publishes, so a local run produces the same project as `bun create bun-mcp`
  for (const entry of templatePkg.files as string[]) {
    if (entry === 'bin') continue
    await cp(join(templateRoot, entry), join(resolvedTargetDir, entry), { recursive: true })
  }
  for (const name of featureNames) {
    if (enabled.has(name)) continue
    for (const path of features[name].paths) await rm(join(resolvedTargetDir, path), { recursive: true, force: true })
  }

  // npm drops .gitignore from published packages, so it ships under another name
  await rename(join(resolvedTargetDir, 'gitignore.template'), join(resolvedTargetDir, '.gitignore'))

  for await (const path of new Glob('**/*.{ts,md}').scan({ cwd: resolvedTargetDir, dot: true })) {
    const target = join(resolvedTargetDir, path)
    await write(target, applyFeatures(await file(target).text(), enabled, path))
  }

  const pkg = { ...templatePkg, name: projectName }
  for (const field of generatorFields) delete pkg[field]
  for (const script of generatorScripts) delete pkg.scripts?.[script]
  for (const dependency of generatorDependencies) delete pkg.dependencies?.[dependency]
  for (const dependency of generatorDevDependencies) delete pkg.devDependencies?.[dependency]
  for (const name of featureNames) {
    if (enabled.has(name)) continue
    for (const dependency of features[name].dependencies ?? []) delete pkg.dependencies?.[dependency]
    for (const script of features[name].scripts ?? []) delete pkg.scripts?.[script]
  }
  await write(join(resolvedTargetDir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`)

  const serverPath = join(resolvedTargetDir, 'src', 'server.ts')
  await write(serverPath, (await file(serverPath).text()).replace('bun-mcp-starter', projectName))
} catch (err) {
  fail(`Could not create the project: ${(err as Error).stack ?? err}`)
}

if (install) {
  const progress = interactive ? spinner() : undefined
  if (progress) progress.start('Installing dependencies')
  else console.log('Installing dependencies...')
  const result = await $`bun install`.cwd(resolvedTargetDir).quiet().nothrow()
  if (result.exitCode !== 0) {
    progress?.stop('Installing dependencies failed')
    fail(`bun install failed in ${targetDir}:\n${result.stderr}`)
  }
  progress?.stop('Dependencies installed')
}

const included = featureNames.filter((name) => enabled.has(name))
const nextSteps = [`cd ${targetDir}`, ...(install ? [] : ['bun install']), 'bun run dev'].map((step) => `  ${step}`)
const summary = `Created ${projectName} with: ${included.length > 0 ? included.join(', ') : 'the ping tool only'}

Next steps:
${nextSteps.join('\n')}`
if (interactive) outro(summary)
else console.log(`\n${summary}\n`)
