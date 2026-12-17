import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BookChallenge, BookManifest } from '../types'
import {
  assembleCode, gradeParsons, parseParsonsSource, parsonsSummary,
  type ParsonsArrangement, type ParsonsBlock, type ParsonsIndentMode, type ParsonsProblem,
} from './parsons'

// The shipped Parsons GCSE books (ParsonsGCSE1/, …): every puzzle's answer must
// run under native Python on the sample inputs in the book's checks.json, and
// must be the *only* answer: moving any one line elsewhere in its block,
// re-indenting one (where the student sets indentation), or putting a
// distractor in place of an answer line must change what the program prints on
// those inputs — or break it. A puzzle with two correct orders is marked wrong
// for a program that works, which is the one thing a Parsons puzzle must never
// do. (A distractor merely *added* is not checked: an assignment placed before
// the real one is overwritten and changes nothing, and the grader already says
// "too many code fragments" for it.)
//
// Everything must also stay inside the Edexcel GCSE Programming Language Subset.

const ROOT = resolve(__dirname, '../..')
const BOOKS = readdirSync(ROOT).filter(name => /^ParsonsGCSE\d+$/.test(name)).sort()
const pythonAvailable = spawnSync('python', ['--version']).status === 0

interface Check { file: string; indent: ParsonsIndentMode; inputs: string[][]; files?: string[] }

// Book 3's turtle, drawn as a list of lines and fills rather than on screen.
const FAKE_TURTLE = readFileSync(resolve(__dirname, '../../scripts/parsons_gcse_turtle.py'), 'utf8')

// Runs each program on each input list. input() echoes nothing (the transcript
// is not what is compared); running out of input, an error, or more than
// 200,000 traced lines (an endless loop) each give a distinct result. Each run
// also has: random seeded by which input list it is; time.sleep() written into
// the output as a pause (where a program waits is something the student sees);
// the puzzle's data files in a fresh working directory, every file there
// afterwards added to the result; and what the turtle drew, as lines and fills.
const HARNESS = String.raw`
import gc, io, json, os, random, shutil, sys, tempfile, time, types
job = json.load(sys.stdin)
turtle = types.ModuleType("turtle")
exec(job["turtle"], turtle.__dict__)
sys.modules["turtle"] = turtle

class Limit(Exception):
    pass

def run(program, inputs, number):
    feed = list(inputs)
    out = io.StringIO()
    count = [0]
    turtle.clear_drawing()
    random.seed(1000 + number)
    time.sleep = lambda seconds: out.write("[pause " + str(seconds) + "]\n")
    work = tempfile.mkdtemp()
    for name, text in job["files"].items():
        with open(os.path.join(work, name), "w", newline="") as f:
            f.write(text)
    home = os.getcwd()
    os.chdir(work)
    scope = {"input": fake_input_for(feed, out), "__name__": "__main__"}
    def tracer(frame, event, arg):
        if event == "line":
            count[0] += 1
            if count[0] > 200000:
                raise Limit()
        return tracer
    real = sys.stdout
    sys.stdout = out
    try:
        code = compile(program, "puzzle.py", "exec")
        sys.settrace(tracer)
        exec(code, scope)
        result = "OK " + out.getvalue()
    except BaseException as e:
        result = "ERR " + type(e).__name__ + " " + out.getvalue()
    finally:
        sys.settrace(None)
        sys.stdout = real
    # Read before the program's variables go: a file it never closed has not
    # been written yet.
    for name in sorted(os.listdir(work)):
        with open(os.path.join(work, name), newline="") as f:
            result += " FILE " + name + ":" + f.read()
    drawn = turtle.drawing()
    if drawn:
        result += " DRAWING " + repr(drawn)
    scope.clear()
    gc.collect()
    os.chdir(home)
    shutil.rmtree(work, ignore_errors=True)
    if feed:
        result += " LEFTOVER"
    return result

def fake_input_for(feed, out):
    def fake_input(prompt=""):
        out.write(prompt)
        if not feed:
            raise EOFError("out of input")
        return feed.pop(0)
    return fake_input

print(json.dumps([[run(p, i, n) for n, i in enumerate(job["inputs"])] for p in job["programs"]]))
`

