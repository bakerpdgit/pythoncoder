import { useState, useEffect, useCallback, useRef } from 'react'
import type { BookChallenge, BookManifest, BookNavState, BookTestOutputReq, BreadcrumbEntry, OverallTestResult } from '../types'
import { GuideEditor } from './editors/GuideEditor'
import {
  isBookRef, fetchBookManifest, fetchGuideContent, resolveBookUrl,
  findChallenge, getAdjacentChallenge, getChallengeFsName, collectBookProgressIds,
} from '../utils/bookLoader'
import type { BookTreeProgress } from '../utils/bookLoader'
import { isSimpleBookUrl, SIMPLE_BOOK_NO_INSTRUCTIONS } from '../utils/simpleBook'
import { listFilesystems, getEntryByPath, getAllFiles } from '../utils/virtualFS'
import { TestResultsBar } from './TestResultsBar'
import { useDialogs } from './dialogs/DialogProvider'
import TesterWorker from '../workers/tester.worker.ts?worker'
import { normalizeTestInputs } from '../utils/testInputs'
import { loadCoderTkFiles } from '../utils/tkinter'
import { CHART_PREVIEW_TOKEN } from '../utils/chartCheck'
import { exerciseKind } from '../utils/bookEditStore'
import type { ExerciseKind } from '../utils/bookEditStore'

interface Props {
  navState: BookNavState
  onNavStateChange: (state: BookNavState) => void
  onEnterChallenge: (bookUrl: string, rootBookUrl: string, challenge: BookChallenge, forceReset?: boolean) => void
  onClose: () => void
  testResult: OverallTestResult | null
  isTestRunning: boolean
  testStatus: string
  onClearTestResult: () => void
  completedChallenges: Record<string, boolean>
  // ── Teacher edit mode ──
  editMode?: boolean
  editManifest?: BookManifest | null
  transientTicks?: Set<string>
  onAddExercise?: (afterId?: string, kind?: ExerciseKind) => void
  onDeleteExercise?: (id: string) => void
  onMoveExercise?: (id: string, dir: -1 | 1) => void
  onRenameExercise?: (id: string, name: string) => void
  onSetExerciseType?: (id: string, kind: ExerciseKind) => void
  onSaveGuide?: (guidePath: string, markdown: string) => void
  /** Open the student-link dialog for this book; `id: null` means the whole book. */
  onCreateStudentLink?: (target: { id: string | null; bookLabel: string }) => void
  /** Throw away every activity's saved work in this book, optionally its ticks too. */
  onResetBook?: (clearProgress: boolean) => void
}

// ── Markdown renderer ───────────────────────────────────────────────────────

function escHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * Render a GitHub-flavoured markdown table. `block` is one blank-line-separated
 * segment that has already been HTML-escaped and had its code spans stashed as
 * placeholders, so this only has to split on the pipes and wrap the cells.
 * Returns null when the segment is not a table, leaving it to the paragraph path.
 */
export function renderTable(block: string): string | null {
  const lines = block.split('\n').map(l => l.trim()).filter(Boolean)
  if (lines.length < 2 || !lines.every(l => l.startsWith('|'))) return null

  const cells = (line: string) =>
    line.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())

  // The second row must be the delimiter: dashes, optionally colon-anchored.
  const delim = cells(lines[1])
  if (!delim.length || !delim.every(c => /^:?-+:?$/.test(c))) return null

  // Spelled out rather than built as `text-${…}`: Tailwind scans the source for
  // literal class names, so an interpolated one is not guaranteed to be emitted.
  const align = delim.map(c =>
    c.startsWith(':') && c.endsWith(':') ? 'text-center' : c.endsWith(':') ? 'text-right' : 'text-left')
  const alignClass = (i: number) => align[i] ?? 'text-left'

  const headCells = cells(lines[0])
  const head = headCells
    .map((c, i) => `<th class="border border-slate-600 px-2 py-1 font-semibold ${alignClass(i)}">${c}</th>`)
    .join('')

  const body = lines.slice(2).map(line => {
    const row = cells(line)
    // Pad short rows to the header width so the grid stays rectangular.
    const padded = Array.from({ length: headCells.length }, (_, i) => row[i] ?? '')
    const tds = padded
      .map((c, i) => `<td class="border border-slate-600 px-2 py-1 align-top ${alignClass(i)}">${c}</td>`)
      .join('')
    return `<tr>${tds}</tr>`
  }).join('')

  return '<div class="overflow-x-auto my-3">'
    + '<table class="book-table border-collapse text-[0.95em]">'
    + `<thead class="bg-slate-500/20"><tr>${head}</tr></thead>`
    + `<tbody>${body}</tbody></table></div>`
}

/**
 * A markdown quote block: every line of the segment starts with `>` (already
 * escaped to `&gt;` by the time this runs). A line that is only `>` separates
 * paragraphs inside the quote. Lines within a paragraph join with a space, as
 * markdown wraps them, so a long note can be written across several `> ` lines.
 * Returns null when the segment is not a quote.
 */
export function renderQuote(block: string): string | null {
  const lines = block.split('\n').map(l => l.trim())
  if (lines.length === 0 || !lines.every(l => l.startsWith('&gt;'))) return null
  const paragraphs: string[][] = [[]]
  for (const line of lines) {
    const text = line.replace(/^&gt;\s?/, '').trim()
    if (text === '') { if (paragraphs[paragraphs.length - 1].length > 0) paragraphs.push([]) }
    else paragraphs[paragraphs.length - 1].push(text)
  }
  const body = paragraphs.filter(p => p.length > 0)
    .map(p => `<p class="my-1 leading-relaxed">${p.join(' ')}</p>`).join('')
  return `<blockquote class="book-quote my-3 rounded-r border-l-4 border-sky-500/60 bg-sky-500/10 px-3 py-1.5">${body}</blockquote>`
}

