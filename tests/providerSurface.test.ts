import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../src/renderer/src/App'

describe('provider browsing surface', () => {
  it('offers manual provider browsing controls beside the local workspace', () => {
    const markup = renderToStaticMarkup(createElement(App))

    expect(markup).toContain('UltimumAI P1')
    expect(markup).toContain('Provider websites')
    expect(markup).toContain('Manual browsing only')
    expect(markup).toContain('Open ChatGPT')
    expect(markup).toContain('Open Gemini')
    expect(markup).toContain('Open Claude')
    expect(markup).toContain('Open DeepSeek')
    expect(markup).toContain('Open Grok')
    expect(markup).toContain('Open Qwen')
    expect(markup).toContain('Open Kimi')
    expect(markup).toContain('Provider views appear beside this workspace')
  })
})
