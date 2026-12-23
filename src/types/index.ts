import type { TabGroupPrefs } from '../utils/tabGroup'

export type Theme = 'dark' | 'light'
export type RuntimeKey = 'trace-worker' | 'main-thread'
export type DiagramView = 'hierarchy' | 'outline' | 'uml' | 'notes' | 'inputs'
/**
 * A surface of the Display pane — every kind of visual program output.
 * 'canvas' is the shared main-thread canvas (pygame and the pyo-js turtle),
 * 'turtle' is the Basthon SVG turtle, 'stdctx' is the sys.stdctx canvas, and
 * 'plot' holds the PNGs matplotlib renders with Agg.
 */
export type DisplaySurface = 'canvas' | 'tkinter' | 'turtle' | 'stdctx' | 'plot'
/** How big the Display pane shows its surfaces: shrunk to fit, or a percentage of actual size. */
export type DisplayZoom = 'fit' | number

/**
 * One chart on the Display pane's Plot surface.
 *
 * matplotlib (and seaborn, which draws through it) renders a finished PNG with
 * Agg. plotly has no static renderer available in wasm — kaleido is a native
 * binary — so it produces the interactive HTML document it was always going to,
 * and the pane shows it in a sandboxed iframe.
 */
export type PlotFigure =
  | { kind: 'image'; uri: string }
  | { kind: 'html'; html: string }
/**
 * Which turtle a program gets. 'cpython' is CPython's own turtle.py, drawn by
 * Coder's tkinter (the default); the other two are the older hand-written
 * turtles, kept as choices: a canvas one on the main thread and an SVG one
 * that can be debugged but does not animate.
 */
export type TurtleMode = 'cpython' | 'pyo-js-turtle' | 'basthon-svg'
export type InputMode = 'inline-console' | 'input-bar' | 'popup-dialog'
export type ViewMode = 'minimal' | 'developer'

/** An editor breakpoint. `condition` is a Python boolean expression; empty = unconditional. */
export interface Breakpoint {
  enabled: boolean
  condition: string
}

export interface AppSettings {
  turtleMode: TurtleMode
  inputMode: InputMode
  useFixedInputs: boolean
  inlineTraceValues: boolean
  /** Keep the run view on screen when a Run ends, with a bar to go back, instead of restoring the layout at once. */
  stayOnRunView: boolean
  /** Jedi's suggestions in the editor (utils/completion.ts). */
  autocomplete: boolean
}

export interface LayoutPrefs {
  viewMode: ViewMode
  visiblePanels: PanelVisibility
  leftSidebarCollapsed: boolean
  rightSidebarCollapsed: boolean
  /** % of the output region given to the Console while editing (rest is the Display pane). */
  displaySplit: number
  /** The same split during a full-run presentation, where the region fills the screen. */
  presentationDisplaySplit: number
  /** The code editor folded to its header strip; honoured only where a neighbour can take its height. */
  editorCollapsed: boolean
  /** The console folded to its header strip; likewise. */
  consoleCollapsed: boolean
  /** Which of the central column's panels share one tabbed panel (utils/tabGroup.ts). */
  tabGroup: TabGroupPrefs
}

export interface NamedLayout {
  name: string
  visiblePanels: PanelVisibility
  leftWidth: number
  fsSidebarWidth: number
  leftSidebarSplit: number
  inspectorSplit: number
  bookPanelWidth: number
  viewMode?: ViewMode
  leftSidebarCollapsed?: boolean
  rightSidebarCollapsed?: boolean
  centerVerticalSplit?: number
  /** Right-sidebar section heights in px; the book keeps its 75% default when absent. */
  bookSectionHeight?: number | null
  teacherSectionHeight?: number
  displaySplit?: number
  presentationDisplaySplit?: number
  editorCollapsed?: boolean
  consoleCollapsed?: boolean
  tabGroup?: TabGroupPrefs
}

export interface PanelVisibility {
  code: boolean
  visualizer: boolean
  diagram: boolean
  notes: boolean
  output: boolean
  filesystem: boolean
  teacherTools: boolean
}

// ── Virtual File System types ──────────────────────────────────────────────

export interface VFSFilesystem {
  id: string
  name: string
  createdAt: number
  /**
   * Where its files came from, when that is an online address: the copy stays
   * connected to it, so a revisit can resume or reset it.
   */
  source?: FilesystemSource
  /** A filesystem that lasts only as long as the tab that made it. */
  temporary?: { session: string }
  /**
   * A learning book being written in this browser (`__booksrc__:` filesystems
   * only). Its files exist nowhere else, so it is listed for reopening — to
   * edit or to try as a student — and never deleted to make room for another.
   */
  authoredBook?: { title: string }
}

