/**
 * Autocomplete for the Python editor: the page's side of the completion worker.
 *
 * Jedi (shipped by Pyodide) runs in `workers/completion.worker.ts`, a worker
 * of its own, started the first time the student types or focuses the editor.
 * Each request carries the editor's live text; the filesystem's other `.py`
 * files are sent separately when they change, so `import helper` completes.
 * Until Jedi is ready, and whenever it is switched off, the providers answer
 * nothing and Monaco's own word-based suggestions are what the student sees.
 */

import type { Monaco } from '@monaco-editor/react'
import type { editor as MonacoEditor, languages, IDisposable, CancellationToken, Position } from 'monaco-editor'

export type CompletionRequestKind = 'complete' | 'describe' | 'signatures'

export interface CompletionRequest {
  id: number
  kind: CompletionRequestKind
  path: string
  code: string
  /** 1-based, as Monaco and Jedi both count lines. */
  line: number
  /** 0-based (Jedi's), i.e. Monaco's column - 1. */
  column: number
  /** For 'describe': which completion. */
  name?: string
}

export type CompletionWorkerMessage =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'result'; id: number; result: unknown }

export interface JediCompletion { name: string; kind: string; typed: number }
export interface JediDescription { detail: string; doc: string }
export interface JediSignatures {
  signatures: { label: string; params: string[]; doc: string }[]
  param: number
}

/** Jedi's `Completion.type` → Monaco's CompletionItemKind (by name, so it is testable without Monaco). */
export function completionKindName(jediType: string): keyof typeof languages.CompletionItemKind {
  switch (jediType) {
    case 'module': return 'Module'
    case 'class': return 'Class'
    case 'instance': return 'Variable'
    case 'function': return 'Function'
    case 'param': return 'Variable'
    case 'path': return 'File'
    case 'keyword': return 'Keyword'
    case 'property': return 'Property'
    case 'statement': return 'Variable'
    default: return 'Text'
  }
}

/** Methods read as methods: a function reached through a dot. */
export function isMethodContext(lineBeforeCursor: string): boolean {
  return /\.\s*[A-Za-z_]\w*$|\.\s*$/.test(lineBeforeCursor)
}

const FIRST_REQUEST_TIMEOUT_MS = 8000
const REQUEST_TIMEOUT_MS = 2000

export class CompletionClient {
  private worker: Worker | null = null
  private ready = false
  private dead = false
  private nextId = 1
  private waiting = new Map<number, { resolve: (value: unknown) => void; timer: ReturnType<typeof setTimeout> }>()
  private lastFiles: string | null = null
  private answered = false

  constructor(private readonly startWorker: () => Worker) {}

  get isReady(): boolean { return this.ready }

  /** Start the worker if it is not running (cheap to call on every keystroke). */
  start(): void {
    if (this.worker || this.dead) return
    let worker: Worker
    try {
      worker = this.startWorker()
    } catch {
      this.dead = true
      return
    }
    this.worker = worker
    worker.onmessage = (event: MessageEvent<CompletionWorkerMessage>) => this.receive(event.data)
    worker.onerror = () => this.fail()
    worker.postMessage({ type: 'init' })
    if (this.lastFiles !== null) worker.postMessage({ type: 'files', files: JSON.parse(this.lastFiles) })
  }

  /** The filesystem's Python files, path → text. Sent only when they have changed. */
  setFiles(files: Record<string, string>): void {
    const key = JSON.stringify(files)
    if (key === this.lastFiles) return
    this.lastFiles = key
    this.worker?.postMessage({ type: 'files', files })
  }

  request<T>(request: Omit<CompletionRequest, 'id'>): Promise<T | null> {
    if (!this.worker || this.dead) return Promise.resolve(null)
    const id = this.nextId++
    return new Promise<T | null>(resolve => {
      const timer = setTimeout(() => {
        this.waiting.delete(id)
        resolve(null)
      }, this.answered ? REQUEST_TIMEOUT_MS : FIRST_REQUEST_TIMEOUT_MS)
      this.waiting.set(id, { resolve: value => resolve(value as T | null), timer })
      this.worker!.postMessage({ type: 'request', request: { ...request, id } })
    })
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.ready = false
    for (const { resolve, timer } of this.waiting.values()) { clearTimeout(timer); resolve(null) }
    this.waiting.clear()
  }

