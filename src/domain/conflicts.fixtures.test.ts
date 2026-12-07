// @vitest-environment node
/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseTab } from '../import/parseTab'
import { tabNameFromFilename } from '../import/parseTabs'
import { detectConflicts } from './conflicts'

const DIR = fileURLToPath(new URL('../../test_milestones/', import.meta.url))

describe('detectConflicts on real fixtures', () => {
  it('does not throw and returns well-formed, uniquely-identified conflicts', () => {
    const all = readdirSync(DIR)
      .filter((f) => f.endsWith('.csv'))
      .flatMap((f) => parseTab(readFileSync(DIR + f, 'utf8'), tabNameFromFilename(f)).milestones)
    expect(all.length).toBeGreaterThan(0)
    const keys = new Set(all.map((m) => m.key))
    const cs = detectConflicts(all, '2026-12-04')
    expect(new Set(cs.map((c) => c.id)).size).toBe(cs.length)
    for (const c of cs) {
      expect(['high', 'medium', 'low']).toContain(c.severity)
      expect(c.message.length).toBeGreaterThan(0)
      expect(c.keys.length).toBeGreaterThan(0)
      for (const k of c.keys) expect(keys.has(k)).toBe(true)
    }
  })
})
