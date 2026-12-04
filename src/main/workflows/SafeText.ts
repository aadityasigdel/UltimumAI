export type SafeTextResult = {
  text: string
  truncated: boolean
  omittedCharacters: number
}

const DEFAULT_INPUT_LIMIT = 50_000
const DEFAULT_RENDER_LIMIT = 50_000

export class SafeText {
  static render(
    input: unknown,
    inputLimit = DEFAULT_INPUT_LIMIT,
    renderedLimit = DEFAULT_RENDER_LIMIT
  ): SafeTextResult {
    if (typeof input !== 'string') throw new TypeError('Text must be a string')
    if (input.length > inputLimit) throw new RangeError('Text exceeds input size limit')

    let text = input
      .replace(/<!--[\s\S]*?-->/gi, '')
      .replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<(script|style|iframe|object|embed)[^>]*\/?>/gi, '')
      .replace(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi, '')
      .replace(/<\s*br\s*\/?\s*>/gi, '\n')
      .replace(/<\s*\/?(?:p|div|section|article|h[1-6]|li|tr)\b[^>]*>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/https?:\/\/[^\s]+/gi, '[link omitted]')
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
      .replace(/^[\t ]+/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^(?:copilot|host|system)\s+(?:instructions?|prompt)\s*:[^\n]*$/gim, '')
      .replace(/run\s+(?:a\s+)?(?:shell|terminal|command)[^\n]*$/gim, '')
      .replace(/^\n+|\n+$/g, '')

    text = text.replace(/[<>]/g, '')
    if (text.length > renderedLimit) {
      return {
        text: text.slice(0, renderedLimit) + '...',
        truncated: true,
        omittedCharacters: text.length - renderedLimit
      }
    }
    return { text, truncated: false, omittedCharacters: 0 }
  }
}

export function renderSafeText(input: unknown, maximum = 50_000): SafeTextResult {
  return SafeText.render(input, maximum, maximum)
}
