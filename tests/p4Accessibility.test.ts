import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../src/renderer/src/App'

describe('P4 accessibility evidence', () => {
  it('names the application and exposes recovery labels and status semantics', () => {
    const markup = renderToStaticMarkup(createElement(App))

    expect(markup).toContain('<h1>UltimumAI P4</h1>')
    expect(markup).toContain('aria-labelledby="recovery-heading"')
    expect(markup).toContain('aria-label="Recovery actions"')
    expect(markup).toMatch(/role="status"/)
    expect(markup).toContain('aria-live="polite"')
  })
})
