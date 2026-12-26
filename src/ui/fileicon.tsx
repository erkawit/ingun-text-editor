import { effect, signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { detectLanguage } from '../editor/languages'
import { platform } from '../platform'
import { settings } from '../state'
import { extUrl, iconThemes } from '../ext/manager'
import { parseJsonc } from '../ext/jsonc'
import { isDark } from '../themes'

interface Defs { ext: string; dir: string; def: any; light: any }
const theme = signal<Defs | null>(null)
effect(() => {
  const t = iconThemes.value.find((x) => x.id === settings.value.iconTheme)
  if (!t) { theme.value = null; return }
  void platform.extRead(t.ext, t.path.replace(/^\.\//, '')).then((b) => { if (b) { const def = parseJsonc(new TextDecoder().decode(b)); theme.value = { ext: t.ext, dir: t.path.replace(/^\.\//, '').replace(/[^/]*$/, ''), def, light: def.light ?? {} } } })
})
function pathFor(t: Defs, name: string, dir: boolean, open: boolean): string | undefined {
  const n = name.toLowerCase(), layers = isDark.value ? [t.def] : [t.light, t.def]
  for (const d of layers) {
    let k: string | undefined
    if (dir) k = (open ? d.folderNamesExpanded?.[n] : d.folderNames?.[n]) ?? (d === t.def ? (open ? d.folderExpanded : d.folder) : undefined)
    else {
      k = d.fileNames?.[n]
      for (let i = n.indexOf('.'); !k && i >= 0; i = n.indexOf('.', i + 1)) k = d.fileExtensions?.[n.slice(i + 1)]
      k ??= d.languageIds?.[detectLanguage(name).id] ?? (d === t.def ? d.file : undefined)
    }
    const p = k && t.def.iconDefinitions?.[k]?.iconPath
    if (p) return t.dir + p
  }
}
export function FileIcon({ name, dir = false, open = false }: { name: string; dir?: boolean; open?: boolean }) {
  const t = theme.value, p = t ? pathFor(t, name, dir, open) : undefined
  const [url, setUrl] = useState<string>()
  useEffect(() => { let on = true; setUrl(undefined); if (t && p) void extUrl(t.ext, p).then((u) => { if (on) setUrl(u) }); return () => { on = false } }, [t, p])
  if (url) return <img class="ficon" src={url} alt="" width={16} height={16} />
  if (dir) return <svg class="ficon folder" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={open ? 'M1.500 13V3.500A1 1 0 0 1 2.500 2.500H6L7.500 4.500H13a1 1 0 0 1 1 1V7H4.500zM4.800 7.800h10.700L13.500 13.500H2.600z' : 'M1.500 3.500a1 1 0 0 1 1-1H6L7.500 4.500h6a1 1 0 0 1 1 1V12.500a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z'} /></svg>
  const l = detectLanguage(name)
  return <svg class="ficon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path class="sheet" d="M3 1.500h6.500L13 5v9.500H3z" /><rect x="5" y="7" width="6" height="1.600" rx=".8" fill={l.color ?? 'currentColor'} /><rect x="5" y="10" width="4" height="1.600" rx=".8" fill={l.color ?? 'currentColor'} /></svg>
}