function runPrograms(programs: string[], inputs: string[][], files: Record<string, string>): string[][] {
  const result = spawnSync('python', ['-I', '-c', HARNESS], {
    input: JSON.stringify({ programs, inputs, files, turtle: FAKE_TURTLE }), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  })
  if (result.status !== 0) throw new Error(result.stderr)
  return JSON.parse(result.stdout) as string[][]
}

interface Variant { what: string; arrangement: ParsonsArrangement }

function solved(problem: ParsonsProblem): ParsonsArrangement {
  const blocks: ParsonsArrangement['blocks'] = {}
  for (const block of problem.blocks) {
    const distractors = block.pool.filter(l => l.distractor).map(l => l.id)
    blocks[block.id] = {
      order: [...block.solution.map(l => l.id), ...distractors],
      removed: distractors,
      indents: Object.fromEntries(block.solution.map(l => [l.id, l.indent])),
    }
  }
  return { v: 2, blocks }
}

function withBlock(base: ParsonsArrangement, block: ParsonsBlock, order: string[], removed: string[],
  indents: Record<string, number>): ParsonsArrangement {
  return { v: 2, blocks: { ...base.blocks, [block.id]: { order, removed, indents } } }
}

/** Every arrangement one step away from the answer. */
function nearMisses(problem: ParsonsProblem): Variant[] {
  const base = solved(problem)
  const student = problem.indentMode === 'student'
  const variants: Variant[] = []
  for (const block of problem.blocks) {
    const answer = block.solution.map(l => l.id)
    const indents = base.blocks[block.id].indents
    const distractors = block.pool.filter(l => l.distractor)
    const removed = distractors.map(l => l.id)
    const code = new Map(block.pool.map(l => [l.id, l.code]))
    const label = (id: string) => `"${code.get(id)}"`
    for (let i = 0; i < answer.length; i++) {
      for (let j = 0; j < answer.length; j++) {
        if (i === j) continue
        const order = [...answer]
        const [moved] = order.splice(i, 1)
        order.splice(j, 0, moved)
        if (order.every((id, k) => code.get(id) === code.get(answer[k]))) continue
        variants.push({ what: `move ${label(moved)} to position ${j + 1}`,
          arrangement: withBlock(base, block, [...order, ...removed], removed, indents) })
      }
      if (student) {
        for (const delta of [-1, 1]) {
          const level = indents[answer[i]] + delta
          if (level < 0) continue
          variants.push({ what: `indent ${label(answer[i])} to level ${level}`,
            arrangement: withBlock(base, block, [...answer, ...removed], removed, { ...indents, [answer[i]]: level }) })
        }
      }
    }
    for (const d of distractors) {
      const others = removed.filter(id => id !== d.id)
      for (let i = 0; i < answer.length; i++) {
        const levels = student ? [indents[answer[i]]] : [d.indent]
        for (const level of levels) {
          const order = [...answer]
          order.splice(i, 1, d.id)
          variants.push({ what: `${label(d.id)} in place of ${label(answer[i])}`,
            arrangement: withBlock(base, block, [...order, answer[i], ...others], [answer[i], ...others],
              { ...indents, [d.id]: level }) })
        }
      }
    }
  }
  return variants
}

