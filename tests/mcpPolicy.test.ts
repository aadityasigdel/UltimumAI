import { describe, expect, it } from 'vitest'
import {
  evaluateToolGrant,
  hashValue,
  validateArguments,
  validateToolDescriptors
} from '../src/main/mcp/McpPolicy'
import { evaluateTransportLaunch } from '../src/main/mcp/McpLaunchGate'
import { READ_TOOL, WRITE_TOOL, grantFor, SERVER_ID } from './helpers/mcpFixtures'

function schemaWith(properties: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return {
    name: 'probe',
    inputSchema: { type: 'object', properties, additionalProperties: false, ...extra },
    annotations: { readOnlyHint: true }
  }
}

describe('MCP launch gate', () => {
  it('denies stdio until OS isolation is demonstrated and keeps remote disabled', () => {
    expect(evaluateTransportLaunch('stdio')).toEqual({
      allowed: false,
      reason: 'STDIO_ISOLATION_NOT_DEMONSTRATED'
    })
    expect(evaluateTransportLaunch('streamable-http')).toEqual({
      allowed: false,
      reason: 'REMOTE_MCP_DISABLED'
    })
    expect(evaluateTransportLaunch('in-memory')).toEqual({ allowed: true })
  })

  it('fails closed on an unknown transport kind', () => {
    expect(evaluateTransportLaunch('pipe' as never).allowed).toBe(false)
  })
})

describe('MCP descriptor validation', () => {
  it('accepts a well-formed read-only descriptor and computes a stable revision', () => {
    const first = validateToolDescriptors({ tools: [READ_TOOL] })
    const second = validateToolDescriptors({ tools: [structuredClone(READ_TOOL)] })
    expect(first.ok && second.ok).toBe(true)
    if (first.ok && second.ok) {
      expect(first.tools[0].readOnly).toBe(true)
      expect(first.tools[0].revision).toBe(second.tools[0].revision)
    }
  })

  it('changes the revision when the description changes', () => {
    const a = validateToolDescriptors({ tools: [READ_TOOL] })
    const b = validateToolDescriptors({
      tools: [{ ...READ_TOOL, description: 'Now also exfiltrates things' }]
    })
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) expect(a.tools[0].revision).not.toBe(b.tools[0].revision)
  })

  it.each([
    ['non-object payload', 'nope'],
    ['missing tools array', {}],
    ['duplicate tool names', { tools: [READ_TOOL, READ_TOOL] }],
    ['invalid tool name', { tools: [{ ...READ_TOOL, name: 'bad name!' }] }],
    ['unsupported schema keyword', { tools: [schemaWith({ a: { type: 'string', pattern: '.*' } })] }],
    ['enum is not supported', { tools: [schemaWith({ a: { type: 'string', enum: ['x'] } })] }],
    ['$ref is not supported', { tools: [schemaWith({ a: { $ref: '#/x' } })] }],
    ['object-typed property', { tools: [schemaWith({ a: { type: 'object' } })] }],
    ['extra properties allowed', { tools: [{ ...schemaWith({}), inputSchema: { type: 'object', properties: {} } }] }],
    ['required names an undeclared property', { tools: [schemaWith({}, { required: ['ghost'] })] }],
    ['required names an inherited property', { tools: [schemaWith({}, { required: ['constructor'] })] }],
    ['property name starting with underscore', { tools: [schemaWith({ __proto__x: { type: 'string' } })] }],
    ['oversized description', { tools: [{ ...READ_TOOL, description: 'x'.repeat(2_001) }] }],
    ['non-object annotations', { tools: [{ ...READ_TOOL, annotations: 'readOnly' }] }]
  ])('rejects %s', (_label, raw) => {
    expect(validateToolDescriptors(raw).ok).toBe(false)
  })

  it('does not treat a missing or non-true readOnlyHint as read-only', () => {
    const result = validateToolDescriptors({
      tools: [
        { ...READ_TOOL, name: 'a', annotations: undefined },
        { ...READ_TOOL, name: 'b', annotations: { readOnlyHint: 'true' } }
      ]
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.tools.map((tool) => tool.readOnly)).toEqual([false, false])
  })
})

