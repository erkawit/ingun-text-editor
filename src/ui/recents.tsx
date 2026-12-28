import { platform } from '../platform'
import { fail, recent } from '../state'
import { open, openFolder } from '../files'
import { FileIcon } from './fileicon'

/** Files and folders opened lately. One that can no longer be opened leaves the list. */
export function Recents({ max }: { max: number }) {
  return <div class="list recents">{recent.value.slice(0, max).map((r) => <button key={r.path} title={r.path} onClick={() => (r.dir ? openFolder(r) : open(r).then(() => {})).catch((e) => { recent.value = recent.peek().filter((x) => x !== r); fail(e) })}><FileIcon name={r.name} dir={r.dir} /><span>{r.name}</span>{platform.kind !== 'android' && <small>{r.path}</small>}</button>)}</div>
}
