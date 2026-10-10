import type { MethodName, MethodParams, MethodResult } from './methods'

/** Envelope-shape version this client speaks. Bump only if id/method/params/ok/result/error/deferred change. */
export const ENVELOPE_VERSION = 1

export interface CommandEnvelope<M extends MethodName = MethodName> {
  v: number
  id: string
  method: M
  params?: MethodParams<M>
  ts: number
}

export interface ResponseEnvelope<M extends MethodName = MethodName> {
  v: number
  id: string
  ok: boolean
  result?: MethodResult<M>
  error?: string
  deferred?: boolean
}

/** Builds a Command envelope with a fresh id, ready to be JSON-stringified and NIP-44 encrypted. */
export function buildCommand<M extends MethodName>(
  method: M,
  params?: MethodParams<M>,
): CommandEnvelope<M> {
  return {
    v: ENVELOPE_VERSION,
    id: crypto.randomUUID(),
    method,
    ...(params !== undefined ? { params } : {}),
    ts: Math.floor(Date.now() / 1000),
  }
}

export function encodeCommand(envelope: CommandEnvelope): string {
  return JSON.stringify(envelope)
}

/**
 * Parses and structurally validates a decrypted Response payload. Throws on anything that isn't a
 * well-formed ResponseEnvelope -- callers should treat a throw the same as "no response" (e.g. a
 * relay that also happens to deliver garbage), not surface it as a kiosk-reported error.
 */
export function parseResponse(json: string): ResponseEnvelope {
  const value: unknown = JSON.parse(json)
  if (typeof value !== 'object' || value === null) {
    throw new Error('Response envelope is not an object')
  }
  const candidate = value as Record<string, unknown>
  if (typeof candidate.id !== 'string') {
    throw new Error('Response envelope missing string "id"')
  }
  if (typeof candidate.ok !== 'boolean') {
    throw new Error('Response envelope missing boolean "ok"')
  }
  if (candidate.error !== undefined && typeof candidate.error !== 'string') {
    throw new Error('Response envelope "error" must be a string when present')
  }
  if (candidate.deferred !== undefined && typeof candidate.deferred !== 'boolean') {
    throw new Error('Response envelope "deferred" must be a boolean when present')
  }
  return {
    v: typeof candidate.v === 'number' ? candidate.v : ENVELOPE_VERSION,
    id: candidate.id,
    ok: candidate.ok,
    result: candidate.result as ResponseEnvelope['result'],
    error: candidate.error as string | undefined,
    deferred: candidate.deferred as boolean | undefined,
  }
}
