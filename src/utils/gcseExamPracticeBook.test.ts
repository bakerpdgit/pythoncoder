import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BookChallenge, BookManifest, BookTestCase, TesterRunOutput } from '../types'
import { evaluateAll } from './testMatcher'
import { normalizeTestInputs } from './testInputs'
import { plsProblems } from './pls.harness'

// The shipped GCSE Exam Practice book (GCSEExamPractice/), brought over from
// Python Sponge's activities. Under native Python, the way the tester runs a
// Submit, every task must pass with its solution (cNN_sol.py, the book
// editor's Solution tab) and fail with its starter, through the real matcher;
// and every worked example in a guide must be what the solution prints. The
// solutions stay inside the Edexcel GCSE Programming Language Subset, and so
// do the lines the starters give.

const BOOK_DIR = resolve(__dirname, '../../GCSEExamPractice')
const PYTHON_SRC = resolve(__dirname, '../python')
const root = JSON.parse(readFileSync(resolve(BOOK_DIR, 'book.json'), 'utf8')) as BookManifest
const pythonAvailable = spawnSync('python', ['--version']).status === 0

interface Task { name: string; dir: string; challenge: BookChallenge }
const tasks: Task[] = []
for (const child of root.children) {
  const link = (child as { bookLink?: string }).bookLink
  if (!link) continue
  const section = JSON.parse(readFileSync(resolve(BOOK_DIR, link), 'utf8')) as BookManifest
  for (const challenge of section.children as BookChallenge[]) {
    tasks.push({ name: `${section.name} › ${challenge.name}`, dir: dirname(resolve(BOOK_DIR, link)), challenge })
  }
}
// A Windows checkout may hold the book with \r\n; what is deployed has \n.
const read = (dir: string, name: string) => readFileSync(resolve(dir, name), 'utf8').replace(/\r\n/g, '\n')
const solutionOf = (task: Task) => read(task.dir, task.challenge.sol!.file)
const starterOf = (task: Task) => read(task.dir, task.challenge.py!)

// What the tester does with each test case (workers/tester.worker.ts): the
// activity's files in a fresh working directory; input() writes its prompt
// and takes the next test input ('' once they run out); the output is what
// was printed; each file a requirement names is read afterwards; and a turtle
// program runs on Coder's own tkinter, headless, its drawing written as the
// canonical SVG — the solution's too, for a 't' requirement. A program that
// runs past 200,000 lines of its own is stopped, as a student's endless loop
// would be. Lines inside turtle.py, tkinter and whatever they import are not
// counted: three small squares take about 200,000 of those, and how many
// depends on the platform, so counting them cut finished drawings short.
const HARNESS = String.raw`
import io, json, os, shutil, sys, tempfile, traceback
job = json.load(sys.stdin)
sys.path.insert(0, job["src"])

class Limit(Exception):
    pass

def fresh_turtle():
    for name in list(sys.modules):
        if name in ("tkinter", "turtle", "_coder_tk_host") or name.startswith("tkinter."):
            del sys.modules[name]
    import tkinter
    tkinter._app.idle_exit = True

def drawing():
    turtle = sys.modules.get("turtle")
    if turtle is None:
        return ""
    try:
        from tkinter._coder_svg import turtle_svg
        return turtle_svg(turtle, False)
    except Exception:
        return ""

def run(code, inputs):
    fresh_turtle()
    queue = [str(x) for x in inputs]
    out = io.StringIO()
    count = [0]
    def fake_input(prompt=""):
        out.write(str(prompt))
        return queue.pop(0) if queue else ""
    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<student>":
            return None
        if event == "line":
            count[0] += 1
            if count[0] > 200000:
                raise Limit("endless loop")
        return tracer
    real = sys.stdout
    sys.stdout = out
    error = None
    try:
        compiled = compile(code, "<student>", "exec")
        sys.settrace(tracer)
        exec(compiled, {"__name__": "__main__", "input": fake_input})
    except SystemExit:
        pass
    except BaseException:
        error = traceback.format_exc()
    finally:
        sys.settrace(None)
        sys.stdout = real
    return out.getvalue(), error

results = []
for case in job["cases"]:
    work = tempfile.mkdtemp()
    for name, text in case["files"].items():
        with open(os.path.join(work, name), "w", newline="") as f:
            f.write(text)
    home = os.getcwd()
    os.chdir(work)
    output, error = run(case["code"], case["inputs"])
    svg = drawing()
    contents = {}
    for name in case["read"]:
        path = os.path.join(work, name)
        # Read as text, so Windows's \r\n reads as the \n Pyodide writes.
        contents[name] = open(path).read() if os.path.exists(path) else None
    solution_svgs = {}
    solution_errors = []
    for name in case["turtle"]:
        with open(os.path.join(work, name)) as f:
            solution_errors.append(run(f.read(), case["inputs"])[1])
        solution_svgs[name] = drawing()
    os.chdir(home)
    shutil.rmtree(work, ignore_errors=True)
    results.append({"output": output, "error": error, "statementResults": {}, "fileContents": contents,
                    "turtleSvg": svg, "solutionTurtleSvgs": solution_svgs,
                    "solutionErrors": [e for e in solution_errors if e]})
print(json.dumps(results))
`

