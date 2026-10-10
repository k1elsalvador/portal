import { describe, expect, it } from 'vitest'
import { buildCommand, encodeCommand, parseResponse } from './envelope'

describe('buildCommand', () => {
  it('omits params when none are given', () => {
    const cmd = buildCommand('nostr.status')
    expect(cmd.method).toBe('nostr.status')
    expect('params' in cmd).toBe(false)
    expect(cmd.v).toBe(1)
    expect(typeof cmd.id).toBe('string')
    expect(cmd.id.length).toBeGreaterThan(0)
  })

  it('includes params when given', () => {
    const cmd = buildCommand('volume.set', { percent: 42 })
    expect(cmd.params).toEqual({ percent: 42 })
  })

  it('generates a unique id per call', () => {
    const a = buildCommand('nostr.status')
    const b = buildCommand('nostr.status')
    expect(a.id).not.toBe(b.id)
  })
})

describe('encodeCommand / parseResponse round trip', () => {
  it('round-trips a plain success response', () => {
    const cmd = buildCommand('volume.get')
    const encoded = encodeCommand(cmd)
    expect(JSON.parse(encoded).id).toBe(cmd.id)

    const response = parseResponse(
      JSON.stringify({ v: 1, id: cmd.id, ok: true, result: { percent: 80 } }),
    )
    expect(response).toEqual({ v: 1, id: cmd.id, ok: true, result: { percent: 80 } })
  })

  it('parses a deferred ack with no result', () => {
    const response = parseResponse(JSON.stringify({ v: 1, id: 'abc', ok: true, deferred: true }))
    expect(response.deferred).toBe(true)
    expect(response.result).toBeUndefined()
  })

  it('parses a failure response', () => {
    const response = parseResponse(
      JSON.stringify({ v: 1, id: 'abc', ok: false, error: 'Unknown method' }),
    )
    expect(response.ok).toBe(false)
    expect(response.error).toBe('Unknown method')
  })

  it('defaults v to 1 when omitted', () => {
    const response = parseResponse(JSON.stringify({ id: 'abc', ok: true }))
    expect(response.v).toBe(1)
  })

  it.each([
    ['not json', '{'],
    ['not an object', '"just a string"'],
    ['missing id', JSON.stringify({ ok: true })],
    ['missing ok', JSON.stringify({ id: 'abc' })],
    ['non-boolean deferred', JSON.stringify({ id: 'abc', ok: true, deferred: 'yes' })],
  ])('rejects %s', (_label, payload) => {
    expect(() => parseResponse(payload)).toThrow()
  })
})