export interface FilesystemSource {
  url: string
  /** What a single shared file is called, when its address does not say. */
  name?: string
  /** `sharedFilesDigest` of what was fetched when the copy was last made. */
  digest: string
}

export interface VFSEntry {
  id: string
  fsId: string
  parentPath: string
  path: string
  name: string
  type: 'file' | 'folder'
  content?: ArrayBuffer
  mimeType?: string
  size?: number
  modifiedAt: number
}

// A filesystem mutation to mirror onto a connected local OS folder.
export type LocalFolderSyncOp =
  | { kind: 'write'; path: string; content: ArrayBuffer }
  | { kind: 'mkdir'; path: string }
  | { kind: 'delete'; path: string }
  | { kind: 'rename'; path: string; newName: string }

export interface VFSFile {
  path: string
  content: ArrayBuffer
  mimeType: string
}

export interface InputRequest {
  id: number
  prompt: string
}

export interface SabRef {
  sab: SharedArrayBuffer
  int32: Int32Array
  uint8: Uint8Array
}

// ── Inspector types ────────────────────────────────────────────────────────

export type InspectorNodeKind = 'primitive' | 'sequence' | 'mapping' | 'object' | 'scope' | 'reference'

export interface InspectorNode {
  kind: InspectorNodeKind
  type: string
  summary?: string
  value?: string | number | boolean | null
  items?: Array<{ label: string; value: InspectorNode }>
  length?: number
  truncated?: boolean
  entries?: Array<{ label: string; value: InspectorNode }>
  attrs?: Array<{ label: string; value: InspectorNode }>
}

export interface InspectorScopeData {
  label: string
  node: InspectorNode
}

export interface InspectorData {
  key: string
  label: string
  views: {
    locals?: InspectorScopeData
    globals?: InspectorScopeData
  }
}

export interface SimState {
  Inspector: InspectorData
}

export type InspectorPathSegment = { index: number; label: string }
export type InspectorPath = InspectorPathSegment[]

// ── Code analysis types ────────────────────────────────────────────────────

export interface FunctionDef {
  type: 'def'
  name: string
  className: string
  key: string
  interface: string
  line: number
  indent: number
}

export interface ClassDef {
  type: 'class'
  name: string
  interface: string
  line: number
  indent: number
  methods: FunctionDef[]
}

export type StructureItem = ClassDef | FunctionDef

export interface StructureModel {
  items: StructureItem[]
  definitionByKey: Record<string, FunctionDef>
  orderedDefinitions: FunctionDef[]
}

// ── Diagram types ──────────────────────────────────────────────────────────

export interface CompositionEdge {
  attr: string
  target: string
  rawTargets: string[]
}

export interface ClassRecord {
  name: string
  line: number
  bases: string[]
  primaryBase: string | null
  attributeTargets: Record<string, Set<string>>
  compositionTargets: CompositionEdge[]
}

export interface DiagramModel {
  classes: ClassRecord[]
  classByName: Record<string, ClassRecord>
  childMap: Record<string, string[]>
  inheritanceRoots: string[]
  compositionGroups: Array<{ owner: string; edges: CompositionEdge[] }>
  lineages: Record<string, string[]>
}

export interface FunctionRecord {
  name: string
  line: number
  calls: string[]
}

export interface HierarchyModel {
  functionDefs: Record<string, FunctionRecord>
  orderedNames: string[]
  roots: string[]
}

// ── Outline types ──────────────────────────────────────────────────────────

export type OutlineNodeKind = 'class' | 'method' | 'function' | 'attribute' | 'global' | 'constant' | 'local' | 'parameter'

export interface OutlineNode {
  id: string
  kind: OutlineNodeKind
  name: string
  line: number
  owner?: string
  children: OutlineNode[]
}

export interface OutlineModel {
  roots: OutlineNode[]
  lines: number
}

// ── Worker message types ───────────────────────────────────────────────────

export type WorkerMessage =
  | { type: 'trace'; line: number; func: string; cls: string; state: string; turtleSvg?: string; watchValues?: Record<string, InspectorNode> }
  | { type: 'print'; text: string }
  | { type: 'error'; error: string; files?: Array<{ path: string; content: ArrayBuffer; mimeType: string }> }
  | { type: 'done'; files?: Array<{ path: string; content: ArrayBuffer; mimeType: string }> }
  | { type: 'input'; prompt: string }
  | { type: 'turtle_update'; svg: string }

// ── Book / learning types ──────────────────────────────────────────────────

export interface BookRef {
  id: string
  name: string
  bookLink: string
}

export interface BookAdditionalFile {
  /** The path the exercise sees, inside its own challenge filesystem. */
  filename: string
  visible: boolean
  /**
   * Students can look at it but not change it: the activity depends on what it
   * holds. A run's changes to it are not kept either.
   */
  readOnly?: boolean
}

