import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import '@fontsource-variable/anuphan'
import '@fontsource-variable/jetbrains-mono'
import './setup.css'
import type { SetupInfo } from './api'
import { Icon } from '../ui/icons'
import { Scene } from './scenes'

/** The app's own installer: it introduces the app, then puts it in place. */
type Step = 'welcome' | 'options' | 'working' | 'done' | 'failed'
const ROUND = 5600
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

function Setup({ info }: { info: SetupInfo }) {
  const tr = (th: string, en: string) => (info.thai ? th : en)
  const [step, setStep] = useState<Step>('welcome')
  const [scene, setScene] = useState(0), [t, setT] = useState(still ? 0.72 : 0)
  const [progress, setProgress] = useState(0), [error, setError] = useState('')
  const [folder, setFolder] = useState(info.folder), [shortcut, setShortcut] = useState(info.shortcut), [everyone, setEveryone] = useState(info.everyone)
  const main = useRef<HTMLButtonElement>(null)
  const features: [string, string, string][] = [
    ['file', tr('แก้ได้ทุกไฟล์ ทุกภาษา', 'Every file, every language'), tr('รู้จักกว่า 900 ภาษา พร้อมสีโค้ดและตัวช่วยเขียน', 'Over 900 languages, with colours and code help')],
    ['claude', tr('Claude ช่วยเขียนโค้ด', 'Claude writes code with you'), tr('สั่งเป็นภาษาไทยได้ และดูการแก้ก่อนใช้จริง', 'Ask in your own words, review before it applies')],
    ['plugin', tr('ปลั๊กอินแบบ VS Code', 'VS Code plugins'), tr('ธีม ไอคอน และส่วนเสริมจาก Open VSX', 'Themes, icons and add-ons from Open VSX')],
    ['terminal', tr('เทอร์มินัลในตัว', 'Built-in terminal'), tr('รันไฟล์และคำสั่งโดยไม่ต้องสลับหน้าต่าง', 'Run files and commands without leaving')],
  ]
  useEffect(() => { window.setup.onProgress((v) => setProgress((p) => Math.max(p, v))) }, [])
  useEffect(() => {
    if (still || step === 'done') return
    let id = 0, from = 0
    const tick = (now: number) => { from ||= now; const v = (now - from) / ROUND; if (v >= 1) setScene((s) => (s + 1) % features.length); else { setT(v); id = requestAnimationFrame(tick) } }
    setT(0); id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [scene, step === 'done'])
  useEffect(() => { main.current?.focus() }, [step])

  const install = async () => {
    setStep('working'); setProgress(0)
    try { await window.setup.install({ folder, shortcut, everyone }); setProgress(1); setTimeout(() => setStep('done'), 350) } catch (e) {
      setError((e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); setStep('failed')
    }
  }
  const quietly = (f: () => Promise<void>) => () => { f().catch((e) => { setError((e as Error).message); setStep('failed') }) }
  const go = <button ref={main} class="main" onClick={install}>{info.updating ? tr('อัปเดต', 'Update') : tr('ติดตั้ง', 'Install')}</button>

  return <div class={`setup os-${info.os}`}>
    <div class="drag" />
    <section class="left">
      <header><img src="./mark.png" alt="" /><div><h1>IngUn Text Editor</h1><small>{tr('เวอร์ชัน', 'Version')} {info.version}</small></div></header>
      <p class="lead">{step === 'done' ? tr('ติดตั้งเรียบร้อย เริ่มเขียนได้เลย', 'All set. Enjoy writing.') : tr('เปิดได้ทุกไฟล์ เขียนโค้ดได้ทุกภาษา และมี Claude คอยช่วย', 'A text and code editor that opens any file, with Claude at hand')}</p>
      {step === 'options' ? <div class="options">
        <label for="folder">{tr('ติดตั้งไว้ที่', 'Install in')}</label>
        <div class="where"><input id="folder" value={folder} spellcheck={false} onInput={(e) => setFolder(e.currentTarget.value)} /><button class="quiet" onClick={async () => { const d = await window.setup.pickFolder(folder); if (d) setFolder(d) }}>{tr('เปลี่ยน', 'Change')}</button></div>
        <label class="check"><input type="checkbox" checked={shortcut} onChange={(e) => setShortcut(e.currentTarget.checked)} />{tr('วางทางลัดไว้บนเดสก์ท็อป', 'Put a shortcut on the desktop')}</label>
        <label class="check"><input type="checkbox" checked={everyone} onChange={(e) => setEveryone(e.currentTarget.checked)} />{tr('ติดตั้งให้ทุกคนที่ใช้เครื่องนี้ (ต้องเป็นผู้ดูแลเครื่อง)', 'Install for everyone who uses this computer (needs an administrator)')}</label>
      </div> : <ul>{features.map(([icon, name, what], i) => <li key={icon}><button class={i === scene && step !== 'done' ? 'on' : ''} disabled={step === 'done'} onClick={() => setScene(i)}><Icon name={icon} size={22} /><span><b>{name}</b><small>{what}</small></span></button></li>)}</ul>}
      <footer key={step}>
        {step === 'welcome' && <>{go}{info.choices && <button class="quiet" onClick={() => setStep('options')}>{tr('ตัวเลือก', 'Options')}</button>}{info.portable && <button class="quiet" onClick={quietly(() => window.setup.openWithoutInstalling())}>{tr('เปิดเลยไม่ติดตั้ง', 'Open without installing')}</button>}</>}
        {step === 'options' && <>{go}<button class="quiet" onClick={() => setStep('welcome')}>{tr('กลับ', 'Back')}</button></>}
        {step === 'working' && <div class="work" role="status"><p><b>{tr('กำลังติดตั้ง…', 'Installing…')}</b><span>{Math.round(progress * 100)}%</span></p><div class="bar" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-label={tr('ความคืบหน้า', 'Progress')}><i style={{ width: `${progress * 100}%` }} /></div></div>}
        {step === 'done' && <><button ref={main} class="main" onClick={quietly(() => window.setup.launch())}>{tr('เปิด IngUn Text Editor', 'Open IngUn Text Editor')}</button><button class="quiet" onClick={() => window.setup.close()}>{tr('ปิด', 'Close')}</button></>}
        {step === 'failed' && <><div class="failed" role="alert"><b>{tr('ติดตั้งไม่สำเร็จ', 'The installation did not finish')}</b><small title={error}>{error}</small></div><button ref={main} class="quiet" onClick={install}>{tr('ลองใหม่', 'Try again')}</button></>}
      </footer>
    </section>
    <section class="stage" aria-hidden="true">
      {step === 'done' ? <div class="ready"><img src="./mark.png" alt="" /><h2>{tr('พร้อมใช้งานแล้ว', 'Ready to use')}</h2></div>
        : <div class="mini"><header><img src="./mark.png" alt="" />{features[scene][1]}</header><div class="view" key={scene}><Scene index={scene} t={t} tr={tr} /></div></div>}
    </section>
    {info.os !== 'mac' && <nav><button aria-label={tr('ย่อหน้าต่าง', 'Minimize')} onClick={() => window.setup.minimize()}><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8h10" /></svg></button><button aria-label={tr('ปิด', 'Close')} disabled={step === 'working'} onClick={() => window.setup.close()}><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3.500 3.500l9 9M12.500 3.500l-9 9" /></svg></button></nav>}
  </div>
}

void window.setup.info().then((info) => {
  document.documentElement.lang = info.thai ? 'th' : 'en'
  render(<Setup info={info} />, document.getElementById('app')!)
})
