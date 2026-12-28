/** Everything the interface needs from the machine it runs on. Paths are opaque: a real path
 *  on desktop, a content:// address on Android, a made-up path in the browser preview. */
export interface Entry { name: string; path: string; dir: boolean }
export interface Stat { size: number; mtime: number; dir: boolean }
export interface SearchHit { path: string; rel: string; line: number; text: string; start: number; end: number }
export interface SearchOptions { query: string; regex: boolean; caseSensitive: boolean; word: boolean; include?: string; limit: number }
export interface FetchResult { status: number; bytes: Uint8Array; headers: Record<string, string> }
export interface ExecResult { code: number | null; output: string; timedOut: boolean }
export type UpdateState =
  | { state: 'idle' | 'checking' | 'latest' }
  | { state: 'available'; version: string; notes?: string; manual?: string }
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string }

export interface Terminal {
  write(data: string): void
  resize(cols: number, rows: number): void
  kill(): void
  onData(cb: (data: string) => void): void
  onExit(cb: () => void): void
}
/** A two-way message pipe: extension host or language server. */
export interface Pipe { send(msg: unknown): void; onMessage(cb: (msg: any) => void): void; onClose(cb: (why?: string) => void): void; close(): void }

export interface Platform {
  kind: 'electron' | 'android' | 'web'
  os: 'windows' | 'mac' | 'linux' | 'android' | 'web'
  version: string
  caps: { terminal: boolean; exec: boolean; lsp: boolean; nodeExtensions: boolean; reveal: boolean; updates: boolean }

  pickFiles(): Promise<Entry[]>
  pickFolder(): Promise<Entry | null>
  pickSave(name: string): Promise<Entry | null>
  read(path: string): Promise<Uint8Array>
  write(path: string, data: Uint8Array): Promise<void>
  stat(path: string): Promise<Stat | null>
  list(path: string): Promise<Entry[]>
  create(dir: string, name: string, isDir: boolean): Promise<string>
  rename(path: string, name: string): Promise<string>
  remove(path: string): Promise<void>
  /** Finds a relative path under root, refusing to leave it. With create, missing folders and the file are made. */
  resolve(root: string, rel: string, create?: boolean): Promise<string | null>
  search(root: string, o: SearchOptions): Promise<SearchHit[]>
  files(root: string, limit: number): Promise<{ path: string; rel: string }[]>
  watch(root: string, cb: () => void): () => void

  /** total is 0 when the server does not say how much there is. */
  fetch(url: string, onProgress?: (got: number, total: number) => void): Promise<FetchResult>
  secretGet(key: string): Promise<string | null>
  secretSet(key: string, value: string | null): Promise<void>
  openExternal(url: string): void
  reveal(path: string): void

  exec(command: string, cwd: string | null, timeoutMs: number): Promise<ExecResult>
  terminal(cwd: string | null, cols: number, rows: number, command?: string): Promise<Terminal>
  lspServers(): Promise<string[]>
  lsp(server: string, root: string | null): Promise<Pipe>

  extInstall(id: string, files: Record<string, Uint8Array>, onProgress?: (done: number, total: number) => void): Promise<void>
  extRemove(id: string): Promise<void>
  extList(): Promise<string[]>
  extRead(id: string, rel: string): Promise<Uint8Array | null>
  extHost(): Promise<Pipe>

  updateCheck(manual: boolean): void
  updateInstall(): void
  onUpdate(cb: (s: UpdateState) => void): void

  /** Files handed over by the system: "Open with", a double click, a command line argument. */
  onOpen(cb: (entries: Entry[]) => void): void
  /** Android back button. Return false to let the app close. */
  onBack?(cb: () => boolean): void
  setTitle?(title: string, dark: boolean, bg: string, fg: string): void
}