// Constructs outside the PLS. Each pattern is checked against the answer code
// with string literals blanked out, so a prompt mentioning "in" is fine.
const NOT_IN_PLS: Array<[RegExp, string]> = [
  [/\bf"|\bf'/, 'f-string'],
  [/\b(break|continue|lambda|try|except|with|global|pass)\b/, 'keyword outside the PLS'],
  [/\b(?:[-+*/%]|\/\/|\*\*)=/, 'compound assignment'],
  [/\bif\b[^:]*\bin\b|\bwhile\b[^:]*\bin\b|\bnot in\b/, '"in" used as a test'],
  [/\[\s*-\s*\d/, 'negative index'],
  [/\b(max|min|sum|sorted|abs|enumerate|zip|map|filter|any|all|type|isinstance)\(/, 'built-in outside the PLS'],
  [/\.(pop|remove|sort|reverse|join|count|startswith|endswith|title|capitalize|isnumeric|append_|extend)\(/, 'method outside the PLS'],
  [/\bfor\s+_\b/, 'identifier must start with a letter'],
]

const blankStrings = (line: string) => line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""')

function printTakesOneItem(line: string): boolean {
  const at = line.indexOf('print(')
  if (at === -1) return true
  let depth = 0
  for (const ch of line.slice(at + 6)) {
    if (ch === '(' || ch === '[') depth++
    else if (ch === ')' || ch === ']') { if (depth === 0) return true; depth-- }
    else if (ch === ',' && depth === 0) return false
  }
  return true
}

describe.each(BOOKS)('%s', bookName => {
  const bookDir = resolve(ROOT, bookName)
  const root = JSON.parse(readFileSync(resolve(bookDir, 'book.json'), 'utf8')) as BookManifest
  const checks = JSON.parse(readFileSync(resolve(bookDir, 'checks.json'), 'utf8')) as Record<string, Check>
  const puzzles: Array<{ id: string; name: string; dir: string; challenge: BookChallenge }> = []
  for (const child of root.children) {
    const link = (child as { bookLink?: string }).bookLink
    if (!link) continue
    const sub = JSON.parse(readFileSync(resolve(bookDir, link), 'utf8')) as BookManifest
    for (const challenge of sub.children as BookChallenge[]) {
      puzzles.push({ id: challenge.id, name: `${sub.name} › ${challenge.name}`, dir: dirname(resolve(bookDir, link)), challenge })
    }
  }

  it('has unique ids, every file, and a check for every puzzle', () => {
    const ids = [root.id, ...root.children.map(c => c.id), ...puzzles.map(p => p.id)]
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of puzzles) {
      expect(p.challenge.typ, p.name).toBe('parsons')
      expect(existsSync(resolve(p.dir, p.challenge.guide!)), p.name).toBe(true)
      expect(existsSync(resolve(p.dir, p.challenge.py!)), p.name).toBe(true)
      expect(checks[p.id], p.name).toBeDefined()
      expect(checks[p.id].indent, p.name).toBe(p.challenge.parsons?.indent ?? 'student')
    }
    expect(Object.keys(checks).sort()).toEqual(puzzles.map(p => p.id).sort())
  })

  it.each(puzzles.map(p => [p.name, p] as const))('%s: parses cleanly and stays inside the PLS', (_name, p) => {
    const source = readFileSync(resolve(p.dir, p.challenge.py!), 'utf8')
    const problem = parseParsonsSource(source, { indent: p.challenge.parsons?.indent })
    expect(problem.blocks.length).toBeGreaterThan(0)
    expect(parsonsSummary(problem).warnings, parsonsSummary(problem).warnings.join(' | ')).toEqual([])
    expect(gradeParsons(problem, solved(problem)).success).toBe(true)
    for (const line of source.split('\n')) {
      const code = blankStrings(line.replace(/\s*#.*$/, ''))
      for (const [pattern, why] of NOT_IN_PLS) expect(pattern.test(code), `${why}: ${line}`).toBe(false)
      expect(printTakesOneItem(code), `print() with more than one item: ${line}`).toBe(true)
    }
  })

  it.skipIf(!pythonAvailable).each(puzzles.map(p => [p.name, p] as const))(
    '%s: the answer runs, and is the only answer', (_name, p) => {
      const check = checks[p.id]
      const source = readFileSync(resolve(p.dir, p.challenge.py!), 'utf8')
      const problem = parseParsonsSource(source, { indent: p.challenge.parsons?.indent })
      const answer = assembleCode(problem, solved(problem)).code
      // An arrangement the grader accepts anyway (a lone line indented deeper
      // still has the same structure) is not a second answer.
      const variants = nearMisses(problem).filter(v => !gradeParsons(problem, v.arrangement).success)
      const [expected, ...results] = runPrograms([answer, ...variants.map(v => assembleCode(problem, v.arrangement).code)],
        check.inputs, Object.fromEntries((check.files ?? []).map(name => [name, readFileSync(resolve(p.dir, name), 'utf8')])))
      for (const r of expected) expect(r.startsWith('OK ') && !r.endsWith('LEFTOVER'), r).toBe(true)
      const same = variants.filter((_v, i) => results[i].every((r, k) => r === expected[k])).map(v => v.what)
      expect(same, 'these also work, so the puzzle has more than one answer: ' + same.join(' | ')).toEqual([])
    }, 60_000)
})
