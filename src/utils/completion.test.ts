import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { CompletionClient, completionKindName, isMethodContext } from './completion'

describe('completionKindName', () => {
  it.each([
    ['module', 'Module'], ['class', 'Class'], ['function', 'Function'], ['instance', 'Variable'],
    ['keyword', 'Keyword'], ['property', 'Property'], ['path', 'File'], ['something new', 'Text'],
  ])('maps %s to %s', (jedi, monaco) => {
    expect(completionKindName(jedi)).toBe(monaco)
  })
})

describe('isMethodContext', () => {
  it('is a method after a dot', () => {
    expect(isMethodContext('z.app')).toBe(true)
    expect(isMethodContext('    z.')).toBe(true)
    expect(isMethodContext('pri')).toBe(false)
  })
})

/** A worker double that answers what it is told to, when it is told to. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: (() => void) | null = null
  sent: unknown[] = []
  terminated = false
  postMessage(message: unknown) { this.sent.push(message) }
  terminate() { this.terminated = true }
  reply(data: unknown) { this.onmessage?.({ data } as MessageEvent) }
}

describe('CompletionClient', () => {
  const make = () => {
    const worker = new FakeWorker()
    const client = new CompletionClient(() => worker as unknown as Worker)
    return { worker, client }
  }

  it('answers nothing before it has been started', async () => {
    const { client } = make()
    expect(await client.request({ kind: 'complete', path: 'main.py', code: '', line: 1, column: 0 })).toBeNull()
  })

  it('sends init, then files only when they change', () => {
    const { worker, client } = make()
    client.setFiles({ '/a.py': 'x = 1' })
    client.start()
    expect(worker.sent).toEqual([{ type: 'init' }, { type: 'files', files: { '/a.py': 'x = 1' } }])
    client.setFiles({ '/a.py': 'x = 1' })
    expect(worker.sent).toHaveLength(2)
    client.setFiles({ '/a.py': 'x = 2' })
    expect(worker.sent).toHaveLength(3)
  })

  it('matches answers to requests by id and becomes ready', async () => {
    const { worker, client } = make()
    client.start()
    worker.reply({ type: 'ready' })
    expect(client.isReady).toBe(true)
    const first = client.request({ kind: 'complete', path: 'main.py', code: 'z.', line: 1, column: 2 })
    const second = client.request({ kind: 'complete', path: 'main.py', code: 'z.a', line: 1, column: 3 })
    const ids = worker.sent.slice(1).map(m => (m as { request: { id: number } }).request.id)
    worker.reply({ type: 'result', id: ids[1], result: [{ name: 'append', kind: 'function', typed: 1 }] })
    worker.reply({ type: 'result', id: ids[0], result: null })
    expect(await second).toEqual([{ name: 'append', kind: 'function', typed: 1 }])
    expect(await first).toBeNull()
  })

  it('gives up on a request that is never answered', async () => {
    vi.useFakeTimers()
    try {
      const { client } = make()
      client.start()
      const pending = client.request({ kind: 'complete', path: 'main.py', code: '', line: 1, column: 0 })
      vi.advanceTimersByTime(10_000)
      expect(await pending).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('a worker that fails is gone for good, and answers nothing', async () => {
    const { worker, client } = make()
    client.start()
    worker.reply({ type: 'error', message: 'no jedi' })
    expect(worker.terminated).toBe(true)
    client.start()
    expect(await client.request({ kind: 'complete', path: 'main.py', code: '', line: 1, column: 0 })).toBeNull()
  })
})

// coder_complete.py under native Python with Jedi, as the worker runs it.
const helperDir = resolve(__dirname, '../python')
const jediAvailable = spawnSync('python', ['-c', 'import jedi'], { encoding: 'utf8' }).status === 0
const project = jediAvailable ? mkdtempSync(join(tmpdir(), 'coder-complete-')) : ''
if (jediAvailable) writeFileSync(join(project, 'helper.py'), 'def greet(name):\n    """Say hello."""\n    return name\n')
afterAll(() => { if (project) rmSync(project, { recursive: true, force: true }) })

function ask(fn: 'complete' | 'describe' | 'signatures', code: string, line: number, column: number, name?: string): unknown {
  const args = [JSON.stringify(code), JSON.stringify(join(project, 'main.py')), line, column]
  if (name !== undefined) args.push(JSON.stringify(name))
  const script = `import sys\nsys.path.insert(0, ${JSON.stringify(helperDir)})\nimport coder_complete\n` +
    `print(coder_complete.${fn}(${args.join(', ')}, root=${JSON.stringify(project)}))\n`
  const result = spawnSync('python', ['-c', script], { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(result.stderr)
  return JSON.parse(result.stdout)
}
const names = (found: unknown) => (found as { name: string }[]).map(item => item.name)

describe.skipIf(!jediAvailable)('coder_complete.py (needs jedi on python: pip install jedi)', () => {
  it('offers a list\'s methods', () => {
    const found = ask('complete', 'z = []\nz.app', 2, 5) as { name: string; typed: number }[]
    expect(names(found)).toContain('append')
    expect(found.find(item => item.name === 'append')?.typed).toBe(3)
  }, 30_000)

  it('offers a module\'s functions', () => {
    expect(names(ask('complete', 'import math\nmath.sq', 2, 7))).toContain('sqrt')
  }, 30_000)

  it('knows the student\'s own modules', () => {
    expect(names(ask('complete', 'import helper\nhelper.gr', 2, 9))).toEqual(['greet'])
  }, 30_000)

  it('leaves private names out until one is started', () => {
    expect(names(ask('complete', 'z = []\nz.', 2, 2)).some(name => name.startsWith('_'))).toBe(false)
    expect(names(ask('complete', 'z = []\nz.__le', 2, 6))).toContain('__len__')
  }, 30_000)

  it('describes a completion', () => {
    const described = ask('describe', 'z = []\nz.app', 2, 5, 'append') as { detail: string; doc: string }
    expect(described.detail).toContain('append(')
    expect(described.doc.length).toBeGreaterThan(0)
  }, 30_000)

  it('gives the call being typed and which argument', () => {
    const found = ask('signatures', 'def area(width, height):\n    pass\narea(3, ', 3, 8) as { signatures: { label: string }[]; param: number }
    expect(found.signatures[0].label).toContain('area(width, height)')
    expect(found.param).toBe(1)
  }, 30_000)

  it('answers broken code with nothing rather than an error', () => {
    expect(ask('complete', 'def (:\n  x.', 2, 4)).toEqual([])
  }, 30_000)
})
