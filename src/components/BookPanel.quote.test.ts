import { describe, expect, it } from 'vitest'

import { renderQuote } from './BookPanel'

// Quote blocks in book guides. The renderer escapes HTML before it splits the
// guide into segments, so a quote arrives with its `>` already as `&gt;`.
describe('renderQuote', () => {
  it('joins the lines of a quote into one paragraph, as markdown wraps them', () => {
    const html = renderQuote('&gt; **Fixed lines.** The input lines\n&gt; stay where they are.') as string
    expect(html).toMatch(/^<blockquote/)
    expect(html).toContain('<p class="my-1 leading-relaxed">**Fixed lines.** The input lines stay where they are.</p>')
    expect(html).not.toContain('&gt;')
  })

  it('starts a new paragraph at a line that is only ">"', () => {
    const html = renderQuote('&gt; first\n&gt;\n&gt; second') as string
    expect(html.match(/<p /g)).toHaveLength(2)
  })

  it('accepts ">" without a space after it', () => {
    expect(renderQuote('&gt;tight') as string).toContain('>tight</p>')
  })

  it('leaves a segment alone unless every line is quoted', () => {
    expect(renderQuote('&gt; quoted\nnot quoted')).toBeNull()
    expect(renderQuote('a &gt; b')).toBeNull()
  })
})
