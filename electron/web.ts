import { net, protocol } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const WEB = path.join(__dirname, '../web')
/** Serves the built pages as app://ingun/… */
export function serveWeb() {
  protocol.handle('app', async (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname)
    const file = path.normalize(path.join(WEB, rel === '/' ? 'index.html' : rel))
    if (file !== WEB && !file.startsWith(WEB + path.sep)) return new Response('', { status: 403 })
    return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('', { status: 404 }))
  })
}
