/** JSON with comments and trailing commas, as VS Code files are written. */
export function parseJsonc(s: string): any {
  s = s.replace(/^\ufeff/, '')
  try { return JSON.parse(s) } catch { /* has comments */ }
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"') { const from = i; for (i++; i < s.length && s[i] !== '"'; i++) if (s[i] === '\\') i++; out += s.slice(from, i + 1) }
    else if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; out += '\n' }
    else if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2) + 1; if (!i) break }
    else if (c === ',') { const rest = /^(?:\s|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*([}\]])/.exec(s.slice(i + 1, i + 5000)); if (!rest) out += c }
    else out += c
  }
  return JSON.parse(out)
}
