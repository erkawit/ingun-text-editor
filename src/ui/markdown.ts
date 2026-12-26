import { marked } from 'marked'
import DOMPurify from 'dompurify'

const pure = DOMPurify(window)
// Remote pictures would tell their server that the text was viewed, so only inline ones are shown.
pure.addHook('afterSanitizeAttributes', (n) => {
  if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener') }
})
export const markdown = (s: string) => pure.sanitize(marked.parse(s, { async: false, gfm: true, breaks: false }) as string, { FORBID_TAGS: ['style', 'form', 'input', 'iframe'], FORBID_ATTR: ['style'] })
export const chatMarkdown = (s: string) => pure.sanitize(marked.parse(s, { async: false, gfm: true, breaks: true }) as string, { FORBID_TAGS: ['style', 'form', 'input', 'iframe', 'img', 'video', 'audio', 'picture', 'source'], FORBID_ATTR: ['style'] })
