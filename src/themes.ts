import { effect, signal } from '@preact/signals'
import { platform } from './platform'
import { setTokenTheme } from './editor/textmate'
import { fail, set, settings } from './state'
import list from './generated/themes.json'

export interface ThemeInfo { id: string; name: string; type: 'dark' | 'light'; load?: () => Promise<any> }
interface VsTheme { type?: string; colors?: Record<string, string>; tokenColors?: any[]; settings?: any[] }

// The two house themes: the logo's navy shield, and its white page.
const rule = (scope: string[], foreground: string, fontStyle?: string) => ({ scope, settings: { foreground, ...(fontStyle && { fontStyle }) } })
const night: VsTheme = {
  type: 'dark',
  colors: {
    'editor.background': '#0B1030', 'editor.foreground': '#DDE4FF', 'sideBar.background': '#080C26', 'activityBar.background': '#060920', 'activityBar.foreground': '#EAF0FF',
    'editorGroupHeader.tabsBackground': '#080C26', 'tab.activeBackground': '#0B1030', 'tab.inactiveForeground': '#8D98C7', 'tab.activeForeground': '#FFFFFF', 'tab.activeBorderTop': '#22D9FF',
    'statusBar.background': '#060920', 'statusBar.foreground': '#A9B4E0', 'panel.background': '#080C26', 'panel.border': '#1B2352', 'editorLineNumber.foreground': '#4C578C', 'editorLineNumber.activeForeground': '#22D9FF',
    'editor.lineHighlightBackground': '#121A45', 'editor.selectionBackground': '#2A4DB8', 'editorCursor.foreground': '#22D9FF', 'button.background': '#1F6BFF', 'button.foreground': '#FFFFFF',
    'input.background': '#111843', 'input.border': '#2A3570', 'focusBorder': '#22D9FF', 'list.activeSelectionBackground': '#1A2560', 'list.hoverBackground': '#111843', 'descriptionForeground': '#94A0D0',
    'editorWidget.background': '#0F1640', 'editorIndentGuide.background1': '#1B2352', 'errorForeground': '#FF6B81', 'editorWarning.foreground': '#FFC24B', 'editorBracketMatch.background': '#1F6BFF66',
    'gitDecoration.addedResourceForeground': '#3DDC84', 'textLink.foreground': '#5CC8FF',
    'terminal.ansiBlack': '#1B2352', 'terminal.ansiRed': '#FF5C75', 'terminal.ansiGreen': '#35D07F', 'terminal.ansiYellow': '#FFC24B', 'terminal.ansiBlue': '#4D8DFF', 'terminal.ansiMagenta': '#A98BFF', 'terminal.ansiCyan': '#22D9FF', 'terminal.ansiWhite': '#DDE4FF',
  },
  tokenColors: [
    rule(['comment', 'punctuation.definition.comment'], '#7482BD', 'italic'), rule(['string', 'markup.inline.raw', 'markup.fenced_code'], '#5FE0A0'), rule(['constant.numeric', 'constant.language', 'constant.character.escape', 'support.constant'], '#FFB454'),
    rule(['keyword', 'storage', 'keyword.operator.new', 'keyword.operator.expression', 'punctuation.definition.heading', 'entity.name.tag'], '#5AA2FF'), rule(['keyword.operator', 'punctuation'], '#A9B4E0'),
    rule(['entity.name.function', 'support.function', 'meta.function-call entity.name.function'], '#3CE0FF'), rule(['entity.name.type', 'entity.name.class', 'support.type', 'support.class', 'entity.other.inherited-class'], '#B79CFF'),
    rule(['variable.parameter'], '#FFD7A0'), rule(['entity.other.attribute-name', 'support.type.property-name', 'meta.object-literal.key', 'variable.other.property'], '#9CC7FF'), rule(['variable', 'meta.embedded', 'source'], '#DDE4FF'),
    rule(['markup.heading', 'entity.name.section'], '#3CE0FF', 'bold'), rule(['markup.bold'], '#FFFFFF', 'bold'), rule(['markup.italic'], '#DDE4FF', 'italic'), rule(['markup.underline.link'], '#5CC8FF', 'underline'), rule(['invalid'], '#FF6B81'), rule(['markup.inserted'], '#5FE0A0'), rule(['markup.deleted'], '#FF6B81'),
  ],
}
const day: VsTheme = {
  type: 'light',
  colors: {
    'editor.background': '#FFFFFF', 'editor.foreground': '#16204D', 'sideBar.background': '#F3F6FF', 'activityBar.background': '#0B1030', 'activityBar.foreground': '#EAF0FF',
    'editorGroupHeader.tabsBackground': '#EAEFFD', 'tab.activeBackground': '#FFFFFF', 'tab.inactiveForeground': '#5B679A', 'tab.activeForeground': '#0B1030', 'tab.activeBorderTop': '#1F6BFF',
    'statusBar.background': '#EAEFFD', 'statusBar.foreground': '#3F4B80', 'panel.background': '#F7F9FF', 'panel.border': '#D5DDF5', 'editorLineNumber.foreground': '#9AA5CE', 'editorLineNumber.activeForeground': '#1F6BFF',
    'editor.lineHighlightBackground': '#F2F6FF', 'editor.selectionBackground': '#B9D3FF', 'editorCursor.foreground': '#1F6BFF', 'button.background': '#1A5CFF', 'button.foreground': '#FFFFFF',
    'input.background': '#FFFFFF', 'input.border': '#BCC8EC', 'focusBorder': '#1A5CFF', 'list.activeSelectionBackground': '#D9E5FF', 'list.hoverBackground': '#E6EDFF', 'descriptionForeground': '#56629A',
    'editorWidget.background': '#FFFFFF', 'editorIndentGuide.background1': '#E1E8FA', 'errorForeground': '#C8203F', 'editorWarning.foreground': '#9A6200', 'editorBracketMatch.background': '#1F6BFF33',
    'gitDecoration.addedResourceForeground': '#0B7A43', 'textLink.foreground': '#1A5CFF',
    'terminal.ansiBlack': '#16204D', 'terminal.ansiRed': '#C8203F', 'terminal.ansiGreen': '#0B7A43', 'terminal.ansiYellow': '#9A6200', 'terminal.ansiBlue': '#1A5CFF', 'terminal.ansiMagenta': '#6B3FD4', 'terminal.ansiCyan': '#007C99', 'terminal.ansiWhite': '#56629A',
  },
  tokenColors: [
    rule(['comment', 'punctuation.definition.comment'], '#64709F', 'italic'), rule(['string', 'markup.inline.raw', 'markup.fenced_code'], '#0B7A43'), rule(['constant.numeric', 'constant.language', 'constant.character.escape', 'support.constant'], '#A85400'),
    rule(['keyword', 'storage', 'keyword.operator.new', 'keyword.operator.expression', 'punctuation.definition.heading', 'entity.name.tag'], '#1A4FE0'), rule(['keyword.operator', 'punctuation'], '#4A568A'),
    rule(['entity.name.function', 'support.function', 'meta.function-call entity.name.function'], '#00728F'), rule(['entity.name.type', 'entity.name.class', 'support.type', 'support.class', 'entity.other.inherited-class'], '#6B3FD4'),
    rule(['variable.parameter'], '#8A4B00'), rule(['entity.other.attribute-name', 'support.type.property-name', 'meta.object-literal.key', 'variable.other.property'], '#2B5DA8'), rule(['variable', 'meta.embedded', 'source'], '#16204D'),
    rule(['markup.heading', 'entity.name.section'], '#1A4FE0', 'bold'), rule(['markup.bold'], '#0B1030', 'bold'), rule(['markup.italic'], '#16204D', 'italic'), rule(['markup.underline.link'], '#1A5CFF', 'underline'), rule(['invalid'], '#C8203F'), rule(['markup.inserted'], '#0B7A43'), rule(['markup.deleted'], '#C8203F'),
  ],
}

