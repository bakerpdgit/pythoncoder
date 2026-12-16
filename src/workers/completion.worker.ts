/// <reference lib="webworker" />

/**
 * Autocomplete: Jedi in a Pyodide of its own.
 *
 * Never shares a runtime with a program: a run can hold its worker for
 * minutes, and completion must keep answering while it does. Requests are
 * answered one at a time, newest first — a request that is overtaken while it
 * waits is answered with nothing, so fast typing never builds a backlog.
 * See utils/completion.ts for the page's side and the message shapes.
 */

import coderCompleteSource from '../python/coder_complete.py?raw'
import type { CompletionRequest, CompletionWorkerMessage } from '../utils/completion'

const PYODIDE_BASE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.29.3/full'
const PYODIDE_URL = `${PYODIDE_BASE_URL}/pyodide.js`
const PROJECT_ROOT = '/project'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pyodide: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let helper: any = null
let ready: Promise<void> | null = null
/** Paths written under PROJECT_ROOT, so a file that has gone can be removed. */
let projectFiles = new Set<string>()
let pending: CompletionRequest | null = null
let busy = false

const post = (message: CompletionWorkerMessage) => self.postMessage(message)

async function loadRuntime(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scope = self as any
  if (typeof scope.loadPyodide !== 'function') {
    try {
      scope.importScripts(PYODIDE_URL)
    } catch {
      // Module worker (Vite dev): importScripts is not available.
      const mod = await (import(/* @vite-ignore */ PYODIDE_URL) as Promise<{ loadPyodide?: unknown }>)
      if (!scope.loadPyodide && mod?.loadPyodide) scope.loadPyodide = mod.loadPyodide
    }
  }
  if (typeof scope.loadPyodide !== 'function') throw new Error('The Pyodide loader did not initialise.')
  pyodide = await scope.loadPyodide({ indexURL: `${PYODIDE_BASE_URL}/` })
  await pyodide.loadPackage(['jedi'])
  pyodide.FS.mkdirTree(PROJECT_ROOT)
  pyodide.FS.writeFile('/home/pyodide/coder_complete.py', coderCompleteSource)
  pyodide.runPython('import sys\nif "/home/pyodide" not in sys.path: sys.path.insert(0, "/home/pyodide")')
  helper = pyodide.pyimport('coder_complete')
  // Jedi's first answer reads and caches the builtins' stubs, which takes a
  // second or two: pay for it now rather than on the student's first dot.
  helper.complete('[].a\nimport math\nmath.s', `${PROJECT_ROOT}/__warm__.py`, 1, 4, PROJECT_ROOT)
  helper.complete('import math\nmath.s', `${PROJECT_ROOT}/__warm__.py`, 2, 6, PROJECT_ROOT)
}

function syncFiles(files: Record<string, string>) {
  if (!pyodide) return
  const next = new Set<string>()
  for (const [rawPath, text] of Object.entries(files)) {
    const rel = rawPath.replace(/^\/+/, '')
    if (!rel || rel.split('/').some(part => part === '..')) continue
    const path = `${PROJECT_ROOT}/${rel}`
    const dir = path.slice(0, path.lastIndexOf('/'))
    try {
      pyodide.FS.mkdirTree(dir)
      pyodide.FS.writeFile(path, text)
      next.add(path)
    } catch { /* one unwritable file costs only its own completions */ }
  }
  for (const path of projectFiles) {
    if (!next.has(path)) {
      try { pyodide.FS.unlink(path) } catch { /* already gone */ }
    }
  }
  projectFiles = next
}

function answer(request: CompletionRequest) {
  const path = `${PROJECT_ROOT}/${request.path.replace(/^\/+/, '') || 'main.py'}`
  let json = 'null'
  try {
    if (request.kind === 'complete') {
      json = helper.complete(request.code, path, request.line, request.column, PROJECT_ROOT)
    } else if (request.kind === 'describe') {
      json = helper.describe(request.code, path, request.line, request.column, request.name ?? '', PROJECT_ROOT)
    } else {
      json = helper.signatures(request.code, path, request.line, request.column, PROJECT_ROOT)
    }
  } catch {
    json = 'null'
  }
  post({ type: 'result', id: request.id, result: JSON.parse(json) })
}

async function drain() {
  if (busy) return
  busy = true
  try {
    await ready
    while (pending) {
      const request = pending
      pending = null
      answer(request)
      // Let newer messages arrive (and supersede the queue) between answers.
      await new Promise(resolve => setTimeout(resolve, 0))
    }
  } catch {
    // The runtime would not load: every request gets nothing.
    if (pending) post({ type: 'result', id: pending.id, result: null })
    pending = null
  } finally {
    busy = false
  }
}

self.onmessage = (event: MessageEvent) => {
  const data = event.data
  if (!data || typeof data !== 'object') return
  if (data.type === 'init') {
    ready ??= loadRuntime().then(
      () => post({ type: 'ready' }),
      (error: unknown) => {
        post({ type: 'error', message: error instanceof Error ? error.message : String(error) })
        throw error
      },
    )
    ready.catch(() => {})
    return
  }
  if (data.type === 'files') {
    void (ready ?? Promise.resolve()).then(() => syncFiles(data.files ?? {}), () => {})
    return
  }
  if (data.type === 'request') {
    const request = data.request as CompletionRequest
    // Overtaken: the older request gets nothing.
    if (pending) post({ type: 'result', id: pending.id, result: null })
    pending = request
    void drain()
  }
}
