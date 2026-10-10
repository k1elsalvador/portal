import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GATED_METHODS, METHOD_NAMES } from './methods'

// Reads the wire contract's schema directly so a future contract change (a method added,
// removed, or re-gated) fails this test loudly instead of the TS types silently drifting out
// of sync with docs/kiosk-protocol/nostr-configuration-contract.schema.json.
const here = dirname(fileURLToPath(import.meta.url))
const schemaPath = resolve(here, '../../../docs/kiosk-protocol/nostr-configuration-contract.schema.json')
const schema = JSON.parse(readFileSync(schemaPath, 'utf-8')) as {
  methods: Record<string, { gated: boolean }>
}

describe('METHOD_NAMES vs wire contract schema', () => {
  it('lists exactly the methods the schema defines', () => {
    const schemaMethods = Object.keys(schema.methods).sort()
    expect([...METHOD_NAMES].sort()).toEqual(schemaMethods)
  })

  it('agrees with the schema on which methods are gated', () => {
    for (const method of METHOD_NAMES) {
      expect(GATED_METHODS.has(method)).toBe(schema.methods[method].gated)
    }
  })
})
