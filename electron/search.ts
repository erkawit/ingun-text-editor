import { parentPort, workerData } from 'node:worker_threads'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { searchFiles, walk } from '../src/platform/walk'

const list = async (p: string) => (await fsp.readdir(p, { withFileTypes: true })).filter((e) => e.isDirectory() || e.isFile()).map((e) => ({ name: e.name, path: path.join(p, e.name), dir: e.isDirectory() }))
const job = workerData
void (job.kind === 'files' ? walk(list, job.root, job.limit) : searchFiles(list, (p) => fsp.readFile(p), job.root, job.o)).then((r) => parentPort!.postMessage(r))
