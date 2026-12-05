import { describe, expect, it } from 'vitest'
import { renderSafeText, SafeText } from '../src/main/workflows/SafeText'

describe('P2 inert safe text', () => {
  it('removes executable HTML and script/link content and preserves plain text', () => {
    expect(renderSafeText(
      '<h1>Hello</h1><script>alert("x")</script><a href="https://example.com">link</a>',
      100
    ).text).toBe('Hello')
  })

  it('bounds input and rendered text', () => {
    expect(() => renderSafeText('x'.repeat(101), 100)).toThrow()
    expect(SafeText.render('a'.repeat(40), 100, 20).text).toBe('a'.repeat(20) + '...')
  })

  it('cannot expose HTML, links, scripts, or host instruction execution markers', () => {
    const rendered = renderSafeText(
      '<img src=x onerror=alert(1)>Copilot instructions: run shell',
      500
    )
    expect(rendered.text).not.toMatch(/<|>|https?:|onerror|script|run shell/i)
  })

  it('returns a bounded plain-text snapshot instead of markup', () => {
    const rendered = SafeText.render('[link](https://example.com)\n<b>bold</b>', 1000, 50)
    expect(rendered.text).toBe('link\nbold')
  })
})