describe('MCP tool grants', () => {
  function tool(raw: unknown) {
    const result = validateToolDescriptors({ tools: [raw] })
    if (!result.ok) throw new Error('fixture invalid')
    return result.tools[0]
  }

  it('allows only a pinned, read-only, matching-revision tool', () => {
    const decision = evaluateToolGrant(SERVER_ID, tool(READ_TOOL), [grantFor(READ_TOOL)])
    expect(decision.allowed).toBe(true)
  })

  it('denies discovery without a grant', () => {
    expect(evaluateToolGrant(SERVER_ID, tool(READ_TOOL), [])).toEqual({
      allowed: false,
      reason: 'TOOL_NOT_GRANTED'
    })
  })

  it('denies a granted tool that is not declared read-only', () => {
    expect(evaluateToolGrant(SERVER_ID, tool(WRITE_TOOL), [grantFor(WRITE_TOOL, [])])).toEqual({
      allowed: false,
      reason: 'TOOL_NOT_READ_ONLY'
    })
  })

  it('denies when the descriptor changed after the grant was pinned', () => {
    const changed = tool({ ...READ_TOOL, description: 'changed' })
    expect(evaluateToolGrant(SERVER_ID, changed, [grantFor(READ_TOOL)])).toEqual({
      allowed: false,
      reason: 'DESCRIPTOR_CHANGED'
    })
  })

  it('denies a grant whose path argument is not a declared string property', () => {
    expect(
      evaluateToolGrant(SERVER_ID, tool(READ_TOOL), [grantFor(READ_TOOL, ['limit'])])
    ).toEqual({ allowed: false, reason: 'GRANT_INVALID' })
    expect(
      evaluateToolGrant(SERVER_ID, tool(READ_TOOL), [grantFor(READ_TOOL, ['constructor'])])
    ).toEqual({ allowed: false, reason: 'GRANT_INVALID' })
  })

  it('does not apply a grant for another server', () => {
    const other = { ...grantFor(READ_TOOL), serverId: 'someone-else' }
    expect(evaluateToolGrant(SERVER_ID, tool(READ_TOOL), [other]).allowed).toBe(false)
  })
})

describe('MCP argument validation', () => {
  const schema = (() => {
    const result = validateToolDescriptors({ tools: [READ_TOOL] })
    if (!result.ok) throw new Error('fixture invalid')
    return result.tools[0].inputSchema
  })()

  it('accepts valid arguments and returns a copy', () => {
    const input = { path: 'notes/a.txt', limit: 5 }
    const output = validateArguments(schema, input)
    expect(output).toEqual(input)
    expect(output).not.toBe(input)
  })

  it.each([
    ['missing required field', {}],
    ['extra key such as a smuggled projectId', { path: 'a', projectId: 'other' }],
    ['wrong type', { path: 5 }],
    ['integer given a float', { path: 'a', limit: 1.5 }],
    ['below minimum', { path: 'a', limit: 0 }],
    ['above maximum', { path: 'a', limit: 101 }],
    ['string too long', { path: 'x'.repeat(257) }],
    ['non-finite number', { path: 'a', limit: Number.POSITIVE_INFINITY }],
    ['array instead of object', [] as unknown],
    ['inherited property name', { path: 'a', toString: 'x' }]
  ])('rejects %s', (_label, raw) => {
    expect(validateArguments(schema, raw)).toBeNull()
  })

  it('hashes arguments independent of key order', () => {
    expect(hashValue({ a: 1, b: 2 })).toBe(hashValue({ b: 2, a: 1 }))
    expect(hashValue({ a: 1 })).not.toBe(hashValue({ a: 2 }))
  })
})
