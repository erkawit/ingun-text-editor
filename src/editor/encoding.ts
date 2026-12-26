/** Reading and writing text without changing a byte the person did not edit. */
export const ENCODINGS: { id: string; label: string }[] = [
  { id: 'utf-8', label: 'UTF-8' }, { id: 'utf-8-bom', label: 'UTF-8 with BOM' },
  { id: 'utf-16le', label: 'UTF-16 LE' }, { id: 'utf-16be', label: 'UTF-16 BE' },
  { id: 'windows-874', label: 'Thai (Windows-874 / TIS-620)' }, { id: 'windows-1252', label: 'Western (Windows-1252)' },
  { id: 'iso-8859-2', label: 'Central European (ISO-8859-2)' }, { id: 'windows-1250', label: 'Central European (Windows-1250)' },
  { id: 'windows-1251', label: 'Cyrillic (Windows-1251)' }, { id: 'koi8-r', label: 'Cyrillic (KOI8-R)' },
  { id: 'windows-1253', label: 'Greek (Windows-1253)' }, { id: 'windows-1254', label: 'Turkish (Windows-1254)' },
  { id: 'windows-1255', label: 'Hebrew (Windows-1255)' }, { id: 'windows-1256', label: 'Arabic (Windows-1256)' },
  { id: 'windows-1258', label: 'Vietnamese (Windows-1258)' }, { id: 'shift_jis', label: 'Japanese (Shift JIS)' },
  { id: 'euc-jp', label: 'Japanese (EUC-JP)' }, { id: 'gbk', label: 'Chinese Simplified (GBK)' },
  { id: 'big5', label: 'Chinese Traditional (Big5)' }, { id: 'euc-kr', label: 'Korean (EUC-KR)' },
]
export type Eol = '\n' | '\r\n' | '\r'

const starts = (b: Uint8Array, ...sig: number[]) => sig.every((v, i) => b[i] === v)

/** null means the bytes are not text. */
export function detectEncoding(b: Uint8Array): string | null {
  if (starts(b, 0xef, 0xbb, 0xbf)) return 'utf-8-bom'
  if (starts(b, 0xff, 0xfe)) return 'utf-16le'
  if (starts(b, 0xfe, 0xff)) return 'utf-16be'
  const head = b.subarray(0, 8192)
  let even = 0, odd = 0, control = 0, high = 0, thai = 0
  head.forEach((v, i) => {
    if (v === 0) i % 2 ? odd++ : even++
    else if (v < 32 && v !== 9 && v !== 10 && v !== 13 && v !== 12 && v !== 27) control++
    if (v > 127) { high++; if ((v >= 0xa1 && v <= 0xda) || (v >= 0xdf && v <= 0xfb)) thai++ }
  })
  if (even || odd) {
    const half = head.length / 2
    if (odd > half * 0.4 && even < half * 0.05) return 'utf-16le'
    if (even > half * 0.4 && odd < half * 0.05) return 'utf-16be'
    return null
  }
  if (control > head.length * 0.1) return null
  try { new TextDecoder('utf-8', { fatal: true }).decode(b); return 'utf-8' } catch { /* some older encoding */ }
  // Thai text comes in runs of high bytes; Western text has them one at a time.
  let runs = 0
  for (let i = 1; i < head.length; i++) if (head[i] > 0xa0 && head[i - 1] > 0xa0) runs++
  return high && thai / high > 0.9 && runs / high > 0.5 ? 'windows-874' : 'windows-1252'
}

export function decode(b: Uint8Array, encoding: string): string {
  if (encoding === 'utf-8-bom') return new TextDecoder('utf-8').decode(b)
  if (encoding === 'utf-8') return new TextDecoder('utf-8', { ignoreBOM: true }).decode(b)
  return new TextDecoder(encoding).decode(b)
}

const tables = new Map<string, Map<string, number[]>>()
function table(encoding: string): Map<string, number[]> {
  let t = tables.get(encoding)
  if (t) return t
  t = new Map()
  const dec = new TextDecoder(encoding, { fatal: true })
  const add = (bytes: number[]) => {
    try { const c = dec.decode(new Uint8Array(bytes)); if ([...c].length === 1 && !t!.has(c)) t!.set(c, bytes) } catch { /* unassigned */ }
  }
  for (let a = 0; a < 256; a++) add([a])
  if (/shift_jis|euc|gbk|big5/.test(encoding)) for (let a = 0x81; a < 0xff; a++) for (let c = 0x40; c < 0xff; c++) add([a, c])
  tables.set(encoding, t)
  return t
}

export class EncodeError extends Error { constructor(public char: string, public encoding: string) { super(`"${char}" cannot be written in ${encoding}`) } }

export function encode(text: string, encoding: string): Uint8Array {
  if (encoding === 'utf-8') return new TextEncoder().encode(text)
  if (encoding === 'utf-8-bom') return new TextEncoder().encode('\ufeff' + text)
  if (encoding.startsWith('utf-16')) {
    const out = new DataView(new ArrayBuffer(text.length * 2 + 2))
    const le = encoding === 'utf-16le'
    out.setUint16(0, 0xfeff, le)
    for (let i = 0; i < text.length; i++) out.setUint16(i * 2 + 2, text.charCodeAt(i), le)
    return new Uint8Array(out.buffer)
  }
  const t = table(encoding)
  const out: number[] = []
  for (const c of text) {
    const b = t.get(c)
    if (!b) throw new EncodeError(c, encoding)
    for (const v of b) out.push(v)
  }
  return new Uint8Array(out)
}

/** The line ending used most in the text. */
export function detectEol(text: string, fallback: Eol): Eol {
  let crlf = 0, lf = 0, cr = 0
  for (let i = 0, n = Math.min(text.length, 200000); i < n; i++) {
    const c = text.charCodeAt(i)
    if (c === 13) { if (text.charCodeAt(i + 1) === 10) { crlf++; i++ } else cr++ } else if (c === 10) lf++
  }
  if (!crlf && !lf && !cr) return fallback
  return crlf >= lf && crlf >= cr ? '\r\n' : lf >= cr ? '\n' : '\r'
}
