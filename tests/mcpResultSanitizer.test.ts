import { describe, expect, it } from 'vitest'
import { sanitizeToolResult } from '../src/main/mcp/McpResultSanitizer'

function unwrap(raw: unknown) {
  const result = sanitizeToolResult(raw)
  if (!result.ok) throw new Error('expected a sanitised result')
  return result.value
}

describe('MCP result sanitizer', () => {
  it('keeps plain text and reports no redactions', () => {
    const value = unwrap({ content: [{ type: 'text', text: 'hello project' }] })
    expect(value).toMatchObject({
      text: 'hello project',
      isError: false,
      truncated: false,
      redactions: 0,
      omittedParts: 0
    })
  })

  it('redacts secret-shaped strings before anything else', () => {
    const value = unwrap({
      content: [
        {
          type: 'text',
          text: [
            'token: abcd1234efgh',
            'key AKIAABCDEFGHIJKLMNOP',
            'Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345',
            'ghp_abcdefghijklmnopqrstuvwxyz0123456789',
            '-----BEGIN RSA PRIVATE KEY-----\nMIIEow\n-----END RSA PRIVATE KEY-----'
          ].join('\n')
        }
      ]
    })
    expect(value.redactions).toBeGreaterThanOrEqual(5)
    expect(value.text).not.toContain('abcd1234efgh')
    expect(value.text).not.toContain('AKIAABCDEFGHIJKLMNOP')
    expect(value.text).not.toContain('abcdefghijklmnopqrstuvwxyz012345')
    expect(value.text).not.toContain('MIIEow')
    expect(value.text).toContain('[redacted]')
  })

  it('strips markup, scripts and links', () => {
    const value = unwrap({
      content: [
        {
          type: 'text',
          text: 'a<script>alert(1)</script>b see https://example.test/x?token=1 and [x](https://evil.test)'
        }
      ]
    })
    expect(value.text).not.toContain('<script')
    expect(value.text).not.toContain('https://')
    expect(value.text).not.toContain('alert(1)')
  })

  it('omits non-text parts and counts them', () => {
    const value = unwrap({
      content: [
        { type: 'text', text: 'kept' },
        { type: 'image', data: 'AAAA', mimeType: 'image/png' },
        { type: 'resource', resource: { uri: 'file:///etc/passwd' } },
        'not an object'
      ]
    })
    expect(value.text).toBe('kept')
    expect(value.omittedParts).toBe(3)
  })

  it('bounds the number of parts', () => {
    const content = Array.from({ length: 80 }, (_unused, index) => ({
      type: 'text',
      text: `part ${index}`
    }))
    const value = unwrap({ content })
    expect(value.omittedParts).toBe(30)
    expect(value.text).toContain('part 49')
    expect(value.text).not.toContain('part 50')
  })

  it('truncates oversized output and says so', () => {
    const value = unwrap({ content: [{ type: 'text', text: 'x'.repeat(300_000) }] })
    expect(value.truncated).toBe(true)
    expect(value.omittedCharacters).toBeGreaterThan(0)
    expect(value.text.length).toBeLessThanOrEqual(50_003)
  })

  it('passes through an explicit tool error flag only when it is a boolean', () => {
    expect(unwrap({ content: [], isError: true }).isError).toBe(true)
    expect(sanitizeToolResult({ content: [], isError: 'yes' }).ok).toBe(false)
  })

  it.each([
    ['a string', 'result'],
    ['null', null],
    ['an array', []],
    ['missing content', {}],
    ['non-array content', { content: 'text' }]
  ])('rejects %s as malformed', (_label, raw) => {
    expect(sanitizeToolResult(raw).ok).toBe(false)
  })
})