export interface BookTestOutputReq {
  pattern?: string
  typ?: string        // '+' | '-' | 'c+' | 'c-' | 'f+' | 'f-' | 's+' | 's-' | 't' | 'p5' | 'chart'
  ignore?: string     // flags: 'w'=whitespace 'c'=case 'p'=punctuation
  count?: number | string
  statement?: string
  filename?: string
  /** p5: how many times draw() runs before the pictures are compared (default 1). */
  frames?: number | string
  /** p5: where the mouse is (mouse_x, mouse_y) while the sketch runs. */
  mouse?: [number, number]
  /** p5: whether a mouse button is held down (mouse_is_pressed). */
  pressed?: boolean | string
  /** chart: compare the series' colours too (off by default). */
  colours?: boolean | string
}

export interface BookTestCase {
  in?: string | Array<string | number>
  out?: string | BookTestOutputReq[]
  reveal?: boolean
}

/** Solution reference (pythonsponge convention). `file` is a relative .py path. */
export interface BookSolution {
  file: string
  showSolution?: number | boolean
}

export interface BookChallenge {
  id: string
  name: string
  guide?: string
  /**
   * How to render the guide when its extension does not say. Only set by a
   * simple learning book whose `.txt` opens with `#! markdown`; otherwise a
   * `.txt` guide is plain text and anything else is markdown.
   */
  guideFormat?: 'markdown' | 'text'
  py?: string
  isExample?: string | boolean
  tests?: BookTestCase[]
  additionalFiles?: BookAdditionalFile[]
  typ?: string
  /** A Parsons puzzle's settings (`typ: 'parsons'`); see utils/parsons.ts. */
  parsons?: BookParsonsSettings
  sol?: BookSolution
}

export interface BookParsonsSettings {
  /** Who sets indentation: the answer's own, or the student (the default). */
  indent?: 'given' | 'student'
}

// ── Test runner result types ───────────────────────────────────────────────

export interface TesterRunOutput {
  output: string
  error: string | null
  statementResults: Record<string, string>
  fileContents: Record<string, string | null>
  turtleSvg?: string
  solutionTurtleSvgs?: Record<string, string>
  /** p5 comparisons, by p5ReqKey (utils/p5Compare.ts). */
  p5Results?: Record<string, P5Comparison>
  /** Chart comparisons, by chartReqKey (utils/chartCheck.ts). */
  chartResults?: Record<string, ChartComparison>
}

/** A program's charts compared with its solution's (src/python/coder_charts.py). */
export interface ChartComparison {
  passed: boolean
  /** In words, for the student: the one difference, or how many there are. */
  message: string
  /** Each difference in words, most important first (a handful at most). */
  differences: string[]
  /** PNG data URLs of the first matplotlib chart, sent only for a failed comparison. */
  expected?: string
  actual?: string
}

/** A p5 sketch's drawing compared with its solution's (utils/p5Compare.ts). */
export interface P5Comparison {
  passed: boolean
  /** How the pictures were compared. */
  method: 'pixels' | 'operations'
  /** Pixels that differ (method 'pixels'). */
  mismatched?: number
  total?: number
  /** In words, for the student: what went wrong, if it did. */
  message: string
  /** PNG data URLs, sent only for a failed comparison so the student can see the difference. */
  expected?: string
  actual?: string
  diff?: string
}

export interface TestReqResult {
  passed: boolean
  typ: string
  pattern: string
  ignore: string
  count: number
  statement?: string
  filename?: string
  p5?: P5Comparison
  chart?: ChartComparison
}

export interface TestCaseResult {
  caseIndex: number
  passed: boolean
  reveal: boolean
  inputs: Array<string | number>
  out: string | BookTestOutputReq[]
  output?: string
  error?: string
  reqResults: TestReqResult[]
}

export interface OverallTestResult {
  allPassed: boolean
  results: TestCaseResult[]
  /** Why it failed, in words, shown beside the summary: what a Parsons puzzle
   *  has instead of test cases to show. */
  reasons?: string[]
}

export type BookChild = BookRef | BookChallenge

export interface BookManifest {
  id?: string
  name?: string
  children: BookChild[]
}

export interface BreadcrumbEntry {
  name: string
  bookUrl: string
}

export interface BookNavState {
  rootUrl: string
  currentBookUrl: string
  breadcrumb: BreadcrumbEntry[]
  activeChallengeId: string | null
}

// ── Diagram layout types ───────────────────────────────────────────────────

export interface DiagramMetrics {
  fontSize: number
  scale: number
  charWidth: number
  labelPadding: number
  nodeHeight: number
  nodeGap: number
  levelGap?: number
  rootGap: number
  busOffset: number
  minNodeWidth: number
  maxNodeWidth?: number
}

export interface LayoutNode {
  name: string
  x: number
  y: number
  width: number
  children: LayoutNode[]
}