function renderMarkdown(md: string, previewSvg: string | null, previewLoading: boolean): string {
  const codeBlocks: string[] = []
  const inlineCodes: string[] = []

  // Extract preview tokens before HTML escaping. Supports markdown image
  // syntax `![alt](turtlepreview)` / `![alt](p5preview)` / `![alt](chartpreview)`
  // and the legacy `{{turtle_preview}}`.
  let text = md.replace(/!\[[^\]]*\]\((?:turtle|p5|chart)preview\)/g, '\x00TP\x00')
                .replace(/\{\{turtle_preview\}\}/g, '\x00TP\x00')

  text = text.replace(/```(?:[^\n]*)?\n([\s\S]*?)```/g, (_, code: string) => {
    codeBlocks.push(code.trimEnd())
    return `\x00B${codeBlocks.length - 1}\x00`
  })

  text = text.replace(/`([^`\n]+)`/g, (_, code: string) => {
    inlineCodes.push(code)
    return `\x00I${inlineCodes.length - 1}\x00`
  })

  text = escHtml(text)

  text = text
    .replace(/^### (.+)$/gm, '<h3 style="font-size:1.1em" class="font-bold text-slate-200 mt-4 mb-1">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 style="font-size:1.25em" class="font-bold text-sky-300 mt-4 mb-1">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 style="font-size:1.5em" class="font-bold text-emerald-300 mt-3 mb-2">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')

  const segments = text.split(/\n\n+/)
  const parts: string[] = []
  for (const seg of segments) {
    const s = seg.trim()
    if (!s) continue
    const table = s.startsWith('|') ? renderTable(s) : null
    const quote = s.startsWith('&gt;') ? renderQuote(s) : null
    if (s.startsWith('<h') || s.startsWith('\x00B') || s.startsWith('\x00TP')) {
      parts.push(s.replace(/\n/g, ' '))
    } else if (table) {
      parts.push(table)
    } else if (quote) {
      parts.push(quote)
    } else {
      parts.push(`<p class="mb-3 leading-relaxed">${s.replace(/\n/g, '<br>')}</p>`)
    }
  }
  text = parts.join('\n')

  text = text.replace(/\x00B(\d+)\x00/g, (_, i: string) => {
    const code = codeBlocks[parseInt(i)]
    return `<pre class="font-mono text-xs bg-slate-950 border border-slate-700 rounded p-2 overflow-x-auto my-2 text-emerald-300 whitespace-pre">${escHtml(code)}</pre>`
  })

  text = text.replace(/\x00I(\d+)\x00/g, (_, i: string) => {
    const code = inlineCodes[parseInt(i)]
    return `<code class="book-inline-code font-mono text-xs px-1 rounded">${escHtml(code)}</code>`
  })

  text = text.replace(/\x00TP\x00/g, () => {
    if (previewSvg) {
      return `<div class="my-2 flex justify-center"><div class="turtle-preview-wrapper">${previewSvg}</div></div>`
    }
    if (previewLoading) {
      return '<div class="border border-slate-700 rounded p-3 my-2 text-center text-slate-500 italic text-xs">Generating preview…</div>'
    }
    return '<div class="border border-slate-700 rounded p-3 my-2 text-center text-slate-500 italic text-xs">Preview unavailable</div>'
  })

  return text
}

// ── Component ───────────────────────────────────────────────────────────────

const BOOK_FONT_SIZES = [11, 12, 13, 14, 16, 18] as const
const DEFAULT_BOOK_FONT_SIZE = 14

function getStoredBookFontSize(): number {
  try {
    const v = localStorage.getItem('aqa_book_font_size')
    if (v) { const n = parseInt(v, 10); if (BOOK_FONT_SIZES.includes(n as typeof BOOK_FONT_SIZES[number])) return n }
  } catch { /* ignore */ }
  return DEFAULT_BOOK_FONT_SIZE
}

// How long a turtle preview waits for its activity's filesystem to be ready.
const PREVIEW_FS_ATTEMPTS = 40
const PREVIEW_FS_RETRY_MS = 250

// Strip the SVG's fixed width/height attributes and add a matching viewBox so
// CSS can scale it responsively to the available panel width.
function makeResponsiveSvg(svg: string): string {
  const w = svg.match(/<svg[^>]*?\swidth="(\d+(?:\.\d+)?)"/)?.[1]
  const h = svg.match(/<svg[^>]*?\sheight="(\d+(?:\.\d+)?)"/)?.[1]
  if (!w || !h) return svg
  let result = svg
  if (!/<svg[^>]*\sviewBox=/.test(result)) {
    result = result.replace(/<svg([^>]*)>/, `<svg$1 viewBox="0 0 ${w} ${h}">`)
  }
  return result
    .replace(/(<svg[^>]*?)\swidth="\d+(?:\.\d+)?"/, '$1')
    .replace(/(<svg[^>]*?)\sheight="\d+(?:\.\d+)?"/, '$1')
}

interface ChallengeNavTarget {
  bookUrl: string
  breadcrumb: BreadcrumbEntry[]
  challenge: BookChallenge
}

async function findEdgeChallenge(
  bookUrl: string,
  breadcrumb: BreadcrumbEntry[],
  delta: -1 | 1,
): Promise<ChallengeNavTarget | null> {
  const manifest = await fetchBookManifest(bookUrl)
  const children = delta === 1 ? manifest.children : [...manifest.children].reverse()

  for (const child of children) {
    if (!isBookRef(child)) return { bookUrl, breadcrumb, challenge: child }

    const childUrl = resolveBookUrl(bookUrl, child.bookLink)
    const target = await findEdgeChallenge(
      childUrl,
      [...breadcrumb, { name: child.name, bookUrl }],
      delta,
    )
    if (target) return target
  }

  return null
}

async function findChallengeOutsideCurrentBook(
  navState: BookNavState,
  delta: -1 | 1,
): Promise<ChallengeNavTarget | null> {
  let currentBookUrl = navState.currentBookUrl
  let breadcrumb = navState.breadcrumb

  while (breadcrumb.length > 0) {
    const parentUrl = breadcrumb[breadcrumb.length - 1].bookUrl
    const parentBreadcrumb = breadcrumb.slice(0, -1)
    const parentManifest = await fetchBookManifest(parentUrl)
    const currentIndex = parentManifest.children.findIndex(child =>
      isBookRef(child) && resolveBookUrl(parentUrl, child.bookLink) === currentBookUrl,
    )

    if (currentIndex !== -1) {
      for (
        let siblingIndex = currentIndex + delta;
        siblingIndex >= 0 && siblingIndex < parentManifest.children.length;
        siblingIndex += delta
      ) {
        const sibling = parentManifest.children[siblingIndex]
        if (!isBookRef(sibling)) {
          return { bookUrl: parentUrl, breadcrumb: parentBreadcrumb, challenge: sibling }
        }

        const siblingUrl = resolveBookUrl(parentUrl, sibling.bookLink)
        const target = await findEdgeChallenge(
          siblingUrl,
          [...parentBreadcrumb, { name: sibling.name, bookUrl: parentUrl }],
          delta,
        )
        if (target) return target
      }
    }

    currentBookUrl = parentUrl
    breadcrumb = parentBreadcrumb
  }

  return null
}

/** Where a sibling section sits: the sub-book itself plus the crumb trail to it. */
export interface SectionNavTarget {
  name: string
  bookUrl: string
  breadcrumb: BreadcrumbEntry[]
}

/**
 * The sub-book before or after the one being browsed, among the *parent's*
 * children. Activities between the sections are stepped past — this navigates
 * section to section — and the walk stops at the parent rather than climbing
 * further, so the arrows only ever move within one level of contents.
 */
export async function findSiblingSection(
  navState: BookNavState,
  delta: -1 | 1,
  loadManifest: (url: string) => Promise<BookManifest> = fetchBookManifest,
): Promise<SectionNavTarget | null> {
  if (navState.breadcrumb.length === 0) return null

  const parentUrl = navState.breadcrumb[navState.breadcrumb.length - 1].bookUrl
  const parentBreadcrumb = navState.breadcrumb.slice(0, -1)
  const parentManifest = await loadManifest(parentUrl)
  const currentIndex = parentManifest.children.findIndex(child =>
    isBookRef(child) && resolveBookUrl(parentUrl, child.bookLink) === navState.currentBookUrl,
  )
  if (currentIndex === -1) return null

  for (
    let i = currentIndex + delta;
    i >= 0 && i < parentManifest.children.length;
    i += delta
  ) {
    const sibling = parentManifest.children[i]
    if (!isBookRef(sibling)) continue
    return {
      name: sibling.name,
      bookUrl: resolveBookUrl(parentUrl, sibling.bookLink),
      // The crumb records the section's own name against its *parent's* url,
      // which is exactly what `navigateInto` pushes when entering one.
      breadcrumb: [...parentBreadcrumb, { name: sibling.name, bookUrl: parentUrl }],
    }
  }

  return null
}

const KIND_LABELS: Record<ExerciseKind, { label: string; detail: string }> = {
  example: { label: 'Example', detail: 'The student reads and runs it' },
  task: { label: 'Task', detail: 'Marked by its tests' },
  parsons: { label: 'Parsons puzzle', detail: 'The student puts lines of code in order' },
}

/** An exercise's kind as an icon: a page for examples and tasks, a puzzle piece for Parsons. */
function KindIcon({ kind, className = 'w-4 h-4' }: { kind: ExerciseKind; className?: string }) {
  const colour = kind === 'example' ? 'text-slate-400' : kind === 'parsons' ? 'text-sky-400' : 'text-emerald-400'
  return (
    <svg className={`${className} flex-shrink-0 ${colour}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'parsons'
        ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
        : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />}
    </svg>
  )
}