interface Case {
  code: string
  inputs: Array<string | number>
  files: Record<string, string>
  read: string[]
  turtle: string[]
}

/** A run, with the errors of any turtle solutions drawn for comparison. */
type Run = TesterRunOutput & { solutionErrors: string[] }

function runCases(cases: Case[]): Run[] {
  const result = spawnSync('python', ['-I', '-c', HARNESS], {
    input: JSON.stringify({ src: PYTHON_SRC, cases }), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  })
  if (result.status !== 0) throw new Error(result.stderr)
  return JSON.parse(result.stdout) as Run[]
}

function caseFor(task: Task, code: string, test: BookTestCase): Case {
  const reqs = Array.isArray(test.out) ? test.out : []
  return {
    code,
    inputs: normalizeTestInputs(test.in),
    files: Object.fromEntries((task.challenge.additionalFiles ?? []).map(f => [f.filename, read(task.dir, f.filename)])),
    read: reqs.filter(r => (r.typ === 'f+' || r.typ === 'f-') && r.filename).map(r => r.filename!),
    turtle: reqs.filter(r => r.typ === 't' && r.filename).map(r => r.filename!),
  }
}

/** A guide's worked examples: each `**Example input**` block and the output block after it. */
function guideExamples(guide: string): Array<{ input: string; output: string }> {
  const re = /\*\*Example input(?: \d+)?\*\*\n\n```\n([\s\S]*?)\n```\n\n\*\*Example output(?: \d+)?\*\*\n\n```\n([\s\S]*?)\n```/g
  return [...guide.matchAll(re)].map(m => ({ input: m[1], output: m[2] }))
}

describe('the GCSE Exam Practice book', () => {
  it('has its sections in the old site\'s order, and every task\'s files', () => {
    expect(root.children.map(c => c.name)).toEqual(['Before you start', '1. The maths library', '2. String processing',
      '3. Turtle graphics', '4. Lists', '5. Records (2D lists)', '6. Subprograms', '7. Files', '8. Hardest problems'])
    expect(tasks).toHaveLength(36)
    const ids = [root.id, ...root.children.map(c => c.id), ...tasks.map(t => t.challenge.id)]
    expect(new Set(ids).size).toBe(ids.length)
    for (const task of tasks) {
      const c = task.challenge
      const names = [c.guide!, c.py!, c.sol!.file, ...(c.additionalFiles ?? []).map(f => f.filename)]
      for (const name of names) expect(existsSync(resolve(task.dir, name)), `${task.name}: ${name}`).toBe(true)
      expect(c.isExample, task.name).toBeFalsy()
      expect(c.tests?.length, task.name).toBeGreaterThan(0)
      expect(read(task.dir, c.guide!).startsWith(`# ${c.name}\n`), task.name).toBe(true)
    }
  })

  it('hides every solution a turtle test compares against, and mounts no other', () => {
    for (const task of tasks) {
      const turtle = task.challenge.tests!.some(t => Array.isArray(t.out) && t.out.some(r => r.typ === 't'))
      const hidden = (task.challenge.additionalFiles ?? []).filter(f => f.filename.endsWith('_sol.py'))
      expect(hidden, task.name).toEqual(turtle ? [{ filename: task.challenge.sol!.file, visible: false }] : [])
    }
  })

  it('keeps every solution, and every line a starter gives, inside the PLS', () => {
    for (const task of tasks) {
      expect(plsProblems(solutionOf(task)), task.name).toEqual([])
      expect(plsProblems(starterOf(task)), task.name).toEqual([])
    }
    expect(plsProblems(read(BOOK_DIR, 'start.py'))).toEqual([])
  })

  it('indents everything in fours, as the PLS does (rearranging puzzles included)', () => {
    const files = [{ dir: BOOK_DIR, name: 'start.py' }, ...tasks.flatMap(task =>
      [task.challenge.py!, task.challenge.sol!.file].map(name => ({ dir: task.dir, name })))]
    for (const { dir, name } of files) {
      const odd = read(dir, name).split('\n').filter(line => line.trim() && !/^(?: {4})*\S/.test(line))
      expect(odd, name).toEqual([])
    }
  })
})