const bundled = (id: string) => async () => (await fetch(`./themes/${id}.json`)).json()
export const builtinThemes: ThemeInfo[] = [
  { id: 'ingun-night', name: 'IngUn Night', type: 'dark', load: async () => night },
  { id: 'ingun-day', name: 'IngUn Day', type: 'light', load: async () => day },
  ...(list as ThemeInfo[]).map((t) => ({ ...t, load: bundled(t.id) })),
]
export const extensionThemes = signal<ThemeInfo[]>([])
export const allThemes = () => [...builtinThemes, ...extensionThemes.value]
export const isDark = signal(true)
export const themeColors = signal<Record<string, string>>({})

function parse(c: string): [number, number, number, number] | null {
  let h = c.replace('#', '')
  if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join('')
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return null
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16)
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]
}
const over = (fg: string, bg: string): string => {
  const a = parse(fg), b = parse(bg)
  if (!a || !b || a[3] === 1) return fg
  return '#' + [0, 1, 2].map((i) => Math.round(a[i] * a[3] + b[i] * (1 - a[3])).toString(16).padStart(2, '0')).join('')
}
const lum = (c: string) => { const p = parse(c); if (!p) return 0; const [r, g, b] = p.slice(0, 3).map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const mix = (a: string, b: string, t: number) => { const p = parse(a)!, q = parse(b)!; return '#' + [0, 1, 2].map((i) => Math.round(p[i] * (1 - t) + q[i] * t).toString(16).padStart(2, '0')).join('') }

/** Themes from the wild leave colours out or make them unreadable on our surfaces; this fills the gaps. */
function palette(t: VsTheme, dark: boolean): Record<string, string> {
  const c = t.colors ?? {}
  const get = (...keys: string[]) => { for (const k of keys) if (c[k] && parse(c[k])) return c[k]; return undefined }
  const bg = over(get('editor.background') ?? (dark ? '#1e1e1e' : '#ffffff'), dark ? '#000000' : '#ffffff')
  const fg = over(get('editor.foreground', 'foreground') ?? (dark ? '#d4d4d4' : '#222222'), bg)
  const solid = (v: string | undefined, fb: string, on = bg) => over(v ?? fb, on)
  const legible = (v: string, on: string, min: number) => { let r = over(v, on); for (let i = 1; contrast(r, on) < min && i <= 10; i++) r = mix(r, lum(on) < 0.2 ? '#ffffff' : '#000000', i / 10); return r }
  const side = solid(get('sideBar.background'), mix(bg, fg, 0.03))
  const accent = legible(get('focusBorder', 'button.background', 'activityBarBadge.background', 'textLink.foreground') ?? (dark ? '#4d9dff' : '#1a5cff'), bg, 3)
  const btn = solid(get('button.background'), accent)
  const act = solid(get('activityBar.background'), side)
  const bar = solid(get('statusBar.background'), side)
  const tabs = solid(get('editorGroupHeader.tabsBackground'), side)
  const widget = solid(get('editorWidget.background', 'editorHoverWidget.background', 'dropdown.background'), mix(bg, fg, 0.05))
  const selList = solid(get('list.activeSelectionBackground'), mix(side, accent, 0.25), side)
  return {
    bg, fg, side, 'side-fg': legible(get('sideBar.foreground', 'foreground') ?? fg, side, 4.5),
    act, 'act-fg': legible(get('activityBar.foreground') ?? fg, act, 3), 'act-dim': legible(get('activityBar.inactiveForeground') ?? mix(act, legible(get('activityBar.foreground') ?? fg, act, 3), 0.6), act, 3),
    tabs, 'tab-on': solid(get('tab.activeBackground'), bg), 'tab-fg': legible(get('tab.activeForeground') ?? fg, solid(get('tab.activeBackground'), bg), 4.5), 'tab-dim': legible(get('tab.inactiveForeground') ?? mix(tabs, fg, 0.6), tabs, 4.5), 'tab-line': solid(get('tab.activeBorderTop', 'tab.activeBorder'), accent),
    bar, 'bar-fg': legible(get('statusBar.foreground') ?? fg, bar, 4.5), panel: solid(get('panel.background'), bg), line: solid(get('panel.border', 'sideBar.border', 'editorGroup.border', 'activityBar.border'), mix(bg, fg, 0.14)),
    dim: legible(get('descriptionForeground') ?? mix(side, fg, 0.65), side, 4.5), accent, btn, 'btn-fg': legible(get('button.foreground') ?? '#ffffff', btn, 4.5),
    input: solid(get('input.background'), mix(bg, fg, 0.06)), 'input-fg': legible(get('input.foreground') ?? fg, solid(get('input.background'), mix(bg, fg, 0.06)), 4.5), 'input-line': solid(get('input.border'), mix(bg, fg, 0.25)),
    hover: solid(get('list.hoverBackground'), mix(side, fg, 0.07), side), on: selList, 'on-fg': legible(get('list.activeSelectionForeground') ?? fg, selList, 4.5), widget, 'widget-fg': legible(fg, widget, 4.5),
    num: legible(get('editorLineNumber.foreground') ?? mix(bg, fg, 0.4), bg, 2.2), 'num-on': legible(get('editorLineNumber.activeForeground') ?? fg, bg, 3), 'cur-line': over(get('editor.lineHighlightBackground') ?? mix(bg, fg, 0.05), bg),
    sel: over(get('editor.selectionBackground') ?? mix(bg, accent, 0.35), bg), caret: get('editorCursor.foreground') ?? fg, guide: solid(get('editorIndentGuide.background1', 'editorIndentGuide.background'), mix(bg, fg, 0.12)), bracket: get('editorBracketMatch.background') ?? mix(bg, accent, 0.3),
    find: get('editor.findMatchHighlightBackground') ?? '#ffb45455', 'find-on': get('editor.findMatchBackground') ?? '#ffb454aa',
    red: legible(get('errorForeground', 'editorError.foreground') ?? '#e5484d', side, 4.5), amber: legible(get('editorWarning.foreground') ?? '#d08700', side, 4.5), green: legible(get('gitDecoration.addedResourceForeground', 'terminal.ansiGreen') ?? '#2da44e', side, 4.5), link: legible(get('textLink.foreground') ?? accent, side, 4.5),
    ...Object.fromEntries(['Black', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White'].flatMap((n) => [[`t-${n.toLowerCase()}`, get(`terminal.ansi${n}`) ?? ''], [`t-bright${n}`, get(`terminal.ansiBright${n}`) ?? '']]).filter(([, v]) => v)),
  }
}

const media = matchMedia('(prefers-color-scheme: dark)')
const systemDark = signal(media.matches)
media.addEventListener('change', () => { systemDark.value = media.matches })

export async function applyTheme(id: string) {
  const info = allThemes().find((t) => t.id === id) ?? builtinThemes[0]
  const t: VsTheme = await info.load!()
  const dark = (t.type ?? info.type) !== 'light'
  const p = palette(t, dark)
  const root = document.documentElement
  for (const [k, v] of Object.entries(p)) root.style.setProperty(`--${k}`, v)
  root.dataset.mode = dark ? 'dark' : 'light'
  root.style.colorScheme = dark ? 'dark' : 'light'
  themeColors.value = p
  isDark.value = dark
  setTokenTheme({ settings: [{ settings: { foreground: p.fg, background: p.bg } }, ...(t.tokenColors ?? t.settings ?? []).filter((r: any) => r.settings)] })
  platform.setTitle?.(document.title, dark, p.act, p['act-fg'])
}
export const wantedTheme = () => {
  const s = settings.value
  if (!s.followSystem) return s.theme
  const cur = allThemes().find((t) => t.id === s.theme)
  if (cur && (cur.type === 'dark') === systemDark.value) return s.theme
  return systemDark.value ? 'ingun-night' : 'ingun-day'
}
export function startThemes() { effect(() => { const id = wantedTheme(); extensionThemes.value; applyTheme(id).catch(fail) }) }
export const setTheme = (id: string) => { set('theme', id); if (settings.value.followSystem) set('followSystem', false) }