  private receive(message: CompletionWorkerMessage) {
    if (!message) return
    if (message.type === 'ready') { this.ready = true; return }
    if (message.type === 'error') { this.fail(); return }
    if (message.type === 'result') {
      const entry = this.waiting.get(message.id)
      if (!entry) return
      this.waiting.delete(message.id)
      clearTimeout(entry.timer)
      this.answered = true
      entry.resolve(message.result)
    }
  }

  /** A worker that cannot start or load Jedi: autocomplete is simply absent. */
  private fail() {
    this.dead = true
    this.dispose()
  }
}

export interface PythonCompletionOptions {
  /** Read each time: null until the worker has been started. */
  client: () => CompletionClient | null
  /** Read each time: the setting, and whether this editor is one a student types in. */
  enabled: () => boolean
  /** The open file's path in its filesystem (so relative imports resolve). */
  path: () => string
}

/**
 * Register Jedi as the Python completion and signature-help provider of one
 * Monaco instance. Returns what undoes it.
 */
export function registerPythonCompletion(monaco: Monaco, options: PythonCompletionOptions): IDisposable {
  const { enabled, path } = options
  const ready = () => (enabled() ? options.client() : null)?.isReady ? options.client() : null

  const where = (model: MonacoEditor.ITextModel, position: Position) => ({
    path: path(),
    code: model.getValue(),
    line: position.lineNumber,
    column: position.column - 1,
  })

  const completion = monaco.languages.registerCompletionItemProvider('python', {
    triggerCharacters: ['.'],
    provideCompletionItems: async (model: MonacoEditor.ITextModel, position: Position, _context: languages.CompletionContext, token: CancellationToken) => {
      const client = ready()
      if (!client) return { suggestions: [] }
      const at = where(model, position)
      const found = await client.request<JediCompletion[]>({ kind: 'complete', ...at })
      if (!found || token.isCancellationRequested) return { suggestions: [] }
      const lineBefore = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
      const method = isMethodContext(lineBefore)
      const suggestions: languages.CompletionItem[] = found.map((item, index) => {
        const start = Math.max(1, position.column - item.typed)
        let kind = monaco.languages.CompletionItemKind[completionKindName(item.kind)]
        if (method && item.kind === 'function') kind = monaco.languages.CompletionItemKind.Method
        return {
          label: item.name,
          kind,
          insertText: item.name,
          // Jedi's order is its ranking; keep it, private names last.
          sortText: `${item.name.startsWith('_') ? '1' : '0'}${String(index).padStart(4, '0')}`,
          range: new monaco.Range(position.lineNumber, start, position.lineNumber, position.column),
          // Carried to resolveCompletionItem, which asks for the docs only
          // for the item the student is looking at.
          ...( { coderAt: at } as object),
        } as languages.CompletionItem
      })
      return { suggestions }
    },
    resolveCompletionItem: async (item: languages.CompletionItem, token: CancellationToken) => {
      const at = (item as unknown as { coderAt?: ReturnType<typeof where> }).coderAt
      const client = ready()
      if (!at || !client) return item
      const name = typeof item.label === 'string' ? item.label : item.label.label
      const described = await client.request<JediDescription>({ kind: 'describe', ...at, name })
      if (!described || token.isCancellationRequested) return item
      return {
        ...item,
        detail: described.detail || undefined,
        documentation: described.doc ? { value: described.doc } : undefined,
      }
    },
  })

  const signatures = monaco.languages.registerSignatureHelpProvider('python', {
    signatureHelpTriggerCharacters: ['(', ','],
    signatureHelpRetriggerCharacters: [','],
    provideSignatureHelp: async (model: MonacoEditor.ITextModel, position: Position, token: CancellationToken) => {
      const client = ready()
      if (!client) return null
      const found = await client.request<JediSignatures>({ kind: 'signatures', ...where(model, position) })
      if (!found || token.isCancellationRequested || !found.signatures.length) return null
      return {
        value: {
          signatures: found.signatures.map(sig => ({
            label: sig.label,
            documentation: sig.doc ? { value: sig.doc } : undefined,
            parameters: sig.params.map(param => ({ label: param })),
          })),
          activeSignature: 0,
          activeParameter: Math.max(0, found.param),
        },
        dispose: () => {},
      }
    },
  })

  return { dispose: () => { completion.dispose(); signatures.dispose() } }
}
