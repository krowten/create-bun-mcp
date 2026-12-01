import type { Feature } from '../bin/features'

import { Glob, file } from 'bun'
import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'

import { applyFeatures, featureNames } from '../bin/features'

const only = (...names: Feature[]) => new Set<Feature>(names)

describe('applyFeatures', () => {
  test('keeps an enabled block without its markers and drops a disabled one', () => {
    const text = 'a\n// @feature http\nb\n// @end\n<!-- @feature apps -->\nc\n<!-- @end -->\nd'
    expect(applyFeatures(text, only('http'))).toBe('a\nb\nd')
    expect(applyFeatures(text, only('apps'))).toBe('a\nc\nd')
  })

  test('applies a marker at the end of a line to that line only', () => {
    const text = "import x from './x' // @feature skills\nkeep <!-- @feature apps -->\nrest"
    expect(applyFeatures(text, only('skills'))).toBe("import x from './x'\nrest")
    expect(applyFeatures(text, only('apps'))).toBe('keep\nrest')
  })

  test('nests blocks', () => {
    const text = '// @feature elicitation\na\n// @feature http\nb\n// @end\nc\n// @end'
    expect(applyFeatures(text, only('elicitation'))).toBe('a\nc')
    expect(applyFeatures(text, only('http'))).toBe('')
    expect(applyFeatures(text, only('elicitation', 'http'))).toBe('a\nb\nc')
  })

  test('collapses blank lines left behind by a dropped block', () => {
    const text = 'a\n\n// @feature http\nb\n\n// @end\nc\n  {\n    x\n\n    // @feature apps\n    y\n    // @end\n  }'
    expect(applyFeatures(text, only())).toBe('a\n\nc\n  {\n    x\n  }')
  })

  test('always drops the generator block', () => {
    expect(applyFeatures('a\n<!-- @feature generator -->\nb\n<!-- @end -->', new Set(featureNames))).toBe('a')
  })

  test('rejects broken markup', () => {
    expect(() => applyFeatures('// @feature typo\n// @end', only(), 'f.ts')).toThrow('f.ts:1: unknown feature "typo"')
    expect(() => applyFeatures('// @feature http\nx', only())).toThrow('without @end')
    expect(() => applyFeatures('x\n// @end', only())).toThrow('2: @end without @feature')
  })
})

describe('the template markup', async () => {
  const root = join(import.meta.dir, '..')
  const paths = await Array.fromAsync(new Glob('{src,skills}/**/*.{ts,md}').scan({ cwd: root }))
  paths.push('README.md')
  const sets = {
    none: only(),
    all: only(...featureNames),
    ...Object.fromEntries(
      featureNames.map((name) => [`all but ${name}`, only(...featureNames.filter((other) => other !== name))]),
    ),
  }

  test.each(Object.keys(sets))('is valid with %s', async (set) => {
    for (const path of paths) {
      const result = applyFeatures(await file(join(root, path)).text(), sets[set as keyof typeof sets]!, path)
      expect(result).not.toMatch(/@feature|@end/)
    }
  })
})
