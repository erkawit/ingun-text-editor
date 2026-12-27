/** What the installer's screens may ask of the main process (electron/setup.ts). */
export interface SetupInfo {
  os: 'windows' | 'mac' | 'linux'
  version: string
  thai: boolean
  /** A copy is already there. */
  updating: boolean
  folder: string
  /** The person may choose the folder and who it is for (Windows). */
  choices: boolean
  shortcut: boolean
  everyone: boolean
  /** It can also be used without installing (AppImage). */
  portable: boolean
}
export interface SetupOptions { folder: string; shortcut: boolean; everyone: boolean }
export interface SetupApi {
  info(): Promise<SetupInfo>
  pickFolder(now: string): Promise<string | null>
  install(o: SetupOptions): Promise<void>
  launch(): Promise<void>
  openWithoutInstalling(): Promise<void>
  close(): void
  minimize(): void
  onProgress(cb: (part: number) => void): void
}
declare global { interface Window { setup: SetupApi } }
