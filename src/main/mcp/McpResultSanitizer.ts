import { SafeText } from '../workflows/SafeText'

// Tool results are untrusted data (REQ-MCP-004). This keeps only bounded text,
// redacts secret-shaped strings, and runs the repo's SafeText sanitizer. It
// never executes, interprets, or "verifies" anything the server returned.

export type SanitizedToolResult = {
  isError: boolean
  text: string
  truncated: boolean
  omittedCharacters: number
  omittedParts: number
  redactions: number
}

export type SanitizeLimits = {
  maxParts: number
  maxRawCharacters: number
  maxRenderedCharacters: number
}

export const DEFAULT_SANITIZE_LIMITS: SanitizeLimits = {
  maxParts: 50,
  maxRawCharacters: 200_000,
  maxRenderedCharacters: 50_000
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/g,
  /\bsk-[A-Za-z0-9_-]{16,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\b(?:password|passwd|secret|token|api[_-]?key)\b\s*[:=]\s*\S+/gi
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function redact(input: string): { text: string; count: number } {
  let count = 0
  let text = input
  for (const pattern of SECRET_PATTERNS) {
    text = text.replace(pattern, () => {
      count += 1
      return '[redacted]'
    })
  }
  return { text, count }
}

export function sanitizeToolResult(
  raw: unknown,
  limits: SanitizeLimits = DEFAULT_SANITIZE_LIMITS
): { ok: true; value: SanitizedToolResult } | { ok: false } {
  if (!isRecord(raw) || !Array.isArray(raw.content)) return { ok: false }
  if (raw.isError !== undefined && typeof raw.isError !== 'boolean') return { ok: false }

  const texts: string[] = []
  let omittedParts = 0
  let omittedCharacters = 0
  let budget = limits.maxRawCharacters

  raw.content.forEach((part: unknown, index: number) => {
    if (index >= limits.maxParts) {
      omittedParts += 1
      return
    }
    if (!isRecord(part) || part.type !== 'text' || typeof part.text !== 'string') {
      omittedParts += 1
      return
    }
    if (budget <= 0) {
      omittedCharacters += part.text.length
      return
    }
    const taken = part.text.length > budget ? part.text.slice(0, budget) : part.text
    omittedCharacters += part.text.length - taken.length
    budget -= taken.length
    texts.push(taken)
  })

  const redacted = redact(texts.join('\n\n'))
  const rendered = SafeText.render(
    redacted.text,
    Math.max(redacted.text.length, 1),
    limits.maxRenderedCharacters
  )
  return {
    ok: true,
    value: {
      isError: raw.isError === true,
      text: rendered.text,
      truncated: rendered.truncated || omittedCharacters > 0,
      omittedCharacters: omittedCharacters + rendered.omittedCharacters,
      omittedParts,
      redactions: redacted.count
    }
  }
}