function KindTag({ kind }: { kind: ExerciseKind }) {
  if (kind === 'example') return null
  return kind === 'parsons'
    ? <span className="text-[9px] text-sky-400 flex-shrink-0 font-semibold">puzzle</span>
    : <span className="text-[9px] text-emerald-500 flex-shrink-0 font-semibold">task</span>
}

function CompletedTick() {
  return (
    <svg className="w-3 h-3 text-emerald-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

/**
 * A section that is under way but not finished. The arc is the completed
 * fraction; `emerald` matches the tick an activity gets, so a part-filled ring
 * reads as "some of these are ticked" without a second colour to learn.
 */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 9
  const circumference = 2 * Math.PI * r
  const fraction = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0
  return (
    <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r={r} className="stroke-slate-500/50" strokeWidth="3" />
      <circle cx="12" cy="12" r={r} className="stroke-emerald-400" strokeWidth="3" strokeLinecap="round"
        strokeDasharray={`${circumference * fraction} ${circumference}`}
        transform="rotate(-90 12 12)" />
    </svg>
  )
}

export function BookPanel({ navState, onNavStateChange, onEnterChallenge, onClose, testResult, isTestRunning, testStatus, onClearTestResult, completedChallenges,
  editMode = false, editManifest = null, transientTicks, onAddExercise, onDeleteExercise, onMoveExercise, onRenameExercise, onSetExerciseType, onSaveGuide, onCreateStudentLink, onResetBook }: Props) {
  const dialogs = useDialogs()
  const [manifest, setManifest] = useState<BookManifest | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [guideMarkdown, setGuideMarkdown] = useState('')
  const [guideLoading, setGuideLoading] = useState(false)
  const [showDotMenu, setShowDotMenu] = useState(false)
  const [bookFontSize, setBookFontSize] = useState<number>(getStoredBookFontSize)
  const [previewSvg, setPreviewSvg] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [boundaryTargets, setBoundaryTargets] = useState<{
    key: string
    previous: ChallengeNavTarget | null
    next: ChallengeNavTarget | null
  } | null>(null)
  const [linkMenu, setLinkMenu] = useState<{ x: number; y: number; id: string | null } | null>(null)
  // Edit mode: choosing an exercise's kind (`id`), or the kind of a new one (`id: null`).
  const [kindMenu, setKindMenu] = useState<{ x: number; y: number; id: string | null; current: ExerciseKind | null } | null>(null)
  const [sectionSiblings, setSectionSiblings] = useState<{
    key: string
    previous: SectionNavTarget | null
    next: SectionNavTarget | null
  } | null>(null)
  const [progress, setProgress] = useState<{ key: string; tree: BookTreeProgress } | null>(null)
  const previewWorkerRef = useRef<Worker | null>(null)

  // Section arrows and the contents' progress figures both belong to the book
  // currently being browsed, so both are keyed on it and shown only once the
  // answer that arrives is for the book on screen.
  const sectionKey = navState.currentBookUrl
  const atContents = !navState.activeChallengeId

  // Right-click anywhere in the navigator to build a student link to that spot.
  // Clamped to the viewport because this panel sits against the right edge.
  const openLinkMenu = useCallback((e: React.MouseEvent, id: string | null) => {
    if (!onCreateStudentLink) return
    e.preventDefault(); e.stopPropagation()
    setLinkMenu({ x: Math.min(e.clientX, window.innerWidth - 210), y: e.clientY, id })
  }, [onCreateStudentLink])

  useEffect(() => {
    if (!linkMenu) return
    const dismiss = () => setLinkMenu(null)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLinkMenu(null) }
    document.addEventListener('mousedown', dismiss)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', dismiss)
      document.removeEventListener('keydown', onKey)
    }
  }, [linkMenu])

  useEffect(() => {
    if (!kindMenu) return
    const dismiss = () => setKindMenu(null)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setKindMenu(null) }
    document.addEventListener('mousedown', dismiss)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', dismiss)
      document.removeEventListener('keydown', onKey)
    }
  }, [kindMenu])

  const openKindMenu = (e: React.MouseEvent<HTMLElement>, id: string | null, current: ExerciseKind | null) => {
    const r = e.currentTarget.getBoundingClientRect()
    setKindMenu({ x: Math.min(r.left, window.innerWidth - 240), y: Math.min(r.bottom + 2, window.innerHeight - 140), id, current })
  }

  useEffect(() => {
    try { localStorage.setItem('aqa_book_font_size', String(bookFontSize)) } catch { /* ignore */ }
  }, [bookFontSize])

  const adjustFontSize = useCallback((delta: -1 | 1) => {
    setBookFontSize(prev => {
      const idx = BOOK_FONT_SIZES.indexOf(prev as typeof BOOK_FONT_SIZES[number])
      const next = idx + delta
      if (next < 0 || next >= BOOK_FONT_SIZES.length) return prev
      return BOOK_FONT_SIZES[next]
    })
  }, [])

  const loadManifest = useCallback(async (url: string) => {
    setLoading(true)
    setError('')
    try {
      const m = await fetchBookManifest(url)
      setManifest(m)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // In edit mode the live manifest is owned by App (bookEditStore); render it
    // directly instead of re-fetching book.json from the VFS.
    if (editMode && editManifest) { setManifest(editManifest); setLoading(false); setError(''); return }
    void loadManifest(navState.currentBookUrl)
  }, [navState.currentBookUrl, loadManifest, editMode, editManifest])

  // Only the guide *path* (not the whole manifest) should trigger a re-fetch —
  // otherwise unrelated edits (e.g. toggling a file's visibility) reload the
  // guide and flicker the WYSIWYG editor.
  const activeGuideChallenge = manifest && navState.activeChallengeId
    ? findChallenge(manifest, navState.activeChallengeId) : undefined
  const activeGuidePath = activeGuideChallenge?.guide
  const guideFormat = activeGuideChallenge?.guideFormat
    ?? (activeGuidePath && /\.txt$/i.test(activeGuidePath) ? 'text' : 'markdown')
  // A simple learning book has no manifest to title an exercise from, so the
  // panel heads the instructions with the exercise's number and says plainly
  // when there are none — a `.txt` that held only `#!` file directives leaves
  // exactly as little to read as no `.txt` at all.
  const isSimpleBook = isSimpleBookUrl(navState.rootUrl)

  useEffect(() => {
    if (!navState.activeChallengeId || !manifest) {
      setGuideMarkdown('')
      setPreviewSvg(null)
      setPreviewLoading(false)
      return
    }
    const challenge = findChallenge(manifest, navState.activeChallengeId)
    if (!challenge?.guide) { setGuideMarkdown(''); return }

    setGuideLoading(true)
    void fetchGuideContent(navState.currentBookUrl, challenge.guide, navState.rootUrl)
      .then(md => setGuideMarkdown(md))
      .catch(e => setGuideMarkdown(`_Error loading guide: ${e instanceof Error ? e.message : String(e)}_`))
      .finally(() => setGuideLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navState.activeChallengeId, navState.currentBookUrl, activeGuidePath])

  // Generate the preview when a challenge with `![preview](turtlepreview)` (an
  // SVG of the solution's turtle drawing), `![preview](p5preview)` (a picture
  // of the solution's p5 sketch) or `![preview](chartpreview)` (the solution's
  // chart: a matplotlib picture, or a live plotly chart) loads
  useEffect(() => {
    if (previewWorkerRef.current) {
      previewWorkerRef.current.terminate()
      previewWorkerRef.current = null
    }
    setPreviewSvg(null)

    if (!navState.activeChallengeId || !manifest || !guideMarkdown) {
      setPreviewLoading(false)
      return
    }
    const p5Preview = /!\[[^\]]*\]\(p5preview\)/.test(guideMarkdown)
    const chartPreview = CHART_PREVIEW_TOKEN.test(guideMarkdown)
    const hasPreviewToken = p5Preview || chartPreview || /!\[[^\]]*\]\(turtlepreview\)|\{\{turtle_preview\}\}/.test(guideMarkdown)
    if (!hasPreviewToken) { setPreviewLoading(false); return }

    const challenge = findChallenge(manifest, navState.activeChallengeId)
    if (!challenge?.tests?.length) { setPreviewLoading(false); return }

    // Find the first test case with a 't' (or, for a p5 preview, 'p5'; for a
    // chart preview, 'chart') requirement that names a filename
    const previewTyp = chartPreview ? 'chart' : p5Preview ? 'p5' : 't'
    let solutionFilename: string | undefined
    let previewReq: BookTestOutputReq | undefined
    let firstInputs: Array<string | number> = []
    for (const tc of challenge.tests) {
      const reqs = Array.isArray(tc.out) ? (tc.out as BookTestOutputReq[]) : []
      const tReq = reqs.find(r => r.typ === previewTyp && r.filename)
      if (tReq?.filename) {
        solutionFilename = tReq.filename
        previewReq = tReq
        firstInputs = normalizeTestInputs(tc.in)
        break
      }
    }
    if (!solutionFilename) { setPreviewLoading(false); return }

    let cancelled = false
    setPreviewLoading(true)

    void (async () => {
      try {
        const fsName = getChallengeFsName(navState.activeChallengeId!)
        const solutionPath = '/' + solutionFilename!.replace(/^\//, '')
        // The guide usually arrives before the activity's filesystem has been
        // created and filled (both are fetched when the activity is entered), so
        // wait for the solution file rather than giving up on first entry.
        let fs: Awaited<ReturnType<typeof listFilesystems>>[number] | undefined
        let entry: Awaited<ReturnType<typeof getEntryByPath>> | undefined
        for (let attempt = 0; attempt < PREVIEW_FS_ATTEMPTS && !cancelled; attempt++) {
          if (attempt > 0) await new Promise(resolve => setTimeout(resolve, PREVIEW_FS_RETRY_MS))
          fs = (await listFilesystems()).find(f => f.name === fsName || f.name.startsWith(fsName + ':'))
          entry = fs ? await getEntryByPath(fs.id, solutionPath) : undefined
          if (entry?.content) break
        }
        if (cancelled) return
        if (!fs || !entry?.content) { setPreviewLoading(false); return }
        const solutionCode = new TextDecoder().decode(entry.content)

        const allFiles = await getAllFiles(fs.id)
        // Drawn with the real turtle, headless, as the student's own run is.
        const tkFiles = chartPreview ? null : await loadCoderTkFiles({ turtle: true })
        if (cancelled) return

        const worker = new TesterWorker()
        previewWorkerRef.current = worker
        worker.onmessage = (e: MessageEvent) => {
          if (cancelled) return
          if (e.data.type === 'preview_done') {
            if (chartPreview) {
              const png = String(e.data.png ?? '')
              const html = String(e.data.html ?? '')
              // A plotly chart stays live, sandboxed as in the Display pane:
              // no allow-same-origin, so it can touch nothing of ours.
              setPreviewSvg(png
                ? `<img src="${png}" alt="The chart your program should draw" class="chart-preview" style="max-width:100%">`
                : html
                  ? `<iframe title="The chart your program should draw" sandbox="allow-scripts" class="chart-preview" style="width:640px;max-width:100%;height:380px;border:0;background:#fff" srcdoc="${html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`
                  : '')
            } else if (p5Preview) {
              const png = String(e.data.png ?? '')
              const width = Number(e.data.width) || 0
              setPreviewSvg(png ? `<img src="${png}" alt="What the finished sketch draws" class="p5-preview" style="max-width:min(100%, ${width}px)">` : '')
            } else {
              const raw = String(e.data.svg ?? '')
              setPreviewSvg(raw ? makeResponsiveSvg(raw) : '')
            }
            setPreviewLoading(false)
            worker.terminate()
            if (previewWorkerRef.current === worker) previewWorkerRef.current = null
          } else if (e.data.type === 'preview_error') {
            setPreviewSvg(null)
            setPreviewLoading(false)
            worker.terminate()
            if (previewWorkerRef.current === worker) previewWorkerRef.current = null
          }
        }
        worker.postMessage({
          type: chartPreview ? 'preview_chart' : p5Preview ? 'preview_p5' : 'preview_turtle',
          solutionCode,
          inputs: firstInputs,
          files: allFiles.map(f => ({ path: f.path, content: f.content })),
          tkFiles,
          req: previewReq,
        })
      } catch {
        if (!cancelled) setPreviewLoading(false)
      }
    })()

    return () => {
      cancelled = true
      if (previewWorkerRef.current) {
        previewWorkerRef.current.terminate()
        previewWorkerRef.current = null
      }
    }
  }, [navState.activeChallengeId, manifest, guideMarkdown])

  const navigateInto = useCallback(async (bookLink: string, name: string) => {
    const newUrl = resolveBookUrl(navState.currentBookUrl, bookLink)
    const newCrumb: BreadcrumbEntry = { name, bookUrl: navState.currentBookUrl }
    onNavStateChange({
      ...navState,
      currentBookUrl: newUrl,
      breadcrumb: [...navState.breadcrumb, newCrumb],
      activeChallengeId: null,
    })
  }, [navState, onNavStateChange])

  const navigateToCrumb = useCallback((crumbIndex: number) => {
    if (crumbIndex >= navState.breadcrumb.length) return
    const crumb = navState.breadcrumb[crumbIndex]
    onNavStateChange({
      ...navState,
      currentBookUrl: crumb.bookUrl,
      breadcrumb: navState.breadcrumb.slice(0, crumbIndex),
      activeChallengeId: null,
    })
  }, [navState, onNavStateChange])

  const navigateUp = useCallback(() => {
    if (navState.activeChallengeId) {
      onNavStateChange({ ...navState, activeChallengeId: null })
      return
    }
    if (navState.breadcrumb.length === 0) { onClose(); return }
    const crumb = navState.breadcrumb[navState.breadcrumb.length - 1]
    onNavStateChange({
      ...navState,
      currentBookUrl: crumb.bookUrl,
      breadcrumb: navState.breadcrumb.slice(0, -1),
      activeChallengeId: null,
    })
  }, [navState, onNavStateChange, onClose])

  const enterChallenge = useCallback((challenge: BookChallenge) => {
    onNavStateChange({ ...navState, activeChallengeId: challenge.id })
    onEnterChallenge(navState.currentBookUrl, navState.rootUrl, challenge)
  }, [navState, onNavStateChange, onEnterChallenge])

  const enterChallengeTarget = useCallback((target: ChallengeNavTarget) => {
    onNavStateChange({
      ...navState,
      currentBookUrl: target.bookUrl,
      breadcrumb: target.breadcrumb,
      activeChallengeId: target.challenge.id,
    })
    onEnterChallenge(target.bookUrl, navState.rootUrl, target.challenge)
  }, [navState, onNavStateChange, onEnterChallenge])

  const handleDeleteExercise = useCallback(async (challenge: BookChallenge) => {
    if (!(await dialogs.confirm({
      title: 'Delete exercise',
      message: `Delete "${challenge.name}" and its files? This cannot be undone.`,
      confirmLabel: 'Delete', danger: true,
    }))) return
    onDeleteExercise?.(challenge.id)
  }, [dialogs, onDeleteExercise])

  const handlePrevNext = useCallback((delta: -1 | 1) => {
    if (!manifest || !navState.activeChallengeId) return
    const adj = getAdjacentChallenge(manifest, navState.activeChallengeId, delta)
    if (adj) {
      enterChallenge(adj)
      return
    }

    const key = `${navState.currentBookUrl}::${navState.activeChallengeId}`
    if (boundaryTargets?.key !== key) return
    const target = delta === -1 ? boundaryTargets.previous : boundaryTargets.next
    if (target) enterChallengeTarget(target)
  }, [manifest, navState, boundaryTargets, enterChallenge, enterChallengeTarget])

  const handleSectionNav = useCallback((delta: -1 | 1) => {
    if (sectionSiblings?.key !== sectionKey) return
    const target = delta === -1 ? sectionSiblings.previous : sectionSiblings.next
    if (!target) return
    onNavStateChange({
      ...navState,
      currentBookUrl: target.bookUrl,
      breadcrumb: target.breadcrumb,
      activeChallengeId: null,
    })
  }, [sectionSiblings, sectionKey, navState, onNavStateChange])

  const handleReset = useCallback(async () => {
    setShowDotMenu(false)
    if (!navState.activeChallengeId || !manifest) return
    const challenge = findChallenge(manifest, navState.activeChallengeId)
    if (!challenge) return
    if (!(await dialogs.confirm({
      title: 'Reset challenge',
      message: 'Reset this challenge? Your edits will be lost.',
      confirmLabel: 'Reset', danger: true,
    }))) return
    onEnterChallenge(navState.currentBookUrl, navState.rootUrl, challenge, true)
  }, [navState, manifest, onEnterChallenge, dialogs])

  // Resetting the whole book is two different wishes — start the exercises
  // again, or hand the book on to someone else — so the ticks are a separate
  // button rather than a silent side effect of either.
  const handleResetBook = useCallback(async () => {
    setShowDotMenu(false)
    if (!onResetBook) return
    const choice = await dialogs.choose({
      title: 'Reset book',
      message: 'Reset every activity in this book? All of your edits in it will be lost.',
      detail: 'Your completion ticks are kept unless you choose to clear them too.',
      buttons: [
        { label: 'Cancel', value: 'cancel', tone: 'neutral' },
        { label: 'Reset activities', value: 'work', tone: 'danger' },
        { label: 'Reset activities and ticks', value: 'all', tone: 'danger' },
      ],
    })
    if (choice !== 'work' && choice !== 'all') return
    onResetBook(choice === 'all')
  }, [dialogs, onResetBook])

  const isCompleted = useCallback((challengeId: string) =>
    completedChallenges[`${navState.rootUrl}::${challengeId}`] === true,
  [completedChallenges, navState.rootUrl])

  const crumbItems = [
    { label: navState.breadcrumb[0]?.name ?? manifest?.name ?? 'Book', index: -1 },
    ...navState.breadcrumb.slice(1).map((b, i) => ({ label: b.name, index: i })),
    // The current section's own name, but only once we are inside one: at the
    // root the first crumb already *is* the book's name, and appending it again
    // read as "Exercises › Exercises".
    ...(manifest && !navState.activeChallengeId && navState.breadcrumb.length > 0
      ? [{ label: manifest.name ?? '…', index: navState.breadcrumb.length }] : []),
  ]

  const activeChallenge = manifest && navState.activeChallengeId
    ? findChallenge(manifest, navState.activeChallengeId) : null

  const prevChallenge = manifest && navState.activeChallengeId
    ? getAdjacentChallenge(manifest, navState.activeChallengeId, -1) : null
  const nextChallenge = manifest && navState.activeChallengeId
    ? getAdjacentChallenge(manifest, navState.activeChallengeId, 1) : null

  const boundaryKey = navState.activeChallengeId
    ? `${navState.currentBookUrl}::${navState.activeChallengeId}` : ''
  const resolvedBoundaryTargets = boundaryTargets?.key === boundaryKey ? boundaryTargets : null
  const previousTarget = prevChallenge
    ? { bookUrl: navState.currentBookUrl, breadcrumb: navState.breadcrumb, challenge: prevChallenge }
    : resolvedBoundaryTargets?.previous ?? null
  const nextTarget = nextChallenge
    ? { bookUrl: navState.currentBookUrl, breadcrumb: navState.breadcrumb, challenge: nextChallenge }
    : resolvedBoundaryTargets?.next ?? null

  useEffect(() => {
    if (!manifest || !navState.activeChallengeId || editMode) {
      setBoundaryTargets(null)
      return
    }

    const key = `${navState.currentBookUrl}::${navState.activeChallengeId}`
    const hasPreviousInBook = !!getAdjacentChallenge(manifest, navState.activeChallengeId, -1)
    const hasNextInBook = !!getAdjacentChallenge(manifest, navState.activeChallengeId, 1)
    let cancelled = false

    Promise.all([
      hasPreviousInBook ? Promise.resolve(null) : findChallengeOutsideCurrentBook(navState, -1),
      hasNextInBook ? Promise.resolve(null) : findChallengeOutsideCurrentBook(navState, 1),
    ]).then(([previous, next]) => {
      if (!cancelled) setBoundaryTargets({ key, previous, next })
    }).catch(() => {
      if (!cancelled) setBoundaryTargets({ key, previous: null, next: null })
    })

    return () => { cancelled = true }
  }, [manifest, navState, editMode])

  // ── Sibling sections (the contents-level counterpart of prev/next exercise) ──
  useEffect(() => {
    if (editMode || !atContents || navState.breadcrumb.length === 0) {
      setSectionSiblings(null)
      return
    }
    const key = navState.currentBookUrl
    let cancelled = false

    Promise.all([findSiblingSection(navState, -1), findSiblingSection(navState, 1)])
      .then(([previous, next]) => { if (!cancelled) setSectionSiblings({ key, previous, next }) })
      .catch(() => { if (!cancelled) setSectionSiblings({ key, previous: null, next: null }) })

    return () => { cancelled = true }
  }, [navState, atContents, editMode])

  // ── How far through each section, and through the book as a whole ──
  // Keyed on the book being browsed and recomputed only when that changes:
  // ticking an activity changes `completedChallenges`, not which ids exist, and
  // the counts below are derived at render time from both.
  useEffect(() => {
    if (editMode || !atContents) {
      setProgress(null)
      return
    }
    const key = navState.currentBookUrl
    let cancelled = false

    collectBookProgressIds(key)
      .then(tree => { if (!cancelled) setProgress({ key, tree }) })
      .catch(() => { if (!cancelled) setProgress({ key, tree: { ids: [], byChild: {} } }) })

    return () => { cancelled = true }
  }, [navState.currentBookUrl, atContents, editMode])

  const previousSection = sectionSiblings?.key === sectionKey ? sectionSiblings.previous : null
  const nextSection = sectionSiblings?.key === sectionKey ? sectionSiblings.next : null

  const bookProgress = progress?.key === sectionKey ? progress.tree : null

  /** Completed / total for a sub-book row, or null until its ids have arrived. */
  const sectionProgress = useCallback((childKey: string) => {
    const ids = bookProgress?.byChild[childKey]
    if (!ids) return null
    return { done: ids.filter(isCompleted).length, total: ids.length }
  }, [bookProgress, isCompleted])

  // The percentage is the whole book's, so it is only honest at the root — a
  // section's own contents would report a figure for that section alone.
  const overallProgress = navState.breadcrumb.length === 0 && bookProgress && bookProgress.ids.length > 0
    ? {
        done: bookProgress.ids.filter(isCompleted).length,
        total: bookProgress.ids.length,
      }
    : null
  const overallPercent = overallProgress
    ? Math.round((overallProgress.done / overallProgress.total) * 100) : 0

  return (
    <div className="flex flex-col h-full overflow-hidden text-xs select-none">
      {/* Header */}
      <div className="bg-slate-900 py-1.5 px-2 border-b border-slate-700 flex-shrink-0 flex items-center gap-1">
        {/* Back arrow */}
        <button type="button"
          onClick={navigateUp}
          title="Go back"
          className="text-slate-400 hover:text-slate-200 p-0.5 flex-shrink-0">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        {/* Breadcrumb */}
        <div className="flex-1 flex items-center gap-0.5 overflow-hidden">
          {crumbItems.map((item, i) => (
            <span key={i} className="flex items-center gap-0.5 min-w-0">
              {i > 0 && <span className="text-slate-600 flex-shrink-0">›</span>}
              <button type="button"
                onClick={() => item.index === -1 ? onNavStateChange({ ...navState, currentBookUrl: navState.rootUrl, breadcrumb: [], activeChallengeId: null }) : navigateToCrumb(item.index)}
                onContextMenu={e => openLinkMenu(e, null)}
                className={`truncate hover:text-slate-200 transition-colors min-w-0 ${i === crumbItems.length - 1 ? 'text-slate-200' : 'text-slate-500'}`}
                title={item.label}>
                {item.label}
              </button>
            </span>
          ))}
          {navState.activeChallengeId && activeChallenge && (
            <span className="flex items-center gap-0.5 min-w-0">
              <span className="text-slate-600 flex-shrink-0">›</span>
              <span className="truncate text-slate-200 min-w-0" title={activeChallenge.name}
                onContextMenu={e => openLinkMenu(e, activeChallenge.id)}>{activeChallenge.name}</span>
            </span>
          )}
        </div>

        {/* Prev / next (challenges only) */}
        {navState.activeChallengeId && (
          <>
            <button type="button" onClick={() => handlePrevNext(-1)} disabled={!previousTarget}
              aria-label="Previous exercise"
              title={previousTarget ? `Previous exercise: ${previousTarget.challenge.name}` : 'No previous exercise'}
              className="text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed p-0.5 flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7 7-7m-7 7h18" />
              </svg>
            </button>
            <button type="button" onClick={() => handlePrevNext(1)} disabled={!nextTarget}
              aria-label="Next exercise"
              title={nextTarget ? `Next exercise: ${nextTarget.challenge.name}` : 'No next exercise'}
              className="text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed p-0.5 flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7-7 7m7-7H3" />
              </svg>
            </button>
          </>
        )}

        {/* Prev / next section (contents of a sub-book) */}
        {atContents && (previousSection || nextSection) && (
          <>
            <button type="button" onClick={() => handleSectionNav(-1)} disabled={!previousSection}
              aria-label="Previous section"
              title={previousSection ? `Previous section: ${previousSection.name}` : 'No previous section'}
              className="text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed p-0.5 flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7 7-7m-7 7h18" />
              </svg>
            </button>
            <button type="button" onClick={() => handleSectionNav(1)} disabled={!nextSection}
              aria-label="Next section"
              title={nextSection ? `Next section: ${nextSection.name}` : 'No next section'}
              className="text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed p-0.5 flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7-7 7m7-7H3" />
              </svg>
            </button>
          </>
        )}

        {/* Options menu — also at contents level, where "Reset book" belongs */}
        <div className="relative flex-shrink-0">
          <button type="button" title="Options" onClick={() => setShowDotMenu(o => !o)}
            className="text-slate-400 hover:text-slate-200 p-0.5">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
            </svg>
          </button>
          {showDotMenu && (
            <div className="absolute right-0 top-full mt-1 z-50 bg-slate-800 border border-slate-600 rounded shadow-xl py-1 min-w-[170px]"
              onMouseLeave={() => setShowDotMenu(false)}>
              <button type="button" onClick={() => adjustFontSize(1)}
                disabled={bookFontSize === BOOK_FONT_SIZES[BOOK_FONT_SIZES.length - 1]}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-700 text-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors">
                Increase font size
              </button>
              <button type="button" onClick={() => adjustFontSize(-1)}
                disabled={bookFontSize === BOOK_FONT_SIZES[0]}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-700 text-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors">
                Decrease font size
              </button>
              <div className="border-t border-slate-700 my-1" />
              {navState.activeChallengeId && (
                <button type="button" onClick={() => void handleReset()}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-700 text-slate-300 transition-colors">
                  Reset challenge
                </button>
              )}
              {onResetBook && (
                <button type="button" onClick={() => void handleResetBook()}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-700 text-slate-300 transition-colors">
                  Reset book
                </button>
              )}
            </div>
          )}
        </div>

        {/* Close book */}
        <button type="button" onClick={onClose} title="Close book"
          className="text-slate-500 hover:text-slate-200 p-0.5 flex-shrink-0 ml-0.5">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <TestResultsBar
          result={testResult}
          isRunning={isTestRunning}
          status={testStatus}
          onClose={onClearTestResult}
        />
        <div className={`flex-1 min-h-0 flex flex-col ${editMode && navState.activeChallengeId && !guideLoading ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {loading && (
            <div className="flex items-center justify-center py-8 text-slate-500">
              <svg className="w-4 h-4 animate-spin mr-2" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Loading…
            </div>
          )}
          {error && !loading && (
            <div className="p-3 text-red-400">{error}</div>
          )}

          {/* Challenge instructions */}
          {!loading && !error && navState.activeChallengeId && (
            <div className={editMode && activeChallenge?.guide && !guideLoading ? 'p-2 flex-1 min-h-0 flex flex-col' : 'p-3'}>
              {guideLoading ? (
                <div className="text-slate-500 flex items-center gap-1">
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Loading guide…
                </div>
              ) : editMode && activeChallenge?.guide ? (
                <GuideEditor
                  key={activeChallenge.id}
                  initialMarkdown={guideMarkdown}
                  onSave={md => onSaveGuide?.(activeChallenge.guide!, md)}
                />
              ) : guideFormat === 'text' || isSimpleBook ? (
                // A .txt guide is exactly what it says — a simple learning book's
                // instructions are typed in Notepad, and running them through the
                // markdown renderer would eat the asterisks and underscores that
                // a teacher writing about Python is very likely to use. Unless the
                // file opened with `#! markdown`, which asks for exactly that.
                <div className={`text-slate-300 leading-relaxed book-font-${bookFontSize}`}>
                  {isSimpleBook && activeChallenge && (
                    <div className="mb-2 font-semibold text-slate-200">{activeChallenge.name} Instructions</div>
                  )}
                  {guideFormat === 'markdown' && guideMarkdown.trim() ? (
                    <div dangerouslySetInnerHTML={{ __html: renderMarkdown(guideMarkdown, previewSvg, previewLoading) }} />
                  ) : (
                    <div className="whitespace-pre-wrap">
                      {guideMarkdown.trim() ||
                        (isSimpleBook ? SIMPLE_BOOK_NO_INSTRUCTIONS : guideMarkdown)}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`text-slate-300 leading-relaxed book-font-${bookFontSize}`}
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(guideMarkdown, previewSvg, previewLoading) }}
                />
              )}
            </div>
          )}

          {/* Whole-book progress — the root of the book only */}
          {!loading && !error && !navState.activeChallengeId && manifest && overallProgress && (
            <div className="px-3 py-2 border-b border-slate-700/60 flex items-center gap-2"
              title={`${overallProgress.done} of ${overallProgress.total} activities completed`}>
              <div className="flex-1 h-1.5 rounded-full bg-slate-500/25 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                  style={{ width: `${overallPercent}%` }} />
              </div>
              <span className="text-[10px] text-slate-400 tabular-nums flex-shrink-0">
                {overallPercent}% complete
              </span>
            </div>
          )}

          {/* Book/challenge list */}
          {!loading && !error && !navState.activeChallengeId && manifest && (
            <div className="py-1">
              {manifest.children.map((child, i) => {
                if (isBookRef(child)) {
                  // A section's own state: every activity beneath it ticked, some
                  // of them, or none. An empty section has nothing to report.
                  const sectionDone = sectionProgress(`${i}-${child.id}`)
                  const sectionLabel = sectionDone && sectionDone.total > 0
                    ? `${child.name} — ${sectionDone.done} of ${sectionDone.total} completed` : child.name
                  return (
                    <button type="button" key={`${i}-${child.id}`}
                      onClick={() => void navigateInto(child.bookLink, child.name)}
                      onContextMenu={e => openLinkMenu(e, child.id)}
                      title={sectionLabel}
                      className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-slate-700 transition-colors text-slate-300 hover:text-slate-100">
                      <svg className="w-4 h-4 text-sky-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                      </svg>
                      <span className="flex-1 truncate text-xs">{child.name}</span>
                      {sectionDone && sectionDone.total > 0 && sectionDone.done > 0 && (
                        sectionDone.done === sectionDone.total
                          ? <CompletedTick />
                          : (
                            <span className="flex items-center gap-1 flex-shrink-0">
                              <ProgressRing done={sectionDone.done} total={sectionDone.total} />
                              <span className="text-[9px] text-slate-400 tabular-nums">
                                {sectionDone.done}/{sectionDone.total}
                              </span>
                            </span>
                          )
                      )}
                      <svg className="w-3 h-3 text-slate-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  )
                }
                const kind = exerciseKind(child)
                const done = editMode ? (transientTicks?.has(child.id) ?? false) : isCompleted(child.id)

                if (editMode) {
                  const isRenaming = renamingId === child.id
                  const canUp = i > 0
                  const canDown = i < manifest.children.length - 1
                  const commitRename = () => {
                    const name = renameDraft.trim()
                    if (name && name !== child.name) onRenameExercise?.(child.id, name)
                    setRenamingId(null)
                  }
                  return (
                    <div key={`${i}-${child.id}`} onContextMenu={e => openLinkMenu(e, child.id)}
                      className="group flex items-center gap-1 px-2 py-1.5 hover:bg-slate-700/60 transition-colors">
                      {/* Rename (pencil) */}
                      <button type="button" title="Rename exercise"
                        onClick={() => { setRenamingId(child.id); setRenameDraft(child.name) }}
                        className="text-slate-500 hover:text-sky-300 p-0.5 flex-shrink-0">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      {/* Example / task / Parsons puzzle */}
                      <button type="button" title={`${KIND_LABELS[kind].label} — click to change what kind of exercise this is`}
                        aria-label={`Exercise kind: ${KIND_LABELS[kind].label}`}
                        onMouseDown={e => e.stopPropagation()}
                        onClick={e => openKindMenu(e, child.id, kind)}
                        className="flex-shrink-0 rounded p-0.5 hover:bg-slate-500/20">
                        <KindIcon kind={kind} />
                      </button>
                      {isRenaming ? (
                        <input autoFocus value={renameDraft} onChange={e => setRenameDraft(e.target.value)}
                          aria-label="Exercise name" title="Exercise name"
                          onBlur={commitRename}
                          onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null) }}
                          className="flex-1 min-w-0 bg-slate-900 border border-slate-600 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-sky-400" />
                      ) : (
                        <button type="button" onClick={() => enterChallenge(child)}
                          className="flex-1 min-w-0 text-left truncate text-xs text-slate-300 hover:text-slate-100">
                          {child.name}
                          {done && <span className="ml-1 text-emerald-400">✓</span>}
                          {kind !== 'example' && <span className="ml-1"><KindTag kind={kind} /></span>}
                        </button>
                      )}
                      {/* Up / down / delete */}
                      <div className="flex items-center flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity">
                        <button type="button" title="Move up" disabled={!canUp} onClick={() => onMoveExercise?.(child.id, -1)}
                          className="text-slate-500 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed p-0.5">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" /></svg>
                        </button>
                        <button type="button" title="Move down" disabled={!canDown} onClick={() => onMoveExercise?.(child.id, 1)}
                          className="text-slate-500 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed p-0.5">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                        </button>
                        <button type="button" title="Delete exercise" onClick={() => void handleDeleteExercise(child)}
                          className="text-slate-500 hover:text-red-400 p-0.5">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </div>
                  )
                }

                return (
                  <button type="button" key={`${i}-${child.id}`}
                    onClick={() => enterChallenge(child)}
                    onContextMenu={e => openLinkMenu(e, child.id)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-slate-700 transition-colors text-slate-300 hover:text-slate-100">
                    <KindIcon kind={kind} />
                    <span className="flex-1 truncate text-xs">{child.name}</span>
                    {done && <CompletedTick />}
                    {!done && <KindTag kind={kind} />}
                  </button>
                )
              })}

              {editMode && (
                <button type="button" onMouseDown={e => e.stopPropagation()} onClick={e => openKindMenu(e, null, null)}
                  className="mt-1 w-full flex items-center gap-2 px-3 py-2 text-left text-sky-400 hover:text-sky-300 hover:bg-slate-700/60 transition-colors border-t border-slate-700/60">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                  </svg>
                  <span className="text-xs font-medium">Add exercise</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {kindMenu && (
        <div className="fixed z-50 bg-slate-800 border border-slate-600 rounded shadow-2xl py-1 text-xs w-[230px]"
          role="menu" aria-label={kindMenu.id ? 'Exercise kind' : 'Add exercise'}
          style={{ left: kindMenu.x, top: kindMenu.y }}
          onMouseDown={e => e.stopPropagation()}>
          {kindMenu.id === null && <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-slate-500">Add…</div>}
          {(['example', 'task', 'parsons'] as const).map(k => (
            <button key={k} type="button" role="menuitem"
              onClick={() => {
                const target = kindMenu.id
                setKindMenu(null)
                if (target === null) onAddExercise?.(undefined, k)
                else if (k !== kindMenu.current) onSetExerciseType?.(target, k)
              }}
              className={`w-full flex items-start gap-2 px-3 py-1.5 text-left hover:bg-slate-700 ${k === kindMenu.current ? 'bg-slate-700/60' : ''}`}>
              <KindIcon kind={k} className="w-4 h-4 mt-0.5" />
              <span className="flex-1">
                <span className="block text-slate-200">{KIND_LABELS[k].label}{k === kindMenu.current ? ' ✓' : ''}</span>
                <span className="block text-[10px] text-slate-500">{KIND_LABELS[k].detail}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {linkMenu && (
        <div className="fixed z-50 bg-slate-800 border border-slate-600 rounded shadow-2xl py-1 text-xs min-w-[200px]"
          style={{ left: linkMenu.x, top: linkMenu.y }}
          onMouseDown={e => e.stopPropagation()}>
          <button type="button"
            onClick={() => {
              // The root book's name, not the sub-book currently being browsed —
              // student links always name the root (completion keys depend on it).
              const bookLabel = navState.breadcrumb[0]?.name ?? manifest?.name ?? 'This learning book'
              onCreateStudentLink?.({ id: linkMenu.id, bookLabel })
              setLinkMenu(null)
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-slate-700 text-slate-300 transition-colors">
            Create student link to here…
          </button>
        </div>
      )}
    </div>
  )
}
