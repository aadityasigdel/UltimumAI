import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../src/renderer/src/App'

describe('P1 renderer smoke', () => {
  it('renders the product name in the application view', () => {
    const markup = renderToStaticMarkup(createElement(App))

    expect(markup).toContain('UltimumAI P1')
  })
})
