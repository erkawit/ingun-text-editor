/** Highlighting for languages that have no grammar of their own: strings, numbers, comments and
 *  words that are keywords nearly everywhere. */
import type { Lang } from './languages'

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const genericScope = (l: Lang) => `source.generic.${l.id.replace(/[^\w-]/g, '_')}`

export function genericGrammar(l: Lang) {
  const patterns: any[] = []
  if (l.bc) patterns.push({ name: 'comment.block', begin: esc(l.bc[0]), end: esc(l.bc[1]) })
  if (l.lc) patterns.push({ name: 'comment.line', match: `${/^\w/.test(l.lc) ? '(?i)^\\s*' : ''}${esc(l.lc)}.*$` })
  patterns.push(
    { name: 'string.quoted.double', begin: '"', end: '"|$', patterns: [{ name: 'constant.character.escape', match: '\\\\.' }] },
    ...(l.lc === "'" ? [] : [{ name: 'string.quoted.single', match: "'(?:\\\\.|[^'\\\\]){1,200}'" }]),
    { name: 'constant.numeric', match: '\\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b' },
    { name: 'keyword.control', match: '(?i)\\b(?:if|then|else|elseif|elsif|elif|end|endif|for|foreach|while|do|done|loop|repeat|until|return|break|continue|switch|case|when|match|try|catch|finally|throw|raise|begin|with|yield|goto|import|include|require|use|using|from|export|module|package|namespace)\\b' },
    { name: 'storage.type', match: '(?i)\\b(?:function|func|fun|fn|def|proc|procedure|sub|method|class|struct|enum|interface|trait|type|record|union|var|let|const|val|dim|local|global|public|private|protected|static|extern|abstract|final|override|int|integer|float|double|string|bool|boolean|char|void|byte|long|array)\\b' },
    { name: 'constant.language', match: '(?i)\\b(?:true|false|null|nil|none|undefined)\\b' },
    { match: '\\b([\\p{L}_][\\p{L}\\p{N}_]*)\\s*(?=\\()', captures: { 1: { name: 'entity.name.function' } } },
  )
  return { scopeName: genericScope(l), patterns, repository: {} }
}