describe.skipIf(!pythonAvailable)('the GCSE Exam Practice book under native Python', () => {
  const solutionCases = tasks.flatMap(task => task.challenge.tests!.map(test => caseFor(task, solutionOf(task), test)))
  const starterCases = tasks.flatMap(task => task.challenge.tests!.map(test => caseFor(task, starterOf(task), test)))
  const exampleCases = tasks.flatMap(task => guideExamples(read(task.dir, task.challenge.guide!))
    .map(example => caseFor(task, solutionOf(task), { in: example.input })))
  const startCase: Case = { code: read(BOOK_DIR, 'start.py'), inputs: ['9.99'], files: {}, read: [], turtle: [] }
  const runs = pythonAvailable ? runCases([...solutionCases, ...starterCases, ...exampleCases, startCase]) : []

  /** The runs, split back into one list per task. */
  function perTask(offset: number): Run[][] {
    let at = offset
    return tasks.map(task => {
      const mine = runs.slice(at, at + task.challenge.tests!.length)
      at += task.challenge.tests!.length
      return mine
    })
  }

  it('passes every task with its solution', () => {
    perTask(0).forEach((taskRuns, i) => {
      const task = tasks[i]
      // Two drawings cut short at the same place would still match.
      for (const run of taskRuns) {
        expect(run.error, task.name).toBeNull()
        expect(run.solutionErrors, task.name).toEqual([])
      }
      const result = evaluateAll(task.challenge.tests!, taskRuns, solutionOf(task))
      const failed = result.results.flatMap(r => r.reqResults.filter(rr => !rr.passed).map(rr => `${rr.typ} ${rr.pattern}`))
      const said = taskRuns.map(r => r.error ?? r.output).join('\n---\n')
      expect(failed, `${task.name}\n${said}`).toEqual([])
      expect(result.allPassed, task.name).toBe(true)
    })
  })

  it('fails every task with its starter', () => {
    perTask(solutionCases.length).forEach((taskRuns, i) => {
      const task = tasks[i]
      expect(evaluateAll(task.challenge.tests!, taskRuns, starterOf(task)).allPassed, task.name).toBe(false)
    })
  })

  it('shows, in each worked example, what the solution prints', () => {
    let at = solutionCases.length + starterCases.length
    for (const task of tasks) {
      for (const example of guideExamples(read(task.dir, task.challenge.guide!))) {
        const run = runs[at++]
        expect(run.error, task.name).toBeNull()
        // The printed output follows the prompts, which the examples leave out.
        expect(run.output.endsWith(`${example.output}\n`), `${task.name}: ${example.input}\n${run.output}`).toBe(true)
      }
    }
    expect(at).toBeGreaterThan(solutionCases.length + starterCases.length + 20)
  })

  it('runs the example on the first page', () => {
    const run = runs[runs.length - 1]
    expect(run.error).toBeNull()
    expect(run.output).toContain('With VAT that is about 12')
  })
})
