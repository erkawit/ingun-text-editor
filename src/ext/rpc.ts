/** Request/response over any message pipe, the same on both ends. */
export type Handlers = Record<string, (...a: any[]) => any>
export class Rpc {
  private next = 1
  private waiting = new Map<number, { ok: (v: any) => void; no: (e: Error) => void }>()
  constructor(private send: (m: unknown) => void, public handlers: Handlers) {}
  call(m: string, ...a: unknown[]): Promise<any> {
    const id = this.next++
    return new Promise((ok, no) => { this.waiting.set(id, { ok, no }); this.send({ id, m, a }) })
  }
  tell(m: string, ...a: unknown[]) { this.send({ m, a }) }
  async receive(msg: any) {
    if (msg.r !== undefined) {
      const w = this.waiting.get(msg.r)
      this.waiting.delete(msg.r)
      if (msg.e !== undefined) w?.no(new Error(msg.e)); else w?.ok(msg.v)
      return
    }
    try {
      const h = this.handlers[msg.m]
      if (!h) throw new Error(`No handler for ${msg.m}`)
      const v = await h(...msg.a)
      if (msg.id) this.send({ r: msg.id, v })
    } catch (e: any) {
      if (msg.id) this.send({ r: msg.id, e: String(e?.message ?? e) })
      else console.error(msg.m, e)
    }
  }
  closeAll(why: string) { for (const w of this.waiting.values()) w.no(new Error(why)); this.waiting.clear() }
}
