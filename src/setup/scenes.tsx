import type { ComponentChildren } from 'preact'
import { Icon } from '../ui/icons'

/** Small moving pictures of what the app does. `t` runs from 0 to 1. */
export function Scene({ index, t, tr }: { index: number; t: number; tr: (th: string, en: string) => string }) {
  return [<Code t={t} tr={tr} />, <Claude t={t} tr={tr} />, <Plugins t={t} tr={tr} />, <Terminal t={t} tr={tr} />][index]
}
type P = { t: number; tr: (th: string, en: string) => string }

/** How far t is between a and b, eased. */
const part = (t: number, a: number, b: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2 }
/** Text in pieces, each with the colour class of its kind, shown up to n characters. */
type Piece = [string, string?]
const letters = new Intl.Segmenter('th', { granularity: 'grapheme' })
const split = (s: string) => [...letters.segment(s)].map((x) => x.segment)
const long = (l: Piece[]) => l.reduce((n, [s]) => n + split(s).length, 0)
function Line({ n, pieces, shown = Infinity, caret, kind }: { n?: number; pieces: Piece[]; shown?: number; caret?: boolean; kind?: string }) {
  let left = shown
  const out: ComponentChildren[] = []
  for (const [s, c] of pieces) { if (left <= 0) break; const l = split(s); out.push(<span class={c}>{l.slice(0, left).join('')}</span>); left -= l.length }
  return <div class={`ln ${kind ?? ''}`}>{n !== undefined && <i>{n}</i>}{out}{caret && <u />}</div>
}

function Code({ t, tr }: P) {
  const files: { name: string; lines: Piece[][] }[] = [
    { name: 'menu.py', lines: [[['def ', 'k'], ['total', 'f'], ['(items):']], [['    return ', 'k'], ['sum', 'f'], ['(i.price ']], [['               '], ['for ', 'k'], ['i '], ['in ', 'k'], ['items)']], [], [['print', 'f'], ['('], [tr('"ยอดรวม"', '"Total"'), 's'], [', total(order))']]] },
    { name: 'index.html', lines: [[['<main ', 'k'], ['class', 'f'], ['='], ['"shop"', 's'], ['>', 'k']], [['  <h1>', 'k'], [tr('ร้านกาแฟ', 'Coffee shop')], ['</h1>', 'k']], [['  <button>', 'k'], [tr('สั่งเลย', 'Order now')], ['</button>', 'k']], [['</main>', 'k']]] },
    { name: 'style.css', lines: [[['.shop', 'f'], [' {']], [['  color', 'k'], [': '], ['#1f6bff', 's'], [';']], [['  padding', 'k'], [': '], ['24px', 'n'], [';']], [['}']]] },
  ]
  const at = Math.min(2, Math.floor(t * 3)), local = t * 3 - at, f = files[at]
  let left = Math.round(part(local, 0.05, 0.72) * f.lines.reduce((n, l) => n + long(l) + 1, 0))
  return <div class="sc">
    <div class="tabs">{files.map((x, i) => <span class={i === at ? 'on' : ''}><Icon name="file" size={13} />{x.name}</span>)}</div>
    <div class="code">{f.lines.map((l, i) => { const had = left, n = long(l); left -= n + 1; return <Line key={`${at}-${i}`} n={i + 1} pieces={l} shown={had} caret={had >= 0 && (had <= n || (left <= 0 && i === f.lines.length - 1))} /> })}</div>
  </div>
}

function Claude({ t, tr }: P) {
  const ask = tr('เพิ่มส่วนลดให้สมาชิก 10%', 'Give members 10% off'), n = split(ask).length
  const sent = part(t, 0.34, 0.4), diff = part(t, 0.44, 0.54), ok = t > 0.76
  return <div class="sc chat">
    {sent > 0 && <p class="me" style={{ opacity: sent }}>{ask}</p>}
    <div class="diff" style={{ opacity: diff, transform: `translateY(${(1 - diff) * 14}px)` }}>
      <header><Icon name="claude" size={14} /><b>{tr('แก้ไฟล์', 'Edit')}</b> order.ts{ok && <em><Icon name="check" size={13} />{tr('ใช้แล้ว', 'Applied')}</em>}</header>
      <Line kind="del" pieces={[['- '], ['return ', 'k'], ['sum']]} />
      <Line kind="add" pieces={[['+ '], ['const ', 'k'], ['off = member ? '], ['0.1', 'n'], [' : '], ['0', 'n']]} />
      <Line kind="add" pieces={[['+ '], ['return ', 'k'], ['sum * ('], ['1', 'n'], [' - off)']]} />
      <footer><span class={`go ${t > 0.7 && !ok ? 'press' : ''}`}>{tr('ใช้การแก้นี้', 'Apply')}</span><span>{tr('ไม่ใช้', 'Reject')}</span></footer>
    </div>
    <div class="ask">{sent > 0 ? <s>{tr('สั่ง Claude…', 'Ask Claude…')}</s> : <><span>{split(ask).slice(0, Math.round(part(t, 0.04, 0.3) * n)).join('')}</span><u /></>}<Icon name="send" size={16} /></div>
  </div>
}

function Plugins({ t, tr }: P) {
  const list: [string, string, string][] = [['Dracula', tr('ธีมสีเข้มยอดนิยม', 'A favourite dark theme'), '#bd93f9'], ['Material Icons', tr('ไอคอนสำหรับทุกชนิดไฟล์', 'Icons for every file type'), '#29b6d8'], ['Prettier', tr('จัดโค้ดให้เรียบร้อย', 'Tidies your code'), '#f7b93e']]
  return <div class="sc list">
    <div class="ask"><Icon name="search" size={16} /><s>{tr('ค้นหาปลั๊กอินใน Open VSX', 'Search plugins on Open VSX')}</s></div>
    {list.map(([name, what, color], i) => {
      const a = 0.1 + i * 0.26, v = part(t, a, a + 0.2)
      return <div class="pl"><b style={{ background: color }}>{name[0]}</b><span>{name}<small>{what}</small></span><em class={v === 1 ? 'done' : ''}>{v === 1 ? <><Icon name="check" size={13} />{tr('ติดตั้งแล้ว', 'Installed')}</> : tr('ติดตั้ง', 'Install')}</em><hr style={{ width: `${v < 1 ? v * 100 : 0}%` }} /></div>
    })}
  </div>
}

function Terminal({ t, tr }: P) {
  const cmd = 'python menu.py', typed = Math.round(part(t, 0.08, 0.34) * cmd.length)
  const out: Piece[][] = [[[tr('ลาเต้ x2', 'Latte x2')], ['     120', 'n']], [[tr('ชาไทย x1', 'Thai tea x1')], ['     45', 'n']], [[tr('ยอดรวม 165 บาท', 'Total 165 baht'), 's']]]
  return <div class="sc">
    <div class="code short"><Line n={1} pieces={[['order', ''], [' = ['], [tr('"ลาเต้"', '"Latte"'), 's'], [', '], [tr('"ชาไทย"', '"Thai tea"'), 's'], [']']]} /><Line n={2} pieces={[['print_bill', 'f'], ['(order)']]} /></div>
    <div class="term"><header><Icon name="terminal" size={14} />{tr('เทอร์มินัล', 'Terminal')}</header>
      <Line pieces={[['$ ', 'f'], [cmd]]} shown={2 + typed} caret={t < 0.42} />
      {out.map((l, i) => t > 0.44 + i * 0.09 && <Line pieces={l} />)}
      {t > 0.74 && <Line pieces={[['$ ', 'f']]} caret />}
    </div>
  </div>
}
