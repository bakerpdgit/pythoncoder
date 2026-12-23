import { useState, useEffect, useRef, useMemo, useCallback, useDeferredValue, startTransition, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import TracerWorker from './workers/tracer.worker.ts?worker'
import TesterWorker from './workers/tester.worker.ts?worker'
import tracerWorkerUrl from './workers/tracer.worker.ts?worker&url'
import testerWorkerUrl from './workers/tester.worker.ts?worker&url'
import CompletionWorker from './workers/completion.worker.ts?worker'
import completionWorkerUrl from './workers/completion.worker.ts?worker&url'
import { CompletionClient, registerPythonCompletion } from './utils/completion'
import Editor, { type Monaco, loader } from '@monaco-editor/react'

// In dev, use the locally-installed monaco-editor instead of CDN to avoid the
// 404 source map error (jsdelivr serves the bundle with a sourceMappingURL that
// points to a path that doesn't exist on that CDN).
if (import.meta.env.DEV) {
  import('monaco-editor').then(m => loader.config({ monaco: m }))
}
import type { editor as MonacoEditor } from 'monaco-editor'
import {
  buildPythonStructureModel, analyzePythonClasses, analyzePythonFunctions,
  analyzePythonOutline, cleanCodeText, codeUsesPygame, codeUsesStdctx, codeUsesTurtle, codeUsesTurtleKeyboard, detectPlottingLibs, detectSpongeLibs, getExpandableOutlineIds, micropipPackagesFor, pyodidePackagesFor,
} from './utils/codeAnalysis'
import { programPythonFiles } from './utils/importGraph'
import { runProgramPython } from './utils/programExit'
import { getStoredTheme, getStoredNoteOverrides, persistNoteOverrides, getStoredSettings, persistSettings, getStoredBookNavState, persistBookNavState, getStoredFixedInputs, persistFixedInputs, getStoredEditorFontSize, persistEditorFontSize, getStoredConsoleFontSize, persistConsoleFontSize, getStoredDisplayZoom, persistDisplayZoom, getStoredWatches, persistWatches, getStoredNamedLayouts, persistNamedLayouts, getStoredCompletions, persistCompletion, clearCompletionsForBook, getStoredParsonsState, persistParsonsState, clearParsonsState, clearParsonsStateForBook, getStoredLayoutPrefs, persistLayoutPrefs, layoutPanelsToPersist, defaultPanelsForView, MINIMAL_VISIBLE_PANELS, DEFAULT_DISPLAY_SPLIT, DEFAULT_PRESENTATION_DISPLAY_SPLIT, DISPLAY_SPLIT_MIN, DISPLAY_SPLIT_MAX } from './utils/storage'
import { triggerDownload, getBaseFileStem } from './utils/download'
import { buildCommentExport, buildDocstringExport, replaceExistingDocstring, getDefinitionNote, getDefaultDefinitionNote, sanitizeNoteText } from './utils/export'
import { loadMainThreadPyodide, resetMainThreadPyodide, PYGAME_MAIN_THREAD_BOOTSTRAP, TURTLE_CANVAS_BOOTSTRAP, TURTLE_SVG_BOOTSTRAP, SVG_TURTLE_WORKER_SETUP, STDCTX_MAIN_THREAD_BOOTSTRAP } from './utils/mainThread'
import { currentIsolationEnvironment, diagnoseIsolationProblem, isolationProblemMessage } from './utils/isolationStatus'
import { MAIN_THREAD_INPUT_BOOTSTRAP, browserSupportsJspi, mainThreadInputSummary, promptWithRecentOutput, rememberRecentOutput } from './utils/mainThreadInput'
import { fetchBookManifest, findFirstBookChallenge, findBookTargetById, getOrCreateChallengeFs, readOnlyPathsOf, getHiddenPathsForFs, isChallengeFsName, resolveBookShareSource, collectBookChallengeIds, deleteChallengeFilesystems, isBookUrl, isBookRef, getBookFsDisplayName, BOOK_FS_PREFIX, BOOK_SRC_PREFIX } from './utils/bookLoader'
import {
  ensureDefaultFilesystem, getAllFiles, syncFilesFromPyodide, writeFile,
  isTextMime, guessMimeType, mountFilesToPyodide, readFilesFromPyodide,
  getEntryByPath, cleanFilesFromPyodide, loadFilesystemFromUrl, createFilesystemFromFiles,
  getFilesystem, updateFilesystemMeta, replaceFilesystemContents,
  createFilesystem, deleteFilesystem, listFilesystems, importFileMapToFs, downloadEntryAsZip, repairOrphanedFiles,
} from './utils/virtualFS'
import { buildVfsPreviewUrl, ensureVfsPreviewServiceWorker, isHtmlFile } from './utils/htmlPreview'
import {
  parseParsonsSource, shuffledArrangement, migrateArrangement, assembleCode, gradeParsons,
  parsonsLineRoles, setParsonsRole, parsonsSummary, isParsonsMarker,
} from './utils/parsons'
import type { ParsonsArrangement, ParsonsFeedback, ParsonsProblem, ParsonsSettableRole } from './utils/parsons'
import { ParsonsView } from './components/ParsonsView'
import { FileSystemPanel } from './components/FileSystemPanel'
import { BookPanel } from './components/BookPanel'
import { TeacherToolsPanel } from './components/TeacherToolsPanel'
import { TestEditor } from './components/editors/TestEditor'
import { BookJsonEditor } from './components/editors/BookJsonEditor'
import * as bookEdit from './utils/bookEditStore'
import type { BookEditSession } from './utils/bookEditStore'
import { HtmlPreviewDialog } from './components/HtmlPreviewDialog'
import { SaveFileDialog } from './components/dialogs/SaveFileDialog'
import { StudentLinkDialog, type PendingBookResource, type StudentLinkSource } from './components/dialogs/StudentLinkDialog'
import { ShareCodeDialog, type ShareScope, type ShareSource } from './components/dialogs/ShareCodeDialog'
import { decodeSharePayload, isTextContent, payloadFileMap, readHostedBookContext, readShareFragment, sharedFilesDigest, type SharedBookContext } from './utils/codeShare'
import { describeSharedFiles, fetchSharedFiles } from './utils/sharedResource'
import { detectResourceKind } from './utils/resourceKind'
import { addressLabel, filesystemLabel, uniqueFilesystemName, validateFilesystemName } from './utils/filesystemNames'
import { currentSession, staleTemporaryFilesystemsNow, startSessionHeartbeat } from './utils/tempFilesystem'
import { getExplanation, getDefinitionKey } from './data/explanations'
import { ThemeToggleButton } from './components/ui/ThemeToggleButton'
import { ExecutionModeDialog } from './components/ui/ExecutionModeDialog'
import { PanelVisibilityMenu } from './components/ui/PanelVisibilityMenu'
import { LearningMenu, type LearningTutorial } from './components/ui/LearningMenu'
import { DiagramFontControls } from './components/ui/DiagramFontControls'
import { IconButton } from './components/ui/IconButton'
import { SaveSplitButton, type SaveMode } from './components/ui/SaveSplitButton'
import { FoldButton } from './components/ui/FoldButton'
import { SettingsDialog } from './components/ui/SettingsDialog'
import { TabGroupDialog } from './components/ui/TabGroupDialog'
import { PanelTabStrip } from './components/ui/PanelTabStrip'
import {
  NO_TAB_GROUP, describeTabGroup, groupSlot, resolveGroupTab, sanitiseTabGroup, visibleTabGroup,
  type CenterPanel, type GroupSlot, type TabGroupPrefs,
} from './utils/tabGroup'
import { resolveShortcut, type ShortcutAction } from './utils/shortcuts'
import { HierarchyChart } from './components/diagrams/HierarchyChart'
import { UmlDiagram } from './components/diagrams/UmlDiagram'
import { OutlinePanel } from './components/diagrams/OutlinePanel'
import { DisplayPane } from './components/DisplayPane'
import { shouldShowTurtleScrubber } from './utils/turtleScrubber'
import { InspectorPane } from './components/InspectorPane'
import { ConsoleTerminal, copyTextToClipboard, type ConsoleTerminalHandle } from './components/ConsoleTerminal'
import { type CanvasPaneHandle } from './components/CanvasPane'
import { STDCTX_KEY_BUFFER_SIZE, STDCTX_WORKER_BOOTSTRAP, keyToVirtualKeyCode, processAudioCommand, type StdaudCommand, type StdctxCommand } from './utils/stdctx'
import { MATPLOTLIB_BOOTSTRAP, MATPLOTLIB_FLUSH_CODE } from './utils/matplotlib'
import { PLOTLY_BOOTSTRAP, micropipInstallCode } from './utils/plotly'
import {
  TKINTER_MAIN_THREAD_BOOTSTRAP, TKINTER_WORKER_AFTER_PROGRAM, TKINTER_WORKER_BOOTSTRAP, TKINTER_WORKER_SHUTDOWN,
  codeUsesTkinter, detectP5, detectTkinter, detectTurtle, loadCoderTkFiles, tkFilesForTesting,
} from './utils/tkinter'
import { TkWorkerBridge } from './utils/tkWorkerBridge'
import { TkRenderer } from './utils/tkinterRenderer'
import { createVfsMediaUrlCache, isDirectMediaUrl } from './utils/vfsMediaUrl'
import { TraceTable } from './components/trace/TraceTable'
import { clampDiagramFontSize } from './components/diagrams/diagramLayout'
import {
  TRACE_CMD_STEP_INTO, TRACE_CMD_STEP_OVER, TRACE_CMD_STEP_OUT_BLOCK, TRACE_CMD_CONTINUE,
  DEFAULT_CODE_FILENAME, DIAGRAM_FONT_DEFAULT, DIAGRAM_FONT_MIN, DIAGRAM_FONT_MAX,
  PANEL_OPTIONS, RUNTIME_SHORT_LABELS,
} from './constants'
import type {
  Theme, RuntimeKey, PanelVisibility, InputRequest, SimState, InspectorPath,
  StructureModel, DiagramModel, HierarchyModel, OutlineModel, DiagramView, DisplaySurface, DisplayZoom, PlotFigure, VFSEntry,
  LocalFolderSyncOp,
  AppSettings, BookNavState, BookChallenge, BookManifest, BookTestCase, BookAdditionalFile, NamedLayout, InspectorNode,
  OverallTestResult, TesterRunOutput, ViewMode, Breakpoint, TurtleMode, VFSFilesystem,
} from './types'
import { evaluateAll } from './utils/testMatcher'
import { createTraceSession, maybeAppendTraceCheckpoint, mergeTraceBatch } from './utils/traceLog'
import { resetTraceTablePreferencesForNewSession } from './utils/traceTablePreferences'
import {
  adaptTraceWorkerBatch, finalizeTraceWorkerEnd, finalizeTraceWorkerLimitReached, finalizeTraceWorkerStop, finishTraceSessionSafely,
} from './utils/traceWorkerAdapter'
import type {
  TraceSession, TraceWorkerBatchMessage, TraceWorkerEndMessage, TraceWorkerStopAckMessage,
  TraceWorkerLimitReachedMessage,
} from './types/traceTable'
import { TRACE_TABLE_EVENT_LIMIT } from './types/traceTable'
import { normalizeTestInputs } from './utils/testInputs'
import { getBootVersion, startVersionPolling } from './utils/versionCheck'
import { describeWorkerScript, prepareBlobBoot, startWorker, type WorkerBoot, type WorkerScript } from './utils/workerBoot'
import { githubRepositoryBookUrl } from './utils/bookSource'
import { isRuntimeSourceLocked, RuntimeStartGuard } from './utils/runtimeStartGuard'
import { PYODIDE_RUNTIME_RESET_CODE } from './utils/pyodideReset'
import { stopAndAwaitRuntimeRelease } from './utils/runtimeRelease'
import { isPyodideFatalError, isPyodideUsable, pyodideCrashRetryNote, PYODIDE_CRASHED_AGAIN_NOTE } from './utils/pyodideCrash'
import { createSabChannel, createXhrChannel, ensureSyncServiceWorker, serviceWorkerSyncSupported, type TraceChannel } from './utils/traceChannel'
import {
  decideFallback, fallbackNote, initialWorkerPlan, recallWorkerPlan, rememberWorkerPlan, workerUnavailableMessage,
  type RememberedPlan, type WorkerFailure, type WorkerPlan,
} from './utils/runtimeFallback'
import type { TraceTransport } from './utils/traceSyncProtocol'
import { readDraft, writeDraft, clearDraft, describeDraftTime, type EditorDraft } from './utils/editorDraft'
import { DEFAULT_INDENT, INDENT_CHOICES, describeIndent, detectIndentUnit, reindentEdits, type IndentUnit } from './utils/indentation'
import {
  beginTraceInputTabHandoff, completeTraceInputTabHandoff, type ConsolePanelTab,
} from './utils/traceInputTab'
import { invalidateSimpleBook, isSimpleBookUrl, simpleBookRootUrl } from './utils/simpleBook'
import { getRunModeFromSearch, getShowFirstFromSearch, getSimpleBookFromSearch, type WorkerRunMode } from './utils/urlRunMode'
import { useDialogs } from './components/dialogs/DialogProvider'
import {
  readDirectoryToMap, writeFileToFolderHandle, mkdirInFolderHandle,
  deleteFromFolderHandle, renameInFolderHandle,
} from './utils/localFolderIo'

const MONACO_DARK_THEME: MonacoEditor.IStandaloneThemeData = {
  base: 'vs-dark', inherit: true,
  rules: [
    { token: 'comment', foreground: '64748b' }, { token: 'keyword', foreground: '7dd3fc' },
    { token: 'string', foreground: '86efac' }, { token: 'number', foreground: 'fbbf24' },
  ],
  colors: {
    'editor.background': '#0f172a', 'editorLineNumber.foreground': '#475569',
    'editorLineNumber.activeForeground': '#cbd5e1', 'editorCursor.foreground': '#f8fafc',
    'editorIndentGuide.background1': '#1e293b', 'editorIndentGuide.activeBackground1': '#334155',
    'editor.selectionBackground': '#065f46', 'editor.inactiveSelectionBackground': '#064e3b',
    'editorGutter.background': '#0f172a', 'editorOverviewRuler.border': '#0f172a',
  },
}

const MONACO_LIGHT_THEME: MonacoEditor.IStandaloneThemeData = {
  base: 'vs', inherit: true,
  rules: [
    { token: 'comment', foreground: '64748b' }, { token: 'keyword', foreground: '047857' },
    { token: 'string', foreground: '15803d' }, { token: 'number', foreground: 'b45309' },
  ],
  colors: {
    'editor.background': '#f8fbff', 'editorLineNumber.foreground': '#94a3b8',
    'editorLineNumber.activeForeground': '#334155', 'editorCursor.foreground': '#0f172a',
    'editorIndentGuide.background1': '#dbe4ee', 'editorIndentGuide.activeBackground1': '#94a3b8',
    'editor.selectionBackground': '#bbf7d0', 'editor.inactiveSelectionBackground': '#dcfce7',
    'editorGutter.background': '#f8fbff', 'editorOverviewRuler.border': '#f8fbff',
  },
}

// The editor's font sizes: the header's dropdown, and the steps Ctrl+Shift+> / < take.
const EDITOR_FONT_SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 28, 32, 36, 40]

const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class',
  'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global',
  'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise',
  'return', 'try', 'while', 'with', 'yield',
])

interface TraceWorkerStartSource {
  filesystemId: string
  workingDirectory: string
  sourcePath: string
  code: string
}

const sameTraceWorkerStartSource = (left: TraceWorkerStartSource, right: TraceWorkerStartSource) =>
  left.filesystemId === right.filesystemId
  && left.workingDirectory === right.workingDirectory
  && left.sourcePath === right.sourcePath
  && left.code === right.code

// Build Monaco glyph decorations for the current breakpoints. Shared between the
// [breakpoints] effect and editor (re)mount so glyphs survive an editor remount
// (e.g. after a "run" that hid the code panel).
const buildBreakpointDecorations = (map: Map<number, Breakpoint>): MonacoEditor.IModelDeltaDecoration[] =>
  [...map.entries()].map(([line, bp]) => {
    const classes = ['monaco-breakpoint-glyph']
    if (!bp.enabled) classes.push('monaco-breakpoint-disabled')
    if (bp.condition.trim()) classes.push('monaco-breakpoint-conditional')
    const hover = bp.condition.trim()
      ? `Conditional breakpoint: ${bp.condition}${bp.enabled ? '' : ' (disabled)'}`
      : bp.enabled ? 'Breakpoint' : 'Breakpoint (disabled)'
    return {
      range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
      options: { glyphMarginClassName: classes.join(' '), glyphMarginHoverMessage: { value: hover }, stickiness: 1 },
    }
  })

// The app's workers, as Vite builds them and by address (utils/workerBoot.ts).
const TRACER_SCRIPT: WorkerScript = { create: () => new TracerWorker(), url: tracerWorkerUrl }
const TESTER_SCRIPT: WorkerScript = { create: () => new TesterWorker(), url: testerWorkerUrl }
const COMPLETION_SCRIPT: WorkerScript = { create: () => new CompletionWorker(), url: completionWorkerUrl }

/** Monaco instances that already have Jedi as their Python completion provider. */
const monacoWithCompletion = new WeakSet<object>()
/** Python files bigger than this are not sent to the completion worker. */
const COMPLETION_MAX_FILE_BYTES = 200_000

/**
 * The rung this tab starts on (utils/runtimeFallback.ts): shared memory where
 * the page is isolated, a service worker where it is not, and whatever an
 * earlier run in this tab fell back to. `?transport=sab|xhr|none` picks one,
 * which is how a single rung is tried on a particular browser.
 */
function detectWorkerPlan(): RememberedPlan {
  const remembered = recallWorkerPlan(getBootVersion())
  const plan = initialWorkerPlan({
    hasSharedMemory: typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated === true,
    serviceWorkerSupported: serviceWorkerSyncSupported(),
    forced: new URLSearchParams(window.location.search).get('transport'),
    remembered: remembered?.plan ?? null,
  })
  return { plan, reason: remembered?.plan === plan ? remembered.reason : '' }
}

/**
 * Whether tkinter programs run in the trace worker (and so can be debugged),
 * drawing through utils/tkWorkerBridge.ts as the Python turtle does.
 * `?tk=main` keeps them on the main thread, which is how the two are compared
 * on a particular browser.
 */
const TK_IN_WORKER = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('tk') !== 'main'

/** A run whose Pyodide crashed, and how to start it again. */
type CrashedRun =
  | { runtime: 'trace-worker'; mode: WorkerRunMode }
  | { runtime: 'main-thread'; note?: string }

export default function App() {
  const dialogs = useDialogs()
  const [codeText, setCodeText] = useState('')
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme())
  const [noteOverrides, setNoteOverrides] = useState<Record<string, string>>(() => getStoredNoteOverrides())
  const [codeStatus, setCodeStatus] = useState('No code loaded. Use Load or start typing.')
  const [codeFileName, setCodeFileName] = useState(DEFAULT_CODE_FILENAME)
  const [isEditorReady, setIsEditorReady] = useState(false)
  const [structureModel, setStructureModel] = useState<StructureModel>(() => buildPythonStructureModel(''))
  const [diagramModel, setDiagramModel] = useState<DiagramModel>(() => analyzePythonClasses(''))
  const [hierarchyModel, setHierarchyModel] = useState<HierarchyModel>(() => analyzePythonFunctions(''))
  const [outlineModel, setOutlineModel] = useState<OutlineModel>(() => analyzePythonOutline(''))
  const [isInsightEditing, setIsInsightEditing] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [currentLine, setCurrentLine] = useState(-1)
  const [currentFunc, setCurrentFunc] = useState('')
  const [currentClass, setCurrentClass] = useState('')
  const [simState, setSimState] = useState<SimState | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [isCrossOriginIsolated, setIsCrossOriginIsolated] = useState(false)
  // How this tab runs the trace worker, and why it stepped down if it did.
  // The ref is what a run reads: a fallback changes the rung and starts the
  // next run in the same tick, before React has re-rendered.
  const [workerPlan, setWorkerPlan] = useState<RememberedPlan>(detectWorkerPlan)
  const workerPlanRef = useRef<WorkerPlan>(workerPlan.plan)
  const canUseTraceWorker = workerPlan.plan !== 'none'
  const [inputRequest, setInputRequest] = useState<InputRequest | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [outputLog, setOutputLog] = useState('')
  const [traceSession, setTraceSession] = useState<TraceSession | null>(null)
  const [activeRuntime, setActiveRuntime] = useState<RuntimeKey | ''>('')
  const [mainThreadStatus, setMainThreadStatus] = useState('Main-thread runtime is ready.')
  const [isPygameRunActive, setIsPygameRunActive] = useState(false)
  const [isTurtleCanvasRunActive, setIsTurtleCanvasRunActive] = useState(false)
  const [isSvgTurtleRunActive, setIsSvgTurtleRunActive] = useState(false)
  const [isTkinterRunActive, setIsTkinterRunActive] = useState(false)
  // Latched once a tkinter program has opened a window, so it stays on screen
  // (inert) after the program ends, as a pygame frame or turtle drawing does.
  const [hasTkinterOutput, setHasTkinterOutput] = useState(false)
  // Latched once a pygame/turtle-canvas run has started, so the final frame stays
  // on screen after the run ends (mirrors hasCanvasOutput for stdctx).
  const [hasMainThreadCanvasOutput, setHasMainThreadCanvasOutput] = useState(false)
  const [turtleSvg, setTurtleSvg] = useState('')
  const [turtleSvgHistory, setTurtleSvgHistory] = useState<string[]>([])
  const [turtleScrubStep, setTurtleScrubStep] = useState(0)
  const [turtleScrubPlaying, setTurtleScrubPlaying] = useState(false)
  const [turtleScrubSpeed, setTurtleScrubSpeed] = useState(400)
  // The Python turtle's replay steps, kept by the tkinter renderer (one per
  // finished turtle command); the slider shows them in the turtle's own window.
  const [pyTurtleFrames, setPyTurtleFrames] = useState(0)
  // Latched once a stdctx program has drawn, so its Display surface stays available.
  const [hasCanvasOutput, setHasCanvasOutput] = useState(false)
  const [consoleCopied, setConsoleCopied] = useState(false)
  // Charts this run has produced, oldest first: matplotlib/seaborn PNGs and
  // plotly's interactive HTML.
  const [plotFigures, setPlotFigures] = useState<PlotFigure[]>([])
  // Which visual surface the Display pane shows when a program drives more than one.
  const [displaySurface, setDisplaySurface] = useState<DisplaySurface>('canvas')
  const [isConsolePresentationMode, setIsConsolePresentationMode] = useState(false)
  const [runtimePreference, setRuntimePreference] = useState<RuntimeKey>('trace-worker')
  const [appSettings, setAppSettings] = useState<AppSettings>(() => getStoredSettings())
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const autocompleteOnRef = useRef(appSettings.autocomplete)
  autocompleteOnRef.current = appSettings.autocomplete
  const initialLayoutPrefs = useMemo(() => getStoredLayoutPrefs(), [])
  const [viewMode, setViewMode] = useState<ViewMode>(initialLayoutPrefs.viewMode)
  const [visiblePanels, setVisiblePanels] = useState<PanelVisibility>(() => ({ ...initialLayoutPrefs.visiblePanels }))
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState<boolean>(initialLayoutPrefs.leftSidebarCollapsed)
  const [editorCollapsed, setEditorCollapsed] = useState<boolean>(initialLayoutPrefs.editorCollapsed)
  const [consoleCollapsed, setConsoleCollapsed] = useState<boolean>(initialLayoutPrefs.consoleCollapsed)
  // The console folded for the run, not by the student: a program that draws
  // before it prints gives the Display pane the room (see foldConsoleForDisplay).
  // Never persisted — it belongs to one run.
  const [consoleAutoFolded, setConsoleAutoFoldedState] = useState(false)
  const consoleAutoFoldedRef = useRef(false)
  // This run has written to the console itself (print, stderr, an error, input).
  const runHasConsoleOutputRef = useRef(false)
  // input() pulled the tab group from Display to Console; the next thing drawn pulls it back.
  const displayTabAfterInputRef = useRef(false)
  // Panels of the central column sharing one tabbed panel, and the tab on show.
  const [tabGroup, setTabGroup] = useState<TabGroupPrefs>(() => ({ ...initialLayoutPrefs.tabGroup }))
  const [groupTab, setGroupTab] = useState<CenterPanel>('editor')
  const [isTabGroupDialogOpen, setIsTabGroupDialogOpen] = useState(false)
  const closeTabGroupDialog = useCallback(() => setIsTabGroupDialogOpen(false), [])
  // F11: the editor alone, everything else hidden (not unmounted) until F11 again.
  const [isEditorFullScreen, setIsEditorFullScreen] = useState(false)
  // A Run ended with "Stay on run view" ticked: its layout is still on screen,
  // and the bar above the panels offers the way back.
  const [runViewHeld, setRunViewHeld] = useState(false)
  const [centerVerticalSplit, setCenterVerticalSplit] = useState<number>(70) // % code editor in minimal mode center
  // notes is now a tab inside Structure, not a separate panel — kept in type for compat
  const [activeFilesystemId, setActiveFilesystemId] = useState<string>('default')
  const [currentWorkingDir, setCurrentWorkingDir] = useState<string>('/')
  const [openFilePath, setOpenFilePath] = useState<string | null>(null)
  const completionPathRef = useRef('main.py')
  completionPathRef.current = openFilePath ?? 'main.py'
  const completionFsRef = useRef(activeFilesystemId)
  completionFsRef.current = activeFilesystemId
  const [bookNavState, setBookNavState] = useState<BookNavState | null>(null)
  const [activeBookChallenge, setActiveBookChallenge] = useState<BookChallenge | null>(null)
  const [completedChallenges, setCompletedChallenges] = useState<Record<string, boolean>>(() => getStoredCompletions())
  // ── Teacher Tools / book editing ──
  const [bookEditSession, setBookEditSession] = useState<BookEditSession | null>(null)
  const [editManifest, setEditManifest] = useState<BookManifest | null>(null)
  const [transientTicks, setTransientTicks] = useState<Set<string>>(new Set())
  const [editorTab, setEditorTab] = useState<'starter' | 'solution'>('starter')  // code editor tab in edit mode
  const [showBookJsonEditor, setShowBookJsonEditor] = useState(false)
  // Books written in this browser, for Teacher Tools' "Continue" (bumped when one is made or closed).
  const [authoredBooks, setAuthoredBooks] = useState<Array<{ id: string; title: string }>>([])
  const [authoredBooksTick, setAuthoredBooksTick] = useState(0)
  const [studentLinkRequest, setStudentLinkRequest] = useState<
    { source: StudentLinkSource | null; targetId: string | null; pending?: PendingBookResource } | null>(null)
  const [shareSource, setShareSource] = useState<ShareSource | null>(null)
  // The active filesystem's record: whether it is temporary, and where it came from.
  const [activeFsRecord, setActiveFsRecord] = useState<VFSFilesystem | null>(null)
  const [isVerifyingSolutions, setIsVerifyingSolutions] = useState(false)
  const solutionPathRef = useRef<string | null>(null)          // active challenge's sol.file path
  const captureRunRef = useRef(false)                          // a "capture test case" run is in progress
  const captureInputsRef = useRef<string[]>([])                // inputs consumed during a capture run
  const [testResult, setTestResult] = useState<OverallTestResult | null>(null)
  // Parsons activities: the parsed puzzle, where the student has put the
  // lines, and the last grading result.
  const [parsonsProblem, setParsonsProblem] = useState<ParsonsProblem | null>(null)
  const [parsonsArrangement, setParsonsArrangement] = useState<ParsonsArrangement | null>(null)
  const [parsonsFeedback, setParsonsFeedback] = useState<ParsonsFeedback | null>(null)
  // A file looked at from a Parsons activity (its data, or what the program
  // wrote). Shown read-only over the puzzle, never loaded into the editor: the
  // editor's text is the assembled program, and every run saves the editor's
  // text into the open file — opening stock.csv used to get the puzzle's
  // program saved over it.
  // A file on show, read-only, over the student's program: any file in a Parsons
  // activity, and elsewhere a file the book marks `readOnly`.
  const [readOnlyFileView, setReadOnlyFileView] = useState<{ path: string, name: string, text: string | null } | null>(null)
  // Book edit mode: the teacher is trying a Parsons activity as a student would.
  const [parsonsPreview, setParsonsPreview] = useState(false)
  const [isTestRunning, setIsTestRunning] = useState(false)
  const [testRunnerStatus, setTestRunnerStatus] = useState('')
  const [challengeHiddenPaths, setChallengeHiddenPaths] = useState<string[]>([])
  const [vfsReloadTrigger, setVfsReloadTrigger] = useState(0)
  const [isUnsaved, setIsUnsaved] = useState(false)
  // Unsaved-changes backups (utils/editorDraft.ts). Startup routing (a ?book=
  // link, ?filesystem=, or the default main.py) finishes before any is offered,
  // so the offer is about the filesystem the student actually lands in.
  const [startupSettled, setStartupSettled] = useState(false)
  // The filesystem whose backup is being offered: nothing may overwrite or
  // clear it until the student has answered.
  const draftGateFsRef = useRef<string | null>(null)
  const [pendingCodeLoad, setPendingCodeLoad] = useState<{ content: string; name: string; rawBuffer: ArrayBuffer; mimeType: string } | null>(null)
  const [showCodeSaveDialog, setShowCodeSaveDialog] = useState(false)
  // The editor's split save button: what its main half does. Starts on Save
  // each session; choosing from its menu switches it.
  const [saveMode, setSaveMode] = useState<SaveMode>('save')
  const [showSaveAsDialog, setShowSaveAsDialog] = useState(false)
  const [htmlPreview, setHtmlPreview] = useState<{ fsId: string; path: string; name: string; url: string } | null>(null)
  const [diagramFontSize, setDiagramFontSize] = useState(DIAGRAM_FONT_DEFAULT)
  const [isPanelMenuOpen, setIsPanelMenuOpen] = useState(false)
  const [isLearningMenuOpen, setIsLearningMenuOpen] = useState(false)
  const [isExecutionDialogOpen, setIsExecutionDialogOpen] = useState(false)
  const closeExecutionDialog = useCallback(() => setIsExecutionDialogOpen(false), [])
  const [isQuickSettingsOpen, setIsQuickSettingsOpen] = useState(false)
  const [fixedInputsText, setFixedInputsText] = useState<string>('')
  // Active tab of the console panel. Trace Table appears after a Trace session starts.
  const [consoleTab, setConsoleTab] = useState<ConsolePanelTab>('console')
  const [popupInputValue, setPopupInputValue] = useState('')
  const [diagramView, setDiagramView] = useState<DiagramView>('outline')
  const [outlineExpandedIds, setOutlineExpandedIds] = useState<Set<string>>(() => new Set())
  const [showInterpreterVars] = useState(false)
  const [globalsInspectorPath, setGlobalsInspectorPath] = useState<InspectorPath>([])
  const [localsInspectorPath, setLocalsInspectorPath] = useState<InspectorPath>([])
  // A breakpoint is keyed by line number. `enabled` false = present but inactive
  // (hollow glyph); `condition` non-empty = conditional (glyph shows a tilde).
  const [breakpoints, setBreakpoints] = useState<Map<number, Breakpoint>>(new Map())
  const breakpointsRef = useRef<Map<number, Breakpoint>>(new Map())
  const [bpMenu, setBpMenu] = useState<{ line: number; x: number; y: number } | null>(null)
  const bpMenuRef = useRef<HTMLDivElement | null>(null)
  const [isBpToolMenuOpen, setIsBpToolMenuOpen] = useState(false)
  const bpToolMenuRef = useRef<HTMLDivElement | null>(null)
  const [runModeChoice, setRunModeChoice] = useState<WorkerRunMode>(
    () => getRunModeFromSearch(window.location.search),
  )
  const [isRunDropdownOpen, setIsRunDropdownOpen] = useState(false)
  const [editorFontSize, setEditorFontSize] = useState(() => getStoredEditorFontSize())
  const [editorIndent, setEditorIndent] = useState<IndentUnit>(DEFAULT_INDENT)
  const [consoleFontSize, setConsoleFontSize] = useState(() => getStoredConsoleFontSize())
  const [displayZoom, setDisplayZoom] = useState<DisplayZoom>(() => getStoredDisplayZoom())
  const displayZoomRef = useRef(displayZoom)
  displayZoomRef.current = displayZoom
  const [editorCursorLine, setEditorCursorLine] = useState(1)
  const [leftWidth, setLeftWidth] = useState(55)         // % of center for code vs right col
  const [fsSidebarWidth, setFsSidebarWidth] = useState(224)  // px width of left sidebar
  const [leftSidebarSplit, setLeftSidebarSplit] = useState(55) // % of left sidebar for FS (top)
  const [inspectorSplit, setInspectorSplit] = useState(50)    // % of inspector for globals (top)
  const [watchesSplit, setWatchesSplit] = useState(25)        // % of inspector height for watches (bottom)
  // Left-sidebar sections use fixed pixel heights so their total can exceed the
  // viewport (the sidebar then scrolls); each section has its own resize handle.
  const [fsSectionHeight, setFsSectionHeight] = useState(340)
  const [globalsHeight, setGlobalsHeight] = useState(240)
  const [localsHeight, setLocalsHeight] = useState(220)
  const [watchesHeight, setWatchesHeight] = useState(220)
  const [fsCollapsed, setFsCollapsed] = useState(false)
  const fsCollapsedBeforeRunRef = useRef<boolean | null>(null)
  // % of the output region given to the Console; the Display pane takes the rest.
  // A percentage means something different in a corner panel than on a full
  // screen, so the presentation layout remembers its own.
  const [displaySplit, setDisplaySplit] = useState<number>(initialLayoutPrefs.displaySplit)
  const [presentationDisplaySplit, setPresentationDisplaySplit] = useState<number>(initialLayoutPrefs.presentationDisplaySplit)
  // Right sidebar: Learning book (top) · Teacher Tools · Structure. Mirrors the
  // left sidebar — one card, one collapse control, a divider between sections.
  const [rightSidebarWidth, setRightSidebarWidth] = useState(360)   // px
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState<boolean>(initialLayoutPrefs.rightSidebarCollapsed)
  // Section heights in px. null = never dragged, so the book keeps its 75% default.
  const [bookSectionHeight, setBookSectionHeight] = useState<number | null>(null)
  const [teacherSectionHeight, setTeacherSectionHeight] = useState(260)
  const [watches, setWatches] = useState<string[]>(() => getStoredWatches())
  const watchesRef = useRef<string[]>(getStoredWatches())
  const [watchValues, setWatchValues] = useState<Record<string, InspectorNode>>({})
  const [inspectorCollapsed, setInspectorCollapsed] = useState({ globals: false, locals: false, watches: false })
  const [savedLayouts, setSavedLayouts] = useState<NamedLayout[]>(() => getStoredNamedLayouts())
  const [updateAvailable, setUpdateAvailable] = useState(false)

  const workerRef = useRef<Worker | null>(null)
  const isRunningRef = useRef(isRunning)
  isRunningRef.current = isRunning
  // Automatic recovery from a crashed Pyodide (scheduleCrashRecovery). The flag
  // marks the next run to start as the one automatic retry, so a second crash
  // is reported instead of retried; the token lets any run started in the
  // meantime cancel a recovery that has not happened yet.
  const crashRetryRunRef = useRef(false)
  const crashRecoveryTokenRef = useRef(0)
  const pyodideCrashRecoveryRef = useRef<(crashed: CrashedRun, wasRetry: boolean, error: string) => void>(() => {})
  // Stepping down a rung when the trace worker itself fails (scheduleWorkerFallback).
  // `proven` is set once a worker run reaches the student's program in this
  // tab, after which a crash is the program's doing and not the browser's.
  const workerFallbackRef = useRef<(failed: TraceTransport, failure: WorkerFailure, reason: string, mode: WorkerRunMode) => void>(() => {})
  const workerFailuresRef = useRef(0)
  const workerProvenRef = useRef(false)
  // How this tab starts its workers (utils/workerBoot.ts): as built, until the
  // browser refuses one, and from blob copies after that. Which way each
  // worker was started, and whether it has ever been heard from, is what
  // tells "the browser would not start it" from every other failure.
  const workerBootRef = useRef<WorkerBoot>('direct')
  const blobBootRef = useRef<Promise<string | null> | null>(null)
  const blobBootFailedRef = useRef(false)
  const workerStartsRef = useRef(new WeakMap<Worker, WorkerBoot>())
  const workersHeardRef = useRef(new WeakSet<Worker>())
  // Read after an `await`, where the render closure's copies would be stale.
  const isConsolePresentationModeRef = useRef(isConsolePresentationMode)
  isConsolePresentationModeRef.current = isConsolePresentationMode
  // The layout a run hands back at the end. A run now restores it the moment it
  // finishes, so the next run can begin before React has re-rendered with the
  // restored panels — snapshot from these, never from the render closure, or it
  // would capture the presentation layout and never let go of the screen.
  const visiblePanelsRef = useRef(visiblePanels)
  visiblePanelsRef.current = visiblePanels
  const leftWidthRef = useRef(leftWidth)
  leftWidthRef.current = leftWidth
  // Assigned below, once the derived flag exists — the splitter's mousemove
  // listener is installed once and would otherwise read a stale closure.
  const isRunPresentationModeRef = useRef(false)
  // Read at the end of a run, from closures made when it started.
  const runViewHeldRef = useRef(false)
  const stayOnRunViewRef = useRef(appSettings.stayOnRunView)
  stayOnRunViewRef.current = appSettings.stayOnRunView
  const traceWorkerStartGuardRef = useRef(new RuntimeStartGuard<TraceWorkerStartSource>())
  const traceWorkerSourceRef = useRef<TraceWorkerStartSource>({
    filesystemId: activeFilesystemId,
    workingDirectory: currentWorkingDir,
    sourcePath: openFilePath ?? codeFileName,
    code: codeText,
  })
  traceWorkerSourceRef.current = {
    filesystemId: activeFilesystemId,
    workingDirectory: currentWorkingDir,
    sourcePath: openFilePath ?? codeFileName,
    code: codeText,
  }
  const traceSessionRef = useRef<TraceSession | null>(null)
  const consoleTabRef = useRef<ConsolePanelTab>('console')
  // Only return to the Trace Table when input itself moved the user away from it.
  const returnToTraceTableAfterInputRef = useRef(false)
  const traceStopAckHandlerRef = useRef<((message: TraceWorkerStopAckMessage | null) => void) | null>(null)
  const traceStopTimeoutRef = useRef<number | null>(null)
  const prewarmedTraceWorkerRef = useRef<Worker | null>(null)
  const testerWorkerRef = useRef<Worker | null>(null)
  const prewarmedTesterWorkerRef = useRef<Worker | null>(null)
  const activeBookChallengeRef = useRef<BookChallenge | null>(null)
  // Where to persist the current Parsons arrangement. Held in a ref because it
  // is set while entering an activity, before bookNavState has re-rendered.
  const parsonsKeyRef = useRef<{ rootUrl: string; id: string } | null>(null)
  const challengeLoadIdRef = useRef(0)
  // How the page answers the worker of the current run (utils/traceChannel.ts).
  const traceChannelRef = useRef<TraceChannel | null>(null)
  const disposeTraceChannel = () => {
    traceChannelRef.current?.dispose()
    traceChannelRef.current = null
  }
  const canvasPaneRef = useRef<CanvasPaneHandle | null>(null)
  // Keys held down, for stdctx.check_key() on the main thread. The trace
  // worker is told through its channel, since it is blocked inside Python.
  const stdctxPressedKeysRef = useRef<Set<number>>(new Set())
  const stdaudRef = useRef<HTMLAudioElement | null>(null)
  // Blob URLs for VFS-backed media, shared by sys.stdaud and stdctx.drawImage
  // and deduped per file so a load() loop cannot mint a copy per iteration.
  const vfsMediaCacheRef = useRef(createVfsMediaUrlCache())
  const consoleTermRef = useRef<ConsoleTerminalHandle | null>(null)
  const inputModeRef = useRef(appSettings.inputMode)
  const runDropdownRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<Monaco | null>(null)
  // Always points to the latest save handler so the Monaco Ctrl+S command isn't stale.
  const saveCodeRef = useRef<() => void>(() => {})
  const editorDecorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null)
  const breakpointDecorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null)
  const traceValueDecorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null)
  // Authoring a Parsons answer: each line's role, marked in the editor.
  const parsonsDecorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null)
  const parsonsAuthoringKeyRef = useRef<MonacoEditor.IContextKey<boolean> | null>(null)
  // The editor's right-click role actions call the latest handler, like saveCodeRef.
  const parsonsRoleRef = useRef<(role: ParsonsSettableRole) => void>(() => {})
  const prevTraceLineRef = useRef<number>(-1)
  const applyingEditorValueRef = useRef(false)
  const outputRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const inlineInputRef = useRef<HTMLInputElement | null>(null)
  const popupDialogRef = useRef<HTMLDialogElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const teacherZipInputRef = useRef<HTMLInputElement | null>(null)
  const panelMenuRef = useRef<HTMLDivElement | null>(null)
  const learningMenuRef = useRef<HTMLDivElement | null>(null)
  const quickSettingsRef = useRef<HTMLDivElement | null>(null)
  const fixedInputsQueueRef = useRef<string[]>([])
  const mainThreadCanvasRef = useRef<HTMLCanvasElement | null>(null)
  // The tkinter surface: the renderer draws windows into this host, and moves
  // its DOM into a new host if React ever remounts the Display pane.
  const tkinterHostRef = useRef<HTMLDivElement | null>(null)
  const tkRendererRef = useRef<TkRenderer | null>(null)
  // A turtle drawing from the trace worker: its drawing and questions reach the renderer through this.
  const tkBridgeRef = useRef<TkWorkerBridge | null>(null)
  const setTkinterHost = useCallback((el: HTMLDivElement | null) => {
    tkinterHostRef.current = el
    if (el && tkRendererRef.current) tkRendererRef.current.attach(el)
  }, [])
  const mainThreadCanvasSnapshotRef = useRef<HTMLCanvasElement | null>(null)
  const mainThreadCanvasWatcherRef = useRef(0)
  const mainThreadStopRequestedRef = useRef<boolean>(false)
  // A main-thread input() suspended on JSPI waits here for the console's answer
  // (see utils/mainThreadInput.ts). handleInputSubmit and a Stop resolve it.
  const mainThreadInputResolveRef = useRef<((answer: string) => void) | null>(null)
  // The tail of what the current main-thread run printed, for the window.prompt
  // fallback: the pop-up covers the console, so it repeats the latest lines.
  const mainThreadRecentOutputRef = useRef('')
  // The panel set a run took over, kept until the student returns to the editor.
  // Every run mode presents the same way now that visual output lives in the
  // output panel, so one snapshot covers all of them.
  const runLayoutSnapshotRef = useRef<{ visiblePanels: PanelVisibility; leftWidth: number } | null>(null)
  const mainThreadRunIdRef = useRef(0)
  const mainThreadAbandonedRef = useRef(false)
  const noteDraftRef = useRef('')
  const isInsightEditingRef = useRef(false)
  const activeInsightKeyRef = useRef('')
  const savedCodeRef = useRef('')
  const resizeDragRef = useRef<{ type: string; startX: number; startY: number; startVal: number } | null>(null)
  const localFolderHandleRef = useRef<FileSystemDirectoryHandle | null>(null)
  // The VFS id currently backed by a live local folder (state so the panel can react).
  const [localFolderFsId, setLocalFolderFsId] = useState<string | null>(null)
  // Whether the first-delete "this also deletes on disk" warning has been dismissed
  // for the current folder connection (reset each time a folder is connected).
  const [diskDeleteWarnDismissed, setDiskDeleteWarnDismissed] = useState(false)
  const mainContainerRef = useRef<HTMLDivElement | null>(null)
  const centerRef = useRef<HTMLDivElement | null>(null)
  const leftSidebarRef = useRef<HTMLDivElement | null>(null)
  const sidebarStackRef = useRef<HTMLDivElement | null>(null)
  const fsSecRef = useRef<HTMLDivElement | null>(null)
  const globalsSecRef = useRef<HTMLDivElement | null>(null)
  const localsSecRef = useRef<HTMLDivElement | null>(null)
  const watchesSecRef = useRef<HTMLDivElement | null>(null)
  const rightColRef = useRef<HTMLDivElement | null>(null)
  const outputPaneRef = useRef<HTMLDivElement | null>(null)
  // The book section starts at a percentage height, so a drag has to read its
  // rendered height rather than a state value that may still be null.
  const bookSecRef = useRef<HTMLDivElement | null>(null)
  const inspectorRef = useRef<HTMLDivElement | null>(null)
  const mainThreadMountedPathsRef = useRef<string[]>([])
  const workerRunModeRef = useRef<WorkerRunMode>('debug')
  const workerStartModeRef = useRef<WorkerRunMode>('debug')
  const turtleSvgHistoryRef = useRef<string[]>([])
  const turtleScrubLockedRef = useRef(false)
  const pyTurtleCanvasRef = useRef<number | null>(null)
  const pyTurtleFramesRef = useRef(0)
  const pyTurtleFrameRafRef = useRef(0)
  // The student closed the slider: no more steps for the rest of this run.
  const pyTurtleDismissedRef = useRef(false)

  // ── Autocomplete (utils/completion.ts) ──
  const completionClientRef = useRef<CompletionClient | null>(null)
  // Called when the warm-up trace worker has its runtime: autocomplete starts after it.
  const traceWarmedRef = useRef<(() => void) | null>(null)
  const completionStartingRef = useRef(false)
  const completionSyncAtRef = useRef(0)

  /** Send the active filesystem's Python files, so imports of the student's own modules complete. */
  const syncCompletionFiles = (force = false) => {
    const client = completionClientRef.current
    if (!client) return
    const now = Date.now()
    if (!force && now - completionSyncAtRef.current < 2000) return
    completionSyncAtRef.current = now
    const fsId = completionFsRef.current
    void getAllFiles(fsId).then(files => {
      if (completionFsRef.current !== fsId) return
      const decoder = new TextDecoder()
      const texts: Record<string, string> = {}
      for (const file of files) {
        if (!file.path.endsWith('.py') || file.content.byteLength > COMPLETION_MAX_FILE_BYTES) continue
        texts[file.path] = decoder.decode(file.content)
      }
      client.setFiles(texts)
    }).catch(() => { /* completion simply knows fewer modules */ })
  }

  /**
   * Start Jedi's worker, once the student is in the editor. It waits for the
   * trace worker's warm-up (or 10s), so it never competes with the first Run.
   */
  const startCompletion = () => {
    if (!autocompleteOnRef.current || completionClientRef.current || completionStartingRef.current) return
    completionStartingRef.current = true
    const begin = () => {
      if (completionClientRef.current || !autocompleteOnRef.current) { completionStartingRef.current = false; return }
      traceWarmedRef.current = null
      const client = new CompletionClient(() => startAppWorker(COMPLETION_SCRIPT))
      completionClientRef.current = client
      completionStartingRef.current = false
      client.start()
      syncCompletionFiles(true)
    }
    const warming = prewarmedTraceWorkerRef.current !== null && !workersHeardRef.current.has(prewarmedTraceWorkerRef.current)
    if (!warming) { begin(); return }
    const timer = window.setTimeout(begin, 10_000)
    traceWarmedRef.current = () => { window.clearTimeout(timer); begin() }
  }

  /** Start one of the app's workers, the way this tab has found works. */
  const startAppWorker = (script: WorkerScript): Worker => {
    const boot = workerBootRef.current
    const worker = startWorker(script, boot)
    workerStartsRef.current.set(worker, boot)
    return worker
  }

  /** Did this worker fail without a word, started the ordinary way — the one failure a copy might cure? */
  const failedToBoot = (worker: Worker): boolean =>
    !workersHeardRef.current.has(worker)
    && workerStartsRef.current.get(worker) === 'direct'
    && !blobBootFailedRef.current

  /** Start workers from copies from now on. Resolves to null, or to why that cannot be done. */
  const switchToBlobBoot = (): Promise<string | null> => {
    blobBootRef.current ??= prepareBlobBoot([TRACER_SCRIPT, TESTER_SCRIPT, COMPLETION_SCRIPT], import.meta.env.DEV).then(problem => {
      if (problem) blobBootFailedRef.current = true
      else workerBootRef.current = 'blob'
      return problem
    })
    return blobBootRef.current
  }

  /**
   * Park a worker whose Pyodide is loaded and idle, ready for the next run.
   *
   * Both a freshly warmed worker and one recycled after a clean run land here,
   * which is what keeps Pyodide out of the critical path of Debug/Trace/Run:
   * the runtime is compiled at most once per session rather than once per run.
   * Returns false when a worker is already parked, leaving the caller to
   * dispose of the surplus one.
   */
  const holdIdleTraceWorker = (worker: Worker): boolean => {
    if (prewarmedTraceWorkerRef.current) return false
    prewarmedTraceWorkerRef.current = worker
    const discardWarmWorker = () => {
      if (prewarmedTraceWorkerRef.current !== worker) return
      worker.terminate()
      prewarmedTraceWorkerRef.current = null
    }
    worker.onmessage = (event: MessageEvent) => {
      workersHeardRef.current.add(worker)
      if (event.data?.type === 'runtime-ready') traceWarmedRef.current?.()
      if (event.data?.type === 'warm-error') discardWarmWorker()
    }
    worker.onerror = () => {
      const neverStarted = failedToBoot(worker)
      discardWarmWorker()
      // Found out while warming up, before the student has pressed anything:
      // the worker they do get is one started from a copy.
      if (neverStarted) void switchToBlobBoot().then(problem => { if (!problem) prepareTraceWorker() })
    }
    return true
  }

  const prepareTraceWorker = () => {
    const plan = workerPlanRef.current
    if (plan === 'none' || workerRef.current || prewarmedTraceWorkerRef.current) return
    // A worker answers to the service worker only if it was created under it.
    if (plan === 'xhr' && !navigator.serviceWorker?.controller) {
      void ensureSyncServiceWorker().then(problem => {
        if (!problem && workerPlanRef.current === 'xhr') prepareTraceWorker()
      })
      return
    }
    const worker = startAppWorker(TRACER_SCRIPT)
    if (!holdIdleTraceWorker(worker)) { worker.terminate(); return }
    worker.postMessage({ type: 'prewarm' })
  }

  const prepareTesterWorker = () => {
    if (!activeBookChallengeRef.current?.tests?.length || testerWorkerRef.current || prewarmedTesterWorkerRef.current) return
    const worker = startAppWorker(TESTER_SCRIPT)
    prewarmedTesterWorkerRef.current = worker
    const discardWarmWorker = () => {
      if (prewarmedTesterWorkerRef.current !== worker) return
      worker.terminate()
      prewarmedTesterWorkerRef.current = null
    }
    worker.onmessage = (event: MessageEvent) => {
      workersHeardRef.current.add(worker)
      if (event.data?.type === 'warm-error') discardWarmWorker()
    }
    worker.onerror = () => {
      const neverStarted = failedToBoot(worker)
      discardWarmWorker()
      if (neverStarted) void switchToBlobBoot().then(problem => { if (!problem) prepareTesterWorker() })
    }
    worker.postMessage({ type: 'prewarm' })
  }

  const deferredCodeText = useDeferredValue(codeText)
  const hasCode = codeText.trim().length > 0
  const isCodeSourceLocked = isRuntimeSourceLocked({
    isRunning,
    hasWorker: workerRef.current !== null,
    isStarting: traceWorkerStartGuardRef.current.isStarting,
  })

  // ── Derived state ────────────────────────────────────────────────────────

  const isPygameLocked = codeUsesPygame(codeText)
  // A tkinter program runs in the trace worker like any other (drawing into
  // this page through utils/tkWorkerBridge.ts), unless ?tk=main says otherwise.
  const isTkinterLocked = codeUsesTkinter(codeText) && !TK_IN_WORKER
  const usesStdctx = codeUsesStdctx(codeText)
  // The SVG turtle has no key handlers, so a program that registers them gets
  // the Python turtle whatever the preference says — in the SVG renderer it
  // would silently draw nothing and exit.
  const effectiveTurtleMode = (code: string): TurtleMode =>
    appSettings.turtleMode === 'basthon-svg' && codeUsesTurtleKeyboard(code) ? 'cpython' : appSettings.turtleMode
  // The canvas turtle draws straight into this page, so it runs here. The
  // Python turtle runs in the trace worker like any program (drawing through
  // utils/tkWorkerBridge.ts), so it can be debugged.
  const isTurtleLocked = codeUsesTurtle(codeText) && effectiveTurtleMode(codeText) === 'pyo-js-turtle'
  // A tab that cannot run the trace worker runs everything on the main thread,
  // without the student having to find the setting.
  const selectedRuntime: RuntimeKey = (isPygameLocked || isTurtleLocked || isTkinterLocked || !canUseTraceWorker) ? 'main-thread' : runtimePreference
  const resolvedRuntime = isRunning ? activeRuntime : selectedRuntime
  const isMainThreadRuntime = resolvedRuntime === 'main-thread'
  const isPygameCanvasRuntime = isPygameRunActive || (isMainThreadRuntime && isPygameLocked)
  const inspectorRoot = simState?.Inspector || null
  const inspectorRootKey = inspectorRoot?.key || null
  const inspectorViews = inspectorRoot?.views || {}
  const globalsInspectorRoot = inspectorViews.globals ?? null
  const localsInspectorRoot = inspectorViews.locals ?? null
  const GLOBAL_NOTE_KEY = '__global__'

  // During a trace, key is set by the traced function; in editing mode use cursor position
  const traceInsightKey = currentFunc ? getDefinitionKey(currentFunc, currentClass) : ''
  const cursorInsightKey = useMemo(() => {
    if (isRunning) return ''
    const defs = [...structureModel.orderedDefinitions].sort((a, b) => a.line - b.line)
    let matched = ''
    for (const def of defs) {
      if (def.line <= editorCursorLine) matched = def.key
    }
    return matched
  }, [isRunning, editorCursorLine, structureModel.orderedDefinitions])
  const activeInsightKey = isRunning ? traceInsightKey : cursorInsightKey
  const effectiveNoteKey = activeInsightKey || GLOBAL_NOTE_KEY

  const activeInsightDefinition = structureModel.definitionByKey[activeInsightKey] || null
  const activeInsightText = activeInsightDefinition
    ? getDefinitionNote(activeInsightDefinition, noteOverrides)
    : effectiveNoteKey === GLOBAL_NOTE_KEY
      ? (noteOverrides[GLOBAL_NOTE_KEY] || '')
      : isRunning && currentFunc
        ? getExplanation(currentFunc, currentClass)
        : ''
  const activeInsightHeading = activeInsightDefinition?.interface
    || (effectiveNoteKey === GLOBAL_NOTE_KEY
      ? 'Module / Global Scope'
      : currentClass ? `${currentClass}.${currentFunc}()` : currentFunc ? `${currentFunc}()` : 'Global Scope')
  const hasCustomInsightNote = effectiveNoteKey === GLOBAL_NOTE_KEY
    ? Object.prototype.hasOwnProperty.call(noteOverrides, GLOBAL_NOTE_KEY)
    : !!activeInsightDefinition && Object.prototype.hasOwnProperty.call(noteOverrides, activeInsightDefinition.key)
  const canExportNotes = structureModel.orderedDefinitions.length > 0 && hasCode
  // The slider replays the Python turtle's steps when there are any, otherwise the SVG turtle's frames.
  const scrubCount = pyTurtleFrames > 0 ? pyTurtleFrames : turtleSvgHistory.length
  const showTurtleScrubber = pyTurtleFrames >= 2 || shouldShowTurtleScrubber(turtleSvgHistory)
  const displayedTurtleSvg = turtleSvgHistory.length > 0 && turtleScrubStep >= 0 && turtleScrubStep < turtleSvgHistory.length
    ? turtleSvgHistory[turtleScrubStep]
    : turtleSvg
  // The full-screen editor (F11) takes both sidebars off screen with everything else.
  const hasLeftSidebar = (visiblePanels.filesystem || visiblePanels.visualizer) && !isEditorFullScreen
  const hasInspectorAndFs = visiblePanels.filesystem && visiblePanels.visualizer
  const hasRightCol = visiblePanels.output
  const hasBookPanel = !!bookNavState
  // The right sidebar stacks, top to bottom: Learning book · Teacher Tools · Structure.
  // The last visible section fills the leftover height; the ones above it are sized in px.
  const hasRightSidebar = (hasBookPanel || visiblePanels.teacherTools || visiblePanels.diagram) && !isEditorFullScreen
  const rightSidebarSections = [
    ...(hasBookPanel ? ['book' as const] : []),
    ...(visiblePanels.teacherTools ? ['teacher' as const] : []),
    ...(visiblePanels.diagram ? ['structure' as const] : []),
  ]
  const lastRightSection = rightSidebarSections[rightSidebarSections.length - 1]
  const isBookEditMode = !!bookEditSession
  const hasConsoleTabs = appSettings.useFixedInputs || (isBookEditMode && !!activeBookChallenge) || traceSession !== null

  // ── Derived: the Display pane ─────────────────────────────────────────────
  // A surface is offered once it has something to show. The stdctx surface
  // appears as soon as the code mentions stdctx and stays put afterwards, so the
  // drawing survives an edit that removes the import; the main-thread canvas is
  // latched the same way so the last pygame frame outlives the run.
  const hasCanvasSurface = isPygameRunActive || isTurtleCanvasRunActive || hasMainThreadCanvasOutput
  const hasTurtleSurface = !!turtleSvg || turtleSvgHistory.length > 0
  const hasStdctxSurface = usesStdctx || hasCanvasOutput
  const hasPlotSurface = plotFigures.length > 0
  const hasTkinterSurface = isTkinterRunActive || hasTkinterOutput
  const availableDisplaySurfaces: DisplaySurface[] = [
    ...(hasCanvasSurface ? ['canvas' as const] : []),
    ...(hasTkinterSurface ? ['tkinter' as const] : []),
    ...(hasTurtleSurface ? ['turtle' as const] : []),
    ...(hasStdctxSurface ? ['stdctx' as const] : []),
    ...(hasPlotSurface ? ['plot' as const] : []),
  ]
  const hasDisplay = availableDisplaySurfaces.length > 0
  const activeDisplaySurface: DisplaySurface = availableDisplaySurfaces.includes(displaySurface)
    ? displaySurface
    : (availableDisplaySurfaces[0] ?? 'canvas')
  const showDisplayPane = visiblePanels.output && hasDisplay
  const isRunPresentationMode = isPygameRunActive || isTurtleCanvasRunActive || isSvgTurtleRunActive || isTkinterRunActive || isConsolePresentationMode
  // A run's layout, whether the run is still going or has ended and been held
  // on screen by "Stay on run view".
  const isRunLayout = isRunPresentationMode || runViewHeld
  isRunPresentationModeRef.current = isRunLayout
  const effectiveDisplaySplit = isRunLayout ? presentationDisplaySplit : displaySplit

  // ── Derived: the central column's tab group ───────────────────────────────
  // Grouped panels are laid out with CSS alone — the one panel left out goes
  // first, the chosen tab fills the rest, the others are hidden — so no member
  // is ever remounted: Monaco, the xterm buffer and both canvases survive every
  // tab switch and every change to the group.
  const centerVisible: Record<CenterPanel, boolean> = { editor: visiblePanels.code, console: visiblePanels.output, display: showDisplayPane }
  const groupedPanels = isEditorFullScreen ? [] : visibleTabGroup(tabGroup, centerVisible)
  const isTabGrouped = groupedPanels.length > 0
  const activeGroupTab = resolveGroupTab(groupTab, groupedPanels)
  const editorSlot = groupSlot('editor', groupedPanels, activeGroupTab, centerVisible)
  const consoleSlot = groupSlot('console', groupedPanels, activeGroupTab, centerVisible)
  const displaySlot = groupSlot('display', groupedPanels, activeGroupTab, centerVisible)
  const hasGroupLead = editorSlot === 'lead' || consoleSlot === 'lead' || displaySlot === 'lead'

  // ── Derived: the editor and console folded to their headers ───────────────
  // Each folds vertically, and only where a neighbour can take the height it
  // gives up: the editor sits above the output panel in minimal view only, and
  // the console gives way to the Display pane below it or the editor above it.
  // Anywhere else a fold would just leave a gap, so the control is not offered
  // and a remembered fold waits until it can apply.
  // Tabs and full screen already decide who has the room, so neither folds there.
  const canFold = !isTabGrouped && !isEditorFullScreen
  const canCollapseEditor = canFold && viewMode === 'minimal' && visiblePanels.code && visiblePanels.output
  const canCollapseConsole = canFold && visiblePanels.output && (showDisplayPane || canCollapseEditor)
  // An automatic fold exists for the Display pane's sake, so it lapses without one.
  const isConsoleCollapsed = canCollapseConsole && (consoleCollapsed || (consoleAutoFolded && showDisplayPane))
  // Only the output panel's header strip is left, so the editor takes the column.
  const isOutputHeaderOnly = isConsoleCollapsed && !showDisplayPane
  // Both folded with nothing below to fill the column: the editor stays open.
  const isEditorCollapsed = canCollapseEditor && editorCollapsed && !isOutputHeaderOnly
  const outputHasSplitHeight = viewMode === 'minimal' && visiblePanels.code && !isEditorCollapsed && !isOutputHeaderOnly
  const bookName = editManifest?.name ?? null

  // ── Derived: is the active challenge a testable task? ─────────────────────

  // In edit mode the teacher can run tests against any challenge that has tests
  // (including examples); normally only non-example task challenges show Submit.
  // A Parsons activity replaces the editor with the puzzle. In book edit mode
  // the teacher authors the answer in Monaco, its lines marked by role, and
  // sees the puzzle only in Preview.
  // Gated on the parsed puzzle, not just the challenge: activeBookChallenge
  // outlives a walk back to the book contents, and the header must not keep
  // calling itself a Parsons problem once the puzzle has gone.
  // activeBookChallenge outlives a walk back to the contents, hence the check on
  // the activity actually open. A teacher editing the book may change anything.
  const readOnlyPaths = useMemo(
    () => !isBookEditMode && activeBookChallenge && bookNavState?.activeChallengeId === activeBookChallenge.id
      ? readOnlyPathsOf(activeBookChallenge) : [],
    [isBookEditMode, activeBookChallenge, bookNavState?.activeChallengeId])
  const readOnlyPathsRef = useRef(readOnlyPaths)
  readOnlyPathsRef.current = readOnlyPaths
  const isParsonsChallenge = activeBookChallenge?.typ === 'parsons' && (!isBookEditMode || parsonsPreview) && parsonsProblem !== null
  const readOnlyFileNote = isParsonsChallenge
    ? 'read only — the puzzle is the program here'
    : 'read only — this activity needs the file as it is'
  const isParsonsAuthoring = isBookEditMode && activeBookChallenge?.typ === 'parsons' && !parsonsPreview

  // A Parsons activity carries no `tests` — its grading is the widget itself —
  // so it must still count as a task, or it could never be submitted or ticked.
  const isTaskChallenge = !!activeBookChallenge &&
    (isBookEditMode || !(activeBookChallenge.isExample === 'True' || activeBookChallenge.isExample === true)) &&
    ((activeBookChallenge.tests?.length ?? 0) > 0 || isParsonsChallenge)

  // The authoring bar's counts and warnings: the answer on screen, or the puzzle being previewed.
  const parsonsIndentSetting = activeBookChallenge?.parsons?.indent
  const parsonsAuthoringSummary = useMemo(() => {
    if (isParsonsAuthoring) return parsonsSummary(parseParsonsSource(codeText, { indent: parsonsIndentSetting }))
    if (isBookEditMode && parsonsPreview && parsonsProblem) return parsonsSummary(parsonsProblem)
    return null
  }, [isParsonsAuthoring, isBookEditMode, parsonsPreview, parsonsProblem, codeText, parsonsIndentSetting])

  // ── Effects ──────────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false
    void bookEdit.listAuthoredBooks().then(books => { if (!cancelled) setAuthoredBooks(books) }).catch(() => {})
    return () => { cancelled = true }
  }, [authoredBooksTick, vfsReloadTrigger, bookEditSession])

  // A Parsons answer being authored shows each line's role in the editor: a
  // mark beside the line number (not the glyph margin, which is breakpoints'),
  // a tint for the lines the student arranges, and the marker comments faded.
  useEffect(() => {
    parsonsAuthoringKeyRef.current?.set(isParsonsAuthoring)
    const decorations = parsonsDecorationsRef.current
    const model = editorRef.current?.getModel()
    if (!decorations) return
    if (!isParsonsAuthoring || !model) { decorations.clear(); return }
    const roles = parsonsLineRoles(model.getValue())
    decorations.set(roles.flatMap((role, i): MonacoEditor.IModelDeltaDecoration[] => {
      const line = i + 1
      if (line > model.getLineCount()) return []
      const range = { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: model.getLineMaxColumn(line) }
      switch (role) {
        case 'fixed':
          return [{ range, options: { isWholeLine: true, linesDecorationsClassName: 'parsons-mark parsons-mark-fixed', hoverMessage: { value: 'Fixed: stays where it is' } } }]
        case 'movable':
          return [{ range, options: { isWholeLine: true, className: 'parsons-line-movable', linesDecorationsClassName: 'parsons-mark parsons-mark-movable', hoverMessage: { value: 'Movable: the student puts it in order' } } }]
        case 'distractor':
          return [{ range, options: { isWholeLine: true, className: 'parsons-line-distractor', linesDecorationsClassName: 'parsons-mark parsons-mark-distractor', hoverMessage: { value: 'Distractor: the student should strike it out' } } }]
        case 'marker':
          return [{ range, options: { isWholeLine: true, inlineClassName: 'parsons-marker-text' } }]
        default:
          return []
      }
    }))
  }, [codeText, isParsonsAuthoring])

  // Clear test results whenever the user navigates to a different challenge
  useEffect(() => {
    setTestResult(null)
    setIsTestRunning(false)
    if (testerWorkerRef.current) {
      testerWorkerRef.current.terminate()
      testerWorkerRef.current = null
    }
    prewarmedTesterWorkerRef.current?.terminate()
    prewarmedTesterWorkerRef.current = null
  }, [bookNavState?.activeChallengeId, bookNavState?.currentBookUrl])

  // Task challenges get their own background-warmed marker runtime. Keeping it
  // separate from the debugger prevents submissions from disturbing a run.
  useEffect(() => {
    if (!activeBookChallenge?.tests?.length) {
      prewarmedTesterWorkerRef.current?.terminate()
      prewarmedTesterWorkerRef.current = null
      return
    }
    prepareTesterWorker()
    return () => {
      prewarmedTesterWorkerRef.current?.terminate()
      prewarmedTesterWorkerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBookChallenge?.id, activeBookChallenge?.tests?.length])

  // Keep this tab's temporary filesystems alive while it is open.
  useEffect(() => startSessionHeartbeat(), [])

  useEffect(() => {
    let cancelled = false
    void getFilesystem(activeFilesystemId).then(fs => { if (!cancelled) setActiveFsRecord(fs) })
    return () => { cancelled = true }
  }, [activeFilesystemId, vfsReloadTrigger])

  useEffect(() => {
    setIsCrossOriginIsolated(window.crossOriginIsolated === true)
    void (async () => {
      await ensureDefaultFilesystem()
      // Files the browser cannot reach (Pyodide's stdlib swept in by an old
      // bug) are deleted or given their folders before anything reads them.
      await repairOrphanedFiles().catch(() => 0)
      // Temporary filesystems whose tab has closed.
      for (const stale of staleTemporaryFilesystemsNow(await listFilesystems())) {
        await deleteFilesystem(stale.id).catch(() => undefined)
      }
      setVfsReloadTrigger(t => t + 1)

      const params = new URLSearchParams(window.location.search)

      // #share=<payload> — code carried inside the link itself (Share → link).
      // A link that cannot be opened says why, after the default file has loaded
      // (which would otherwise replace the message with its own).
      let shareProblem: string | null = null
      const embeddedShare = readShareFragment(window.location.hash)
      if (embeddedShare) {
        const result = await openEmbeddedShare(embeddedShare)
        if (result.opened) return
        shareProblem = result.problem ?? null
      }

      // ?book=<encoded url> — auto-open a learning book (book.json or ZIP) hosted
      // anywhere. Routing (GitHub-direct → proxy) is handled by openResourceUrl.
      const bookParam = params.get('book')
      if (bookParam) {
        try {
          const openedBookUrl = await openResourceUrl(decodeURIComponent(bookParam), {
            simple: getSimpleBookFromSearch(window.location.search),
          })
          // `?challenge=` names one activity (or section) inside the book and
          // supersedes `?showFirst`.
          const targetId = params.get('challenge')?.trim()
          if (openedBookUrl && targetId) {
            await handleOpenBookTarget(openedBookUrl, targetId)
          } else if (openedBookUrl && getShowFirstFromSearch(window.location.search)) {
            await handleOpenFirstBookChallenge(openedBookUrl)
          }
          return
        } catch { /* fall through to default */ }
      }

      // ?filesystem=<url>[&name=<file>] — code kept at a public address: a ZIP,
      // a GitHub folder or a single file (Share → Gist / repository / Drive).
      // With &inbook= it is an exercise file, which can open inside its book.
      const fsParam = params.get('filesystem')
      if (fsParam) {
        const nameParam = params.get('name')
        const url = decodeURIComponent(fsParam)
        const name = nameParam ? decodeURIComponent(nameParam) : undefined
        try {
          const book = readHostedBookContext(window.location.search)
          if (book) {
            const choice = await dialogs.choose({
              title: 'Open shared code',
              message: 'This code was shared from a learning book.',
              detail: 'Open it inside that book, at its activity, or on its own as files.',
              buttons: [{ label: 'Open it on its own', value: 'files', tone: 'neutral' }, ...bookChoice(book)],
            })
            if (choice === 'book') {
              const files = (await fetchSharedFiles(url, { name })).files
              shareProblem = await openSharedCodeInBook(book, files)
              if (!shareProblem) return
            }
          }
          if (!shareProblem) shareProblem = await openSharedFilesystemUrl(url, name)
          if (!shareProblem) return
        } catch (e) {
          shareProblem = `Could not open the shared code: ${e instanceof Error ? e.message : String(e)}`
        }
      }

      // Clear any stale book nav state and load default
      persistBookNavState(null)

      const entry = await getEntryByPath('default', '/main.py')
      if (entry?.content) {
        const text = new TextDecoder().decode(entry.content)
        loadCodeText(text, 'main.py', '/main.py')
      }
      if (shareProblem) setCodeStatus(shareProblem)
    })().finally(() => setStartupSettled(true))
  }, [])

  // Compile Pyodide in a background worker straight away. The warmed worker is
  // claimed by the next Debug, Trace, or Run.
  useEffect(() => {
    prepareTraceWorker()
    return () => {
      traceWorkerStartGuardRef.current.cancel()
      if (traceStopTimeoutRef.current !== null) window.clearTimeout(traceStopTimeoutRef.current)
      traceStopTimeoutRef.current = null
      traceStopAckHandlerRef.current = null
      prewarmedTraceWorkerRef.current?.terminate()
      prewarmedTraceWorkerRef.current = null
      workerRef.current?.terminate()
      workerRef.current = null
    }
    // Mount and unmount only: a change of rung mid-session must not tear down
    // the run that is being restarted on the new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Autocomplete learns the student's modules again whenever they may have
  // changed: another filesystem, or a run that may have written files.
  useEffect(() => {
    if (!isRunning) syncCompletionFiles(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilesystemId, isRunning])

  // Switched off: its worker goes, and is started afresh if it is switched on.
  useEffect(() => {
    if (appSettings.autocomplete) return
    completionClientRef.current?.dispose()
    completionClientRef.current = null
  }, [appSettings.autocomplete])

  useEffect(() => () => { completionClientRef.current?.dispose() }, [])

  // If code or the user's preference selects main-thread execution, warm that
  // cached runtime too. This does not compete with the default trace worker.
  useEffect(() => {
    if (selectedRuntime === 'trace-worker') {
      if (!isRunning) prepareTraceWorker()
      return
    }
    if (isRunning) return
    prewarmedTraceWorkerRef.current?.terminate()
    prewarmedTraceWorkerRef.current = null
    void loadMainThreadPyodide().catch(() => { /* reported if an actual run needs it */ })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRuntime, isRunning])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('aqa_prelim_site_theme', theme) } catch { /* ignore */ }
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(theme === 'light' ? 'as-tracer-light' : 'as-tracer-dark')
    }
  }, [theme])

  useEffect(() => {
    if (!editorRef.current || !visiblePanels.code) return
    const frameId = requestAnimationFrame(() => editorRef.current?.layout())
    return () => cancelAnimationFrame(frameId)
  }, [leftWidth, fsSidebarWidth, leftSidebarSplit, inspectorSplit, centerVerticalSplit, effectiveDisplaySplit, showDisplayPane, isEditorCollapsed, isConsoleCollapsed, rightSidebarWidth, rightSidebarCollapsed, visiblePanels.code, visiblePanels.visualizer, visiblePanels.diagram, visiblePanels.output, visiblePanels.filesystem, isEditorFullScreen, activeGroupTab, isTabGrouped])

  useEffect(() => {
    if (!visiblePanels.diagram) setShowExportDialog(false)
  }, [visiblePanels.diagram])

  useEffect(() => { persistNoteOverrides(noteOverrides) }, [noteOverrides])
  useEffect(() => { persistSettings(appSettings) }, [appSettings])
  useEffect(() => { inputModeRef.current = appSettings.inputMode }, [appSettings.inputMode])
  useEffect(() => { persistEditorFontSize(editorFontSize) }, [editorFontSize])
  useEffect(() => { persistConsoleFontSize(consoleFontSize) }, [consoleFontSize])
  useEffect(() => { persistDisplayZoom(displayZoom) }, [displayZoom])
  // tkinter windows are DOM, not a bitmap: the renderer applies the zoom itself
  // so that mouse coordinates can be mapped back through it.
  useEffect(() => { tkRendererRef.current?.setZoom(displayZoom === 'fit' ? 'fit' : displayZoom / 100) }, [displayZoom])
  useEffect(() => { persistWatches(watches); watchesRef.current = watches }, [watches])
  useEffect(() => { persistNamedLayouts(savedLayouts) }, [savedLayouts])
  // A run's layout is never saved: a reload mid-run (or on a held run view)
  // comes back to the student's own panels, which the run's snapshot holds.
  // `isRunLayout` is a dependency so that entering or leaving it re-saves even
  // when the panels object itself did not change.
  useEffect(() => {
    persistLayoutPrefs({
      viewMode, visiblePanels: layoutPanelsToPersist(visiblePanels, runLayoutSnapshotRef.current?.visiblePanels ?? null),
      leftSidebarCollapsed, rightSidebarCollapsed, displaySplit, presentationDisplaySplit, editorCollapsed, consoleCollapsed, tabGroup,
    })
  }, [viewMode, visiblePanels, isRunLayout, leftSidebarCollapsed, rightSidebarCollapsed, displaySplit, presentationDisplaySplit, editorCollapsed, consoleCollapsed, tabGroup])

  // Something arriving in the right sidebar must be visible, or the student sees
  // nothing happen: opening a book, or turning on Teacher Tools or Structure,
  // re-opens the sidebar even when it was collapsed to its rail.
  const prevRightSectionsRef = useRef({ book: hasBookPanel, teacher: visiblePanels.teacherTools, structure: visiblePanels.diagram })
  useEffect(() => {
    const prev = prevRightSectionsRef.current
    const appeared = (hasBookPanel && !prev.book)
      || (visiblePanels.teacherTools && !prev.teacher)
      || (visiblePanels.diagram && !prev.structure)
    prevRightSectionsRef.current = { book: hasBookPanel, teacher: visiblePanels.teacherTools, structure: visiblePanels.diagram }
    if (appeared) setRightSidebarCollapsed(false)
    // A newly opened book starts at its 75% default rather than inheriting the
    // height the previous book was dragged to.
    if (hasBookPanel && !prev.book) setBookSectionHeight(null)
  }, [hasBookPanel, visiblePanels.teacherTools, visiblePanels.diagram])

  // A program waiting on input() must not be waiting behind a folded console,
  // or behind another tab of the tab group.
  // Once answered, the Display tab comes back with the next thing drawn (see
  // displayUpdated) — not on the answer itself, so whatever the program prints
  // in reply is still on screen until it draws again.
  useEffect(() => {
    if (!inputRequest || appSettings.inputMode === 'popup-dialog') return
    runHasConsoleOutputRef.current = true
    setConsoleCollapsed(false)
    setConsoleAutoFolded(false)
    if (isTabGrouped && activeGroupTab === 'display') displayTabAfterInputRef.current = true
    setGroupTab('console')
    // The terminal focused itself while it was still folded or behind another
    // tab, which a hidden element cannot take; once it is on screen, again.
    if (appSettings.inputMode === 'inline-console') {
      requestAnimationFrame(() => consoleTermRef.current?.focus())
    }
    // Only a new request moves anything; the tab group changing under a pending one must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputRequest, appSettings.inputMode])

  useEffect(() => startVersionPolling(() => setUpdateAvailable(true)), [])

  // Auto-collapse the File System section while code runs (more room for variables),
  // then restore whatever state it was in before the run.
  useEffect(() => {
    if (isRunning) {
      fsCollapsedBeforeRunRef.current = fsCollapsed
      setFsCollapsed(true)
    } else if (fsCollapsedBeforeRunRef.current !== null) {
      setFsCollapsed(fsCollapsedBeforeRunRef.current)
      fsCollapsedBeforeRunRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning])

  useEffect(() => {
    const text = getStoredFixedInputs(activeFilesystemId)
    setFixedInputsText(text)
  }, [activeFilesystemId])

  // (Fixed inputs now live in the console panel's Inputs tab — see toggleFixedInputs.)
  useEffect(() => { noteDraftRef.current = noteDraft }, [noteDraft])
  useEffect(() => { isInsightEditingRef.current = isInsightEditing }, [isInsightEditing])

  useEffect(() => {
    startTransition(() => {
      const nextOutlineModel = analyzePythonOutline(deferredCodeText)
      setStructureModel(buildPythonStructureModel(deferredCodeText))
      setDiagramModel(analyzePythonClasses(deferredCodeText))
      setHierarchyModel(analyzePythonFunctions(deferredCodeText))
      setOutlineModel(nextOutlineModel)
      setOutlineExpandedIds(new Set(getExpandableOutlineIds(nextOutlineModel)))
    })
  }, [deferredCodeText])

  useEffect(() => {
    if (!isRunning) return
    setIsPanelMenuOpen(false)
    setIsExecutionDialogOpen(false)
    setIsQuickSettingsOpen(false)
    setIsRunDropdownOpen(false)
  }, [isRunning])

  useEffect(() => {
    if (!isRunDropdownOpen) return
    const handle = (e: MouseEvent) => {
      if (!runDropdownRef.current?.contains(e.target as Node)) setIsRunDropdownOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [isRunDropdownOpen])

  // Close the breakpoint context menu / toolbar menu on outside click or Escape.
  useEffect(() => {
    if (!bpMenu && !isBpToolMenuOpen) return
    const handle = (e: MouseEvent) => {
      if (bpMenu && !bpMenuRef.current?.contains(e.target as Node)) setBpMenu(null)
      if (isBpToolMenuOpen && !bpToolMenuRef.current?.contains(e.target as Node)) setIsBpToolMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setBpMenu(null); setIsBpToolMenuOpen(false) } }
    document.addEventListener('mousedown', handle)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', handle); document.removeEventListener('keydown', onKey) }
  }, [bpMenu, isBpToolMenuOpen])

  useEffect(() => {
    if (!isPanelMenuOpen && !isLearningMenuOpen && !isQuickSettingsOpen) return
    const handlePointerDown = (event: MouseEvent) => {
      if (panelMenuRef.current?.contains(event.target as Node) || learningMenuRef.current?.contains(event.target as Node) || quickSettingsRef.current?.contains(event.target as Node)) return
      setIsPanelMenuOpen(false); setIsLearningMenuOpen(false); setIsQuickSettingsOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setIsPanelMenuOpen(false); setIsLearningMenuOpen(false); setIsQuickSettingsOpen(false) }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => { document.removeEventListener('mousedown', handlePointerDown); document.removeEventListener('keydown', handleKeyDown) }
  }, [isPanelMenuOpen, isLearningMenuOpen, isQuickSettingsOpen])

  // Function-key shortcuts (utils/shortcuts.ts): F5 Debug, Ctrl+F5 Run,
  // Ctrl+Shift+F5 Trace, the debugger's step keys, F11 full-screen editor.
  // Listened for on window in the capture phase, so they arrive before Monaco
  // or the xterm console can act on them — and before the browser reloads.
  // The handler is re-pointed every render (below, once it exists).
  const shortcutHandlerRef = useRef<(action: ShortcutAction) => void>(() => {})
  const shortcutStateRef = useRef({ isRunning: false, isPaused: false })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveShortcut(event, shortcutStateRef.current)
      if (!action) return
      event.preventDefault()
      event.stopPropagation()
      if (event.repeat || action.kind === 'swallow') return
      // A dialog has the keyboard: the key is claimed, so the page does not
      // reload, but nothing behind the dialog starts or steps.
      if (document.querySelector('[aria-modal="true"], dialog[open]')) return
      shortcutHandlerRef.current(action)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const drag = resizeDragRef.current
      if (!drag) return
      if (drag.type === 'col-main' && centerRef.current) {
        const rect = centerRef.current.getBoundingClientRect()
        setLeftWidth(Math.max(20, Math.min(80, ((e.clientX - rect.left) / rect.width) * 100)))
      } else if (drag.type === 'col-fssidebar') {
        setFsSidebarWidth(Math.max(160, Math.min(400, drag.startVal + (e.clientX - drag.startX))))
      } else if (drag.type === 'col-rightsidebar') {
        setRightSidebarWidth(Math.max(240, Math.min(600, drag.startVal + (drag.startX - e.clientX))))
      } else if (drag.type === 'row-booksec') {
        setBookSectionHeight(Math.max(80, drag.startVal + (e.clientY - drag.startY)))
      } else if (drag.type === 'row-teachersec') {
        setTeacherSectionHeight(Math.max(80, drag.startVal + (e.clientY - drag.startY)))
      } else if (drag.type === 'row-fs') {
        setFsSectionHeight(Math.max(80, drag.startVal + (e.clientY - drag.startY)))
      } else if (drag.type === 'row-globals') {
        setGlobalsHeight(Math.max(80, drag.startVal + (e.clientY - drag.startY)))
      } else if (drag.type === 'row-locals') {
        setLocalsHeight(Math.max(80, drag.startVal + (e.clientY - drag.startY)))
      } else if (drag.type === 'row-watches') {
        setWatchesHeight(Math.max(60, drag.startVal + (e.clientY - drag.startY)))
      } else if (drag.type === 'row-center' && centerRef.current) {
        const rect = centerRef.current.getBoundingClientRect()
        setCenterVerticalSplit(Math.max(20, Math.min(85, ((e.clientY - rect.top) / rect.height) * 100)))
      } else if (drag.type === 'row-display' && outputPaneRef.current) {
        const rect = outputPaneRef.current.getBoundingClientRect()
        const pct = Math.max(DISPLAY_SPLIT_MIN, Math.min(DISPLAY_SPLIT_MAX, ((e.clientY - rect.top) / rect.height) * 100))
        // The drag writes back to whichever split is currently in effect.
        if (isRunPresentationModeRef.current) setPresentationDisplaySplit(pct)
        else setDisplaySplit(pct)
      }
    }
    const onMouseUp = () => { resizeDragRef.current = null; document.body.style.cursor = ''; document.body.style.userSelect = '' }
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    return () => { document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp) }
  }, [])

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight
  }, [outputLog])

  useEffect(() => { consoleTabRef.current = consoleTab }, [consoleTab])
  useEffect(() => {
    if (!isRunning) returnToTraceTableAfterInputRef.current = false
  }, [isRunning])

  useEffect(() => {
    if (inputRequest === null) return
    const mode = appSettings.inputMode
    // inline-console is the xterm terminal — it self-handles prompts via the ConsoleTerminal prop
    if (mode === 'input-bar' && inlineInputRef.current) {
      inlineInputRef.current.focus(); inlineInputRef.current.select()
    } else if (mode === 'popup-dialog' && popupDialogRef.current) {
      if (!popupDialogRef.current.open) popupDialogRef.current.showModal()
    }
  }, [inputRequest]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const dialog = popupDialogRef.current
    if (!dialog) return
    if (inputRequest === null && dialog.open) dialog.close()
  }, [inputRequest])

  useEffect(() => { setGlobalsInspectorPath([]); setLocalsInspectorPath([]) }, [inspectorRootKey])
  useEffect(() => { setGlobalsInspectorPath([]); setLocalsInspectorPath([]) }, [showInterpreterVars])

  useEffect(() => {
    const previousKey = activeInsightKeyRef.current
    if (previousKey && previousKey !== activeInsightKey && isInsightEditingRef.current) {
      const previousDefinition = structureModel.definitionByKey[previousKey] || null
      const previousDefault = getDefaultDefinitionNote(previousDefinition)
      const nextValue = sanitizeNoteText(noteDraftRef.current)
      setNoteOverrides(current => {
        const updated = { ...current }
        if (!nextValue && !previousDefault) delete updated[previousKey]
        else if (nextValue === previousDefault) delete updated[previousKey]
        else updated[previousKey] = nextValue
        return updated
      })
      setIsInsightEditing(false)
    }
    activeInsightKeyRef.current = activeInsightKey
    if (!isInsightEditingRef.current) setNoteDraft(activeInsightText)
  }, [activeInsightKey, activeInsightText, structureModel.definitionByKey])

  useEffect(() => {
    if (!isRunning && isInsightEditingRef.current && activeInsightKeyRef.current) {
      const currentDefinition = structureModel.definitionByKey[activeInsightKeyRef.current] || null
      const defaultNote = getDefaultDefinitionNote(currentDefinition)
      const nextValue = sanitizeNoteText(noteDraftRef.current)
      setNoteOverrides(current => {
        const updated = { ...current }
        if (!nextValue && !defaultNote) delete updated[activeInsightKeyRef.current]
        else if (nextValue === defaultNote) delete updated[activeInsightKeyRef.current]
        else updated[activeInsightKeyRef.current] = nextValue
        return updated
      })
      setIsInsightEditing(false)
    }
  }, [isRunning, structureModel.definitionByKey])

  // Sync breakpoints into editor decorations
  useEffect(() => {
    const editor = editorRef.current
    const decorations = breakpointDecorationsRef.current
    if (!editor || !decorations) return
    decorations.set(buildBreakpointDecorations(breakpoints))
  }, [breakpoints])

  // Sync current line highlight into editor decorations
  useEffect(() => {
    const editor = editorRef.current
    const decorations = editorDecorationsRef.current
    if (!editor || !decorations) return
    if (currentLine < 1) { decorations.set([]); return }
    decorations.set([{
      range: { startLineNumber: currentLine, startColumn: 1, endLineNumber: currentLine, endColumn: 1 },
      options: { isWholeLine: true, className: 'monaco-trace-line', glyphMarginClassName: 'monaco-trace-glyph', stickiness: 1 },
    }])
    editor.revealLineInCenterIfOutsideViewport(currentLine)
  }, [currentLine])

  // Sync inline trace value annotations (current line + one-line trail)
  useEffect(() => {
    const decorations = traceValueDecorationsRef.current
    if (!decorations) return
    if (!appSettings.inlineTraceValues || currentLine < 1 || !simState) {
      decorations.set([])
      prevTraceLineRef.current = -1
      return
    }
    const localsNode = localsInspectorRoot?.node
    const globalsNode = globalsInspectorRoot?.node
    const allEntries = [
      ...((localsNode?.kind === 'scope' || localsNode?.kind === 'mapping') ? (localsNode.entries ?? []) : []),
      ...((globalsNode?.kind === 'scope' || globalsNode?.kind === 'mapping') ? (globalsNode.entries ?? []) : []),
    ]
    if (allEntries.length === 0) { decorations.set([]); prevTraceLineRef.current = currentLine; return }

    const model = editorRef.current?.getModel()

    const valueMap = new Map<string, string>()
    for (const entry of allEntries) {
      const label = String(entry.label ?? '').replace(/^['"]|['"]$/g, '')
      if (!label) continue
      const node = entry.value
      if (!node) continue
      if (node.kind === 'primitive') {
        const raw = typeof node.value === 'string' ? node.value : String(node.summary ?? node.value)
        const truncated = raw.length > 20 ? raw.slice(0, 20) + '…' : raw
        valueMap.set(label, typeof node.value === 'string' ? `"${truncated}"` : truncated)
      } else {
        valueMap.set(label, node.summary ?? node.type ?? '?')
      }
    }

    const buildDec = (line: number) => {
      if (line < 1 || !model) return null
      const tokens = (model.getLineContent(line).match(/\b[a-zA-Z_]\w*\b/g) ?? [])
      const parts: string[] = []
      for (const name of [...new Set(tokens)].filter(t => !PYTHON_KEYWORDS.has(t))) {
        if (parts.length >= 4) break
        if (valueMap.has(name)) parts.push(`${name}=${valueMap.get(name)}`)
      }
      if (parts.length === 0) return null
      const lineEnd = model.getLineMaxColumn(line)
      return {
        range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: lineEnd },
        options: { after: { content: `  // ${parts.join(', ')}`, inlineClassName: 'monaco-trace-inline-value' } },
      }
    }

    const newDecs = []
    const cur = buildDec(currentLine)
    if (cur) newDecs.push(cur)
    const prevLine = prevTraceLineRef.current
    if (prevLine >= 1 && prevLine !== currentLine) {
      const prev = buildDec(prevLine)
      if (prev) newDecs.push(prev)
    }
    decorations.set(newDecs)
    prevTraceLineRef.current = currentLine
  }, [currentLine, simState, appSettings.inlineTraceValues, globalsInspectorRoot, localsInspectorRoot])

  // Turtle scrubber playback: advance one step per interval, stop at end
  useEffect(() => {
    if (!turtleScrubPlaying) return
    const maxStep = scrubCount - 1
    if (turtleScrubStep >= maxStep) { setTurtleScrubPlaying(false); return }
    const id = window.setTimeout(() => {
      setTurtleScrubStep(prev => Math.min(prev + 1, scrubCountNow() - 1))
    }, turtleScrubSpeed)
    return () => window.clearTimeout(id)
  }, [turtleScrubPlaying, turtleScrubStep, scrubCount, turtleScrubSpeed])

  // The Python turtle's window shows the step the slider is on; the newest is
  // the live drawing itself.
  useEffect(() => {
    const canvasId = pyTurtleCanvasRef.current
    const renderer = tkRendererRef.current
    if (canvasId === null || !renderer || pyTurtleFrames === 0) return
    renderer.showCanvasFrame(canvasId, turtleScrubStep >= pyTurtleFrames - 1 ? null : turtleScrubStep)
  }, [turtleScrubStep, pyTurtleFrames])

  // ── Breakpoint mutation helpers ────────────────────────────────────────────
  const commitBreakpoints = (next: Map<number, Breakpoint>) => {
    breakpointsRef.current = next
    setBreakpoints(new Map(next))
  }
  const toggleBreakpointAt = (line: number) => {
    const next = new Map(breakpointsRef.current)
    if (next.has(line)) next.delete(line)
    else next.set(line, { enabled: true, condition: '' })
    commitBreakpoints(next)
  }
  const setBreakpointAt = (line: number, bp: Breakpoint) => {
    const next = new Map(breakpointsRef.current)
    next.set(line, bp)
    commitBreakpoints(next)
  }
  const removeBreakpointAt = (line: number) => {
    const next = new Map(breakpointsRef.current)
    next.delete(line)
    commitBreakpoints(next)
  }
  const setAllBreakpointsEnabled = (enabled: boolean) => {
    const next = new Map<number, Breakpoint>()
    for (const [line, bp] of breakpointsRef.current) next.set(line, { ...bp, enabled })
    commitBreakpoints(next)
  }
  const editBreakpointConditionAt = async (line: number) => {
    const existing = breakpointsRef.current.get(line)
    const condition = await dialogs.prompt({
      title: 'Conditional breakpoint',
      message: 'Pause here only when this Python expression is true (leave blank to clear):',
      defaultValue: existing?.condition ?? '',
      placeholder: 'e.g. i == 5 and total > 100',
      confirmLabel: 'Set',
    })
    if (condition === null) return
    setBreakpointAt(line, { enabled: existing?.enabled ?? true, condition: condition.trim() })
  }

  // ── Monaco editor handlers ────────────────────────────────────────────────

  const handleEditorBeforeMount = (monaco: Monaco) => {
    if (!(window as { __asTracerMonacoThemeDefined?: boolean }).__asTracerMonacoThemeDefined) {
      monaco.editor.defineTheme('as-tracer-dark', MONACO_DARK_THEME)
      monaco.editor.defineTheme('as-tracer-light', MONACO_LIGHT_THEME)
      ;(window as { __asTracerMonacoThemeDefined?: boolean }).__asTracerMonacoThemeDefined = true
    }
  }

  const handleEditorMount = (editor: MonacoEditor.IStandaloneCodeEditor, monaco: Monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
    editorDecorationsRef.current = editor.createDecorationsCollection()
    breakpointDecorationsRef.current = editor.createDecorationsCollection()
    traceValueDecorationsRef.current = editor.createDecorationsCollection()
    parsonsDecorationsRef.current = editor.createDecorationsCollection()
    parsonsAuthoringKeyRef.current = editor.createContextKey('coderParsonsAuthoring', false)
    // Shown on the right-click menu only while a Parsons answer is being authored.
    ;([['fixed', 'Fixed (stays in place)'], ['movable', 'Movable (the student arranges it)'], ['distractor', 'Distractor (does not belong)']] as const)
      .forEach(([role, label], i) => {
        editor.addAction({
          id: `parsons-role-${role}`,
          label: `Parsons: mark as ${label}`,
          precondition: 'coderParsonsAuthoring',
          contextMenuGroupId: '0_parsons',
          contextMenuOrder: i + 1,
          run: () => parsonsRoleRef.current(role),
        })
      })
    // Restore breakpoint glyphs: the editor may be remounting after a run that
    // hid the code panel, and the [breakpoints] effect won't re-fire on remount.
    breakpointDecorationsRef.current.set(buildBreakpointDecorations(breakpointsRef.current))
    applyEditorIndent(detectIndentUnit(editor.getValue()) ?? DEFAULT_INDENT)

    // Autocomplete: Jedi answers for every Python model of this Monaco instance.
    if (!monacoWithCompletion.has(monaco)) {
      monacoWithCompletion.add(monaco)
      registerPythonCompletion(monaco, {
        client: () => completionClientRef.current,
        enabled: () => autocompleteOnRef.current,
        path: () => completionPathRef.current,
      })
    }
    editor.onDidFocusEditorText(() => { startCompletion(); syncCompletionFiles() })

    editor.onMouseDown(e => {
      if (e.event.leftButton && e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN) {
        const line = e.target.position?.lineNumber
        if (!line) return
        setBpMenu(null)
        toggleBreakpointAt(line)
      }
    })

    // Right-click on the glyph margin opens a custom breakpoint menu (disable /
    // delete / edit condition). A capture-phase listener lets us suppress
    // Monaco's own context menu only for the glyph margin.
    const domNode = editor.getDomNode()
    if (domNode) {
      domNode.addEventListener('contextmenu', (ev: MouseEvent) => {
        const target = editor.getTargetAtClientPoint(ev.clientX, ev.clientY)
        if (target && target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN) {
          const line = target.position?.lineNumber
          if (!line) return
          ev.preventDefault()
          ev.stopPropagation()
          setBpMenu({ line, x: ev.clientX, y: ev.clientY })
        }
      }, true)
    }

    // Track cursor position for notes editing
    editor.onDidChangeCursorPosition(e => {
      setEditorCursorLine(e.position.lineNumber)
    })

    // Ctrl+Shift+> / < — editor font size, as in Python Sponge (and the older
    // Ctrl+Alt+Shift chord). Monaco's own Ctrl+Shift+. / , (in-place replace)
    // gives way: an action's keybinding is registered after the defaults.
    const KM = monaco.KeyMod
    const KC = monaco.KeyCode

    // Ctrl/Cmd+S — save to the virtual filesystem instead of the browser's save dialog.
    editor.addAction({
      id: 'save-to-vfs',
      label: 'Save File',
      keybindings: [KM.CtrlCmd | KC.KeyS],
      run: () => { saveCodeRef.current() },
    })
    editor.addAction({
      id: 'increase-font-size',
      label: 'Increase Font Size',
      keybindings: [KM.CtrlCmd | KM.Shift | KC.Period, KM.CtrlCmd | KM.Alt | KM.Shift | KC.Period],
      run: (ed) => {
        const size = ed.getOption(monaco.editor.EditorOption.fontSize)
        const next = EDITOR_FONT_SIZES.find(sz => sz > size) ?? size
        ed.updateOptions({ fontSize: next })
        setEditorFontSize(next)
      },
    })
    editor.addAction({
      id: 'decrease-font-size',
      label: 'Decrease Font Size',
      keybindings: [KM.CtrlCmd | KM.Shift | KC.Comma, KM.CtrlCmd | KM.Alt | KM.Shift | KC.Comma],
      run: (ed) => {
        const size = ed.getOption(monaco.editor.EditorOption.fontSize)
        const next = [...EDITOR_FONT_SIZES].reverse().find(sz => sz < size) ?? size
        ed.updateOptions({ fontSize: next })
        setEditorFontSize(next)
      },
    })

    editor.addAction({
      id: 'add-to-watches',
      label: 'Add Selection to Watches',
      contextMenuGroupId: 'navigation',
      contextMenuOrder: 1.5,
      precondition: 'editorHasSelection',
      run: (ed) => {
        const selection = ed.getSelection()
        if (!selection || selection.isEmpty()) return
        const text = ed.getModel()?.getValueInRange(selection)?.trim()
        if (!text) return
        setWatches(w => w.includes(text) ? w : [...w, text])
      },
    })

    setIsEditorReady(true)
  }

  const handleEditorChange = (value: string | undefined) => {
    if (applyingEditorValueRef.current) return
    const nextValue = value ?? ''
    if (traceSessionRef.current) {
      traceSessionRef.current = null
      setTraceSession(null)
      if (consoleTab === 'trace-table') setConsoleTab('console')
    }
    traceWorkerSourceRef.current = { ...traceWorkerSourceRef.current, code: nextValue }
    setCodeText(nextValue)
    setCodeStatus(nextValue.trim() ? 'Code edited in the browser.' : 'Editor is empty. Load or type Python.')
    setIsUnsaved(openFilePath !== null && nextValue !== savedCodeRef.current)
    // Typing is an answer too: a backup the student dismissed gives way to
    // the changes they are making now.
    draftGateFsRef.current = null
  }

  // ── Code loading ─────────────────────────────────────────────────────────

  const canSwitchCodeSource = () => {
    if (!isRuntimeSourceLocked({
      isRunning: isRunningRef.current,
      hasWorker: workerRef.current !== null,
      isStarting: traceWorkerStartGuardRef.current.isStarting,
    })) return true
    setCodeStatus('Stop the running program before changing code or switching files.')
    return false
  }

  const handleConsoleTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
      .filter(tab => !tab.disabled)
    if (!tabs.length) return
    const currentIndex = Math.max(0, tabs.indexOf(document.activeElement as HTMLButtonElement))
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? tabs.length - 1
        : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    event.preventDefault()
    tabs[nextIndex].focus()
    tabs[nextIndex].click()
  }

  // One Monaco model serves every file, and a model only guesses its
  // indentation when it is created, so each file's is set here as it arrives.
  const applyEditorIndent = (unit: IndentUnit) => {
    setEditorIndent(unit)
    const size = unit === 'tab' ? 4 : unit
    editorRef.current?.getModel()?.updateOptions({ insertSpaces: unit !== 'tab', tabSize: size, indentSize: size })
  }

  // Picking an indentation in the settings menu re-indents the open file to
  // it, as one undoable edit that leaves the file unsaved.
  const handleEditorIndentChange = (unit: IndentUnit) => {
    const editor = editorRef.current
    const model = editor?.getModel()
    if (editor && model && !isParsonsChallenge) {
      const edits = reindentEdits(model.getValue(), editorIndent, unit)
      if (edits.length > 0) {
        editor.pushUndoStop()
        editor.executeEdits('reindent', edits.map(edit => ({
          range: { startLineNumber: edit.line, startColumn: 1, endLineNumber: edit.line, endColumn: edit.oldLength + 1 },
          text: edit.newText,
        })))
        editor.pushUndoStop()
        setCodeStatus(`Re-indented with ${describeIndent(unit).toLowerCase()}.`)
      }
    }
    applyEditorIndent(unit)
  }

  const replaceProgrammaticEditorCode = (
    text: string,
    unsaved: boolean,
    source?: Omit<TraceWorkerStartSource, 'code'>,
  ) => {
    if (!canSwitchCodeSource()) return false
    traceWorkerSourceRef.current = {
      ...(source ?? traceWorkerSourceRef.current),
      code: text,
    }
    setCodeText(text)
    if (editorRef.current) {
      applyingEditorValueRef.current = true
      editorRef.current.setValue(text)
      applyingEditorValueRef.current = false
    }
    applyEditorIndent(detectIndentUnit(text) ?? DEFAULT_INDENT)
    setIsUnsaved(unsaved)
    return true
  }

  const loadCodeText = (text: string, fileName = DEFAULT_CODE_FILENAME, vfsPath: string | null = null) => {
    const cleanCode = cleanCodeText(text)
    if (!replaceProgrammaticEditorCode(cleanCode, false, {
      filesystemId: activeFilesystemId,
      workingDirectory: currentWorkingDir,
      sourcePath: vfsPath ?? fileName,
    })) return false
    breakpointsRef.current = new Map()
    setBreakpoints(new Map())
    setCodeFileName(fileName)
    setCodeStatus(`${fileName} loaded.`)
    setOpenFilePath(vfsPath)
    savedCodeRef.current = cleanCode
    setCurrentLine(-1); setCurrentFunc(''); setCurrentClass(''); setSimState(null)
    setInputRequest(null); setInputValue(''); setOutputLog(''); setActiveRuntime('')
    traceSessionRef.current = null; setTraceSession(null); setConsoleTab('console')
    setMainThreadStatus('Main-thread runtime is ready.')
    setIsInsightEditing(false); setShowExportDialog(false)

    return true
  }

  const handleLoadButtonClick = () => {
    if (!canSwitchCodeSource()) return
    if (fileInputRef.current) { fileInputRef.current.value = ''; fileInputRef.current.click() }
  }

  const handleCodeFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!canSwitchCodeSource()) { event.target.value = ''; return }
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const rawBuffer = await file.arrayBuffer()
      const mime = file.type || guessMimeType(file.name)
      const name = file.name || DEFAULT_CODE_FILENAME
      const content = isTextMime(mime) ? new TextDecoder().decode(rawBuffer) : ''
      setPendingCodeLoad({ content, name, rawBuffer, mimeType: mime })
      setShowCodeSaveDialog(true)
    } catch { setCodeStatus('Failed to read the selected file.') }
    finally { event.target.value = '' }
  }

  const handleCodeSaveDialogSave = async (parentPath: string, filename: string) => {
    if (!pendingCodeLoad) return
    if (isTextMime(pendingCodeLoad.mimeType) && !canSwitchCodeSource()) return
    try {
      const path = parentPath === '/' ? `/${filename}` : `${parentPath}/${filename}`
      const mimeType = pendingCodeLoad.mimeType || guessMimeType(filename)
      await writeFile(activeFilesystemId, path, pendingCodeLoad.rawBuffer, mimeType)
      if (isTextMime(mimeType)) {
        if (loadCodeText(pendingCodeLoad.content, filename, path)) revealEditor()
      } else {
        setCodeStatus(`${filename} saved to virtual filesystem.`)
      }
      setPendingCodeLoad(null); setShowCodeSaveDialog(false)
      setVfsReloadTrigger(t => t + 1)
    } catch (err) { setCodeStatus(`Failed to save: ${String(err)}`) }
  }

  const handleNewFileButton = () => {
    if (!canSwitchCodeSource()) return
    setPendingCodeLoad({ content: '', name: 'new_file.py', rawBuffer: new ArrayBuffer(0), mimeType: 'text/x-python' })
    setShowCodeSaveDialog(true)
  }

  // Mirror a filesystem mutation to the connected local OS folder, if the active
  // filesystem is the one backed by a live folder handle. No-op otherwise.
  const syncToLocalFolder = async (op: LocalFolderSyncOp): Promise<void> => {
    if (localFolderFsId !== activeFilesystemId) return
    const handle = localFolderHandleRef.current
    if (!handle) return
    try {
      let perm = await handle.queryPermission({ mode: 'readwrite' })
      if (perm !== 'granted') perm = await handle.requestPermission({ mode: 'readwrite' })
      if (perm !== 'granted') { setCodeStatus('Local folder is not writable (permission not granted).'); return }
      switch (op.kind) {
        case 'write': await writeFileToFolderHandle(handle, op.path, op.content); break
        case 'mkdir': await mkdirInFolderHandle(handle, op.path); break
        case 'delete': await deleteFromFolderHandle(handle, op.path); break
        case 'rename': await renameInFolderHandle(handle, op.path, op.newName); break
      }
    } catch (e) {
      setCodeStatus(`Local folder sync failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const handleSaveCode = async () => {
    if (!hasCode) return
    if (openFilePath) {
      const content = new TextEncoder().encode(codeText)
      await writeFile(activeFilesystemId, openFilePath, content.buffer as ArrayBuffer, guessMimeType(openFilePath))
      savedCodeRef.current = codeText
      setIsUnsaved(false)
      clearDraft(activeFilesystemId)
      setCodeStatus(`Saved to ${openFilePath}.`)
      setVfsReloadTrigger(t => t + 1)
      await syncToLocalFolder({ kind: 'write', path: openFilePath, content: content.buffer as ArrayBuffer })
    } else {
      // Nothing to save over yet: Save is Save as.
      handleSaveCodeAs()
    }
  }
  saveCodeRef.current = () => { void handleSaveCode() }

  const handleSaveCodeAs = () => {
    if (!hasCode || isRunning) return
    setShowSaveAsDialog(true)
  }

  /**
   * Save as: the editor's text goes to a new file, which the editor then has
   * open. The file it had open keeps its last saved version. The editor itself
   * is untouched — undo, cursor and breakpoints all carry on.
   */
  const handleSaveAsDialogSave = async (parentPath: string, filename: string) => {
    const path = parentPath === '/' ? `/${filename}` : `${parentPath}/${filename}`
    const fsId = activeFilesystemId
    if (readOnlyPaths.includes(path)) {
      await dialogs.alert({ title: 'Read-only file', message: `"${filename}" is used by this activity, so it cannot be replaced. Choose another name.` })
      return
    }
    try {
      const existing = await getEntryByPath(fsId, path)
      if (existing && path !== openFilePath && !(await dialogs.confirm({
        title: 'Replace file?',
        message: `"${filename}" already exists in ${parentPath === '/' ? 'Root' : parentPath}. Replace it with the editor's code?`,
        confirmLabel: 'Replace', danger: true,
      }))) return
      const text = codeText
      const content = new TextEncoder().encode(text).buffer as ArrayBuffer
      await writeFile(fsId, path, content, guessMimeType(filename))
      setOpenFilePath(path)
      setCodeFileName(filename)
      savedCodeRef.current = text
      setIsUnsaved(false)
      clearDraft(fsId)
      setCodeStatus(`Saved as ${path}.`)
      setShowSaveAsDialog(false)
      setVfsReloadTrigger(t => t + 1)
      await syncToLocalFolder({ kind: 'write', path, content })
    } catch (err) { setCodeStatus(`Failed to save: ${String(err)}`) }
  }

  const handleCloseFile = async () => {
    if (!canSwitchCodeSource()) return
    if (!openFilePath) return
    if (isUnsaved) {
      const choice = await dialogs.choose({
        title: 'Close file',
        message: `Save changes to "${codeFileName}" before closing?`,
        buttons: [
          { label: 'Save', value: 'save', tone: 'primary' },
          { label: "Don't save", value: 'discard', tone: 'neutral' },
          { label: 'Cancel', value: 'cancel', tone: 'neutral' },
        ],
      })
      if (choice === 'cancel' || choice === null) return
      if (choice === 'save') await saveCurrentToVFS()
      else clearDraft(activeFilesystemId)
    }
    if (!clearEditorForSwitch()) return
  }

  const saveCurrentToVFS = async () => {
    // Edit mode, Solution tab: the solution lives in the book source, never the
    // per-challenge working filesystem.
    if (isBookEditMode && editorTab === 'solution' && bookEditSession && solutionPathRef.current) {
      try {
        await bookEdit.writeBookFile(bookEditSession.srcFsId, solutionPathRef.current, codeText)
        savedCodeRef.current = codeText
        setIsUnsaved(false)
      } catch { return false }
      return true
    }
    if (!openFilePath) return true
    const content = new TextEncoder().encode(codeText)
    try {
      await writeFile(activeFilesystemId, openFilePath, content.buffer as ArrayBuffer, guessMimeType(openFilePath))
      savedCodeRef.current = codeText
      setIsUnsaved(false)
      // Every run saves through here, so a run clears the backup too.
      clearDraft(activeFilesystemId)
      setVfsReloadTrigger(t => t + 1)
    } catch { return false }
    await syncToLocalFolder({ kind: 'write', path: openFilePath, content: content.buffer as ArrayBuffer })
    // Edit mode, Starter tab: mirror the starter into the book source too.
    if (isBookEditMode && editorTab === 'starter' && bookEditSession && activeBookChallengeRef.current?.py) {
      try { await bookEdit.writeBookFile(bookEditSession.srcFsId, activeBookChallengeRef.current.py, codeText) }
      catch { /* best effort */ }
    }
    return true
  }

  const handleReloadFolder = async () => {
    if (!canSwitchCodeSource()) return
    const handle = localFolderHandleRef.current
    if (!handle || localFolderFsId !== activeFilesystemId) return
    if (isUnsaved && !(await dialogs.confirm({
      title: 'Reload from folder',
      message: 'You have unsaved editor changes that will be overwritten by the folder contents. Reload anyway?',
      confirmLabel: 'Reload', danger: true,
    }))) return
    try {
      let perm = await handle.queryPermission({ mode: 'readwrite' })
      if (perm !== 'granted') perm = await handle.requestPermission({ mode: 'readwrite' })
      if (perm !== 'granted') { setCodeStatus('Folder permission denied.'); return }
      const fileMap = await readDirectoryToMap(handle)
      if (!canSwitchCodeSource()) return
      await importFileMapToFs(activeFilesystemId, fileMap, true)
      setVfsReloadTrigger(t => t + 1)
      if (openFilePath) {
        const entry = await getEntryByPath(activeFilesystemId, openFilePath)
        if (entry?.content) {
          const text = new TextDecoder().decode(entry.content)
          loadCodeText(text, codeFileName, openFilePath)
        }
      }
      setCodeStatus('Reloaded from local folder.')
    } catch (e) {
      setCodeStatus(`Reload from folder failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  // Drop the live link but keep the filesystem as an independent virtual one.
  const handleDisconnectFolder = () => {
    localFolderHandleRef.current = null
    setLocalFolderFsId(null)
    setDiskDeleteWarnDismissed(false)
    setCodeStatus('Disconnected from local folder. This is now an independent virtual filesystem.')
  }

  // Remove the connected folder's filesystem entirely and return to the default.
  const handleCloseFolder = async () => {
    if (!canSwitchCodeSource()) return
    const fsId = localFolderFsId
    if (!(await dialogs.confirm({
      title: 'Close connected folder',
      message: 'Close the connected folder?',
      detail: 'Your files remain on disk; this just removes the in-app filesystem and returns to the default.',
      confirmLabel: 'Close', danger: true,
    }))) return
    if (!canSwitchCodeSource()) return
    localFolderHandleRef.current = null
    setLocalFolderFsId(null)
    setDiskDeleteWarnDismissed(false)
    if (fsId && fsId !== 'default') {
      try { await deleteFilesystem(fsId) } catch { /* ignore */ }
    }
    if (!clearEditorForSwitch()) return
    setActiveFilesystemId('default')
    setCurrentWorkingDir('/')
    setVfsReloadTrigger(t => t + 1)
    setCodeStatus('Closed connected folder.')
  }

  /**
   * New file, from the File System panel: settle the editor's unsaved changes
   * before a name is even asked for, because the new file then opens in their
   * place. Only one file is ever open — a second, unsaved tab is too easily
   * lost in a browser. False cancels the new file.
   */
  const handleBeforeNewFile = async (): Promise<boolean> => {
    if (!canSwitchCodeSource()) return false
    if (!openFilePath || codeText === savedCodeRef.current) return true
    const choice = await dialogs.choose({
      title: 'New file',
      message: `Save changes to "${codeFileName}" before creating a new file?`,
      buttons: [
        { label: 'Save', value: 'save', tone: 'primary' },
        { label: "Don't save", value: 'discard', tone: 'neutral' },
        { label: 'Cancel', value: 'cancel', tone: 'neutral' },
      ],
    })
    if (choice === 'cancel' || choice === null) return false
    if (choice === 'save') return saveCurrentToVFS()
    return true
  }

  /** `unsavedSettled`: the student has already said what happens to the editor's changes. */
  const onOpenVFSFile = async (entry: VFSEntry, { unsavedSettled = false } = {}) => {
    if (!canSwitchCodeSource()) return
    if (entry.type !== 'file') return
    const mime = entry.mimeType ?? guessMimeType(entry.name)
    // Shown over the program, never loaded in its place: Run and Submit use
    // whatever the editor holds.
    if (isParsonsChallenge || readOnlyPaths.includes(entry.path)) {
      const text = isTextMime(mime) && entry.content ? new TextDecoder().decode(entry.content) : null
      setReadOnlyFileView({ path: entry.path, name: entry.name, text })
      revealEditor()
      return
    }
    if (!isTextMime(mime)) {
      setCodeStatus(`Cannot open '${entry.name}' in the editor (not a text file). Use the file panel to download it.`)
      return
    }
    if (readOnlyFileView && entry.path === openFilePath) {
      // Back to the program underneath, unsaved changes and all.
      setReadOnlyFileView(null)
      revealEditor()
      return
    }
    if (!unsavedSettled && openFilePath && codeText !== savedCodeRef.current) {
      const choice = await dialogs.choose({
        title: 'Open file',
        message: `Save changes to "${codeFileName}" before opening "${entry.name}"?`,
        buttons: [
          { label: 'Save', value: 'save', tone: 'primary' },
          { label: "Don't save", value: 'discard', tone: 'neutral' },
          { label: 'Cancel', value: 'cancel', tone: 'neutral' },
        ],
      })
      if (choice === 'cancel' || choice === null) return
      if (choice === 'save') await saveCurrentToVFS()
    }
    if (entry.content) {
      const text = new TextDecoder().decode(entry.content)
      // Opening a file into a folded editor would look like nothing happened.
      if (loadCodeText(text, entry.name, entry.path)) {
        setReadOnlyFileView(null)
        revealEditor()
      }
    }
  }

  // ── Unsaved-changes backup (utils/editorDraft.ts) ─────────────────────────

  // Book edit mode is left out: its Solution tab saves into the book's source
  // filesystem, not the one on screen, so a backup could not say which it was.
  const draftsEnabled = startupSettled && !isBookEditMode
  // What pagehide needs, current as of the last render.
  const draftSnapshotRef = useRef({ enabled: false, fsId: '', path: null as string | null, code: '' })
  draftSnapshotRef.current = { enabled: draftsEnabled, fsId: activeFilesystemId, path: openFilePath, code: codeText }

  const syncDraft = () => {
    const { enabled, fsId, path, code } = draftSnapshotRef.current
    if (!enabled || !path || draftGateFsRef.current === fsId) return
    if (code !== savedCodeRef.current) writeDraft(fsId, { path, content: code, savedAt: Date.now() })
    else clearDraft(fsId)
  }

  // Kept shortly after typing pauses, rather than on every keystroke.
  useEffect(() => {
    if (!draftsEnabled || !openFilePath) return
    const timer = window.setTimeout(syncDraft, 500)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeText, openFilePath, activeFilesystemId, draftsEnabled])

  // …and immediately when the page is hidden or closed, so the last half
  // second of typing is not the part that goes. `visibilitychange` is the one
  // that fires reliably on an iPad; `pagehide` covers closing the tab.
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden') syncDraft() }
    window.addEventListener('pagehide', syncDraft)
    document.addEventListener('visibilitychange', flush)
    return () => {
      window.removeEventListener('pagehide', syncDraft)
      document.removeEventListener('visibilitychange', flush)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Put a backup's changes back in the editor, unsaved, exactly as they were left. */
  const restoreDraft = async (fsId: string, draft: EditorDraft) => {
    if (fsId !== activeFilesystemId || !canSwitchCodeSource()) return
    if (openFilePath !== draft.path) {
      const entry = await getEntryByPath(fsId, draft.path)
      if (!entry?.content) return
      if (!loadCodeText(new TextDecoder().decode(entry.content), entry.name, entry.path)) return
    }
    replaceProgrammaticEditorCode(draft.content, true)
    setCodeStatus(`Restored unsaved changes to ${draft.path.replace(/^.*\//, '')}.`)
    revealEditor()
  }
  const restoreDraftRef = useRef(restoreDraft)
  restoreDraftRef.current = restoreDraft

  /** Offer a filesystem's backup, if it holds changes the saved file does not. */
  const offerDraft = async (fsId: string, draft: EditorDraft) => {
    const release = () => { if (draftGateFsRef.current === fsId) draftGateFsRef.current = null }
    const entry = await getEntryByPath(fsId, draft.path)
    // A file that is gone was deleted on purpose; one that matches was saved
    // after all (a run, say, that the tab closed straight after).
    // Nor is a backup of a file that has since been made read-only any use.
    if (!entry?.content || cleanCodeText(new TextDecoder().decode(entry.content)) === draft.content
      || readOnlyPathsRef.current.includes(draft.path)) {
      clearDraft(fsId)
      release()
      return
    }
    const name = draft.path.replace(/^.*\//, '')
    const choice = await dialogs.choose({
      title: 'Recover unsaved changes?',
      message: `"${name}" has changes from ${describeDraftTime(draft.savedAt)} that were never saved — the page closed before they were.`,
      detail: 'Restore them to carry on where you left off, or open the last saved version instead.',
      buttons: [
        { label: 'Restore my changes', value: 'restore', tone: 'primary' },
        { label: 'Use last saved version', value: 'saved', tone: 'neutral' },
      ],
    })
    // Dismissed: keep the backup (the gate stays up until the student types),
    // so it is offered again next time rather than lost to a stray Escape.
    if (choice === null) return
    if (choice === 'saved') clearDraft(fsId)
    release()
    if (choice === 'restore') await restoreDraftRef.current(fsId, draft)
  }

  // While a book is open, `default` is only where the editor is parked — on the
  // contents page, and for a moment on the way into an activity before its
  // filesystem loads — never the student's own work. Offering its backup then
  // asked about main.py over a book they were still reading, on every walk
  // back to the contents. It waits until the book is closed instead.
  const bookParksDefault = !!bookNavState && activeFilesystemId === 'default'
  useEffect(() => {
    draftGateFsRef.current = null
    if (!draftsEnabled || bookParksDefault) return
    const draft = readDraft(activeFilesystemId)
    if (!draft) return
    draftGateFsRef.current = activeFilesystemId
    void offerDraft(activeFilesystemId, draft)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilesystemId, draftsEnabled, bookParksDefault])

  const handlePreviewHtml = async (entry: VFSEntry) => {
    if (entry.type !== 'file' || !isHtmlFile(entry.name, entry.mimeType ?? guessMimeType(entry.name))) {
      setCodeStatus(`Cannot preview '${entry.name}' as HTML.`)
      return
    }
    if (isUnsaved) {
      const saved = await saveCurrentToVFS()
      if (!saved) {
        setCodeStatus('Could not save the current file before previewing HTML.')
        return
      }
    }
    try {
      await ensureVfsPreviewServiceWorker()
      setHtmlPreview({
        fsId: entry.fsId,
        path: entry.path,
        name: entry.name,
        url: buildVfsPreviewUrl(entry.fsId, entry.path),
      })
      setCodeStatus(`Previewing ${entry.path}.`)
    } catch (error) {
      setCodeStatus(`HTML preview unavailable: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const refreshHtmlPreview = async () => {
    if (!htmlPreview) return
    if (isUnsaved) {
      const saved = await saveCurrentToVFS()
      if (!saved) {
        setCodeStatus('Could not save the current file before refreshing the HTML preview.')
        return
      }
    }
    try {
      await ensureVfsPreviewServiceWorker()
      setHtmlPreview(current => current
        ? { ...current, url: buildVfsPreviewUrl(current.fsId, current.path) }
        : current)
    } catch (error) {
      setCodeStatus(`HTML preview unavailable: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  // ── Note management ───────────────────────────────────────────────────────

  const saveInsightNote = (targetKey = effectiveNoteKey, rawValue = noteDraftRef.current, closeEditor = true) => {
    if (!targetKey) return
    const nextValue = sanitizeNoteText(rawValue)
    if (targetKey === GLOBAL_NOTE_KEY) {
      setNoteOverrides(current => {
        const updated = { ...current }
        if (!nextValue) delete updated[GLOBAL_NOTE_KEY]
        else updated[GLOBAL_NOTE_KEY] = nextValue
        return updated
      })
    } else {
      const definition = structureModel.definitionByKey[targetKey] || null
      const defaultNote = getDefaultDefinitionNote(definition)
      setNoteOverrides(current => {
        const updated = { ...current }
        if (!nextValue && !defaultNote) delete updated[targetKey]
        else if (nextValue === defaultNote) delete updated[targetKey]
        else updated[targetKey] = nextValue
        return updated
      })
    }
    if (closeEditor) setIsInsightEditing(false)
  }

  const beginEditingInsightNote = () => {
    // Allow editing in trace mode (inside a def) or editing mode (always)
    if (isRunning && !activeInsightKey) return
    setNoteDraft(activeInsightText)
    setIsInsightEditing(true)
  }

  const resetInsightNote = () => {
    if (effectiveNoteKey === GLOBAL_NOTE_KEY) {
      setNoteOverrides(current => { const updated = { ...current }; delete updated[GLOBAL_NOTE_KEY]; return updated })
      setNoteDraft('')
      setIsInsightEditing(false)
      return
    }
    if (!activeInsightKey) return
    setNoteOverrides(current => { const updated = { ...current }; delete updated[activeInsightKey]; return updated })
    setNoteDraft(getDefaultDefinitionNote(activeInsightDefinition))
    setIsInsightEditing(false)
  }

  const handleInsertDocstring = () => {
    const noteText = isInsightEditing ? noteDraft : activeInsightText
    const cleanNote = sanitizeNoteText(noteText)
    if (!cleanNote) return

    const lines = codeText.split('\n')

    if (!activeInsightDefinition) {
      // Global docstring at top of file
      let insertIdx = 0
      while (insertIdx < lines.length && /^\s*(#!|#\s*-\*-|#\s*coding)/.test(lines[insertIdx])) insertIdx++
      while (insertIdx < lines.length && lines[insertIdx].trim() === '') insertIdx++
      const safeLines = cleanNote.split('\n').map(l => l.replace(/"""/g, '\\"\\"\\"'))
      const docLines = ['"""', ...safeLines, '"""']
      const trimmed = lines[insertIdx]?.trim() || ''
      if (trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
        const quote = trimmed.startsWith('"""') ? '"""' : "'''"
        let endIdx = insertIdx
        const rest = trimmed.slice(3)
        if (!rest.includes(quote)) {
          endIdx++
          while (endIdx < lines.length && !lines[endIdx].includes(quote)) endIdx++
        }
        lines.splice(insertIdx, endIdx - insertIdx + 1, ...docLines)
      } else {
        lines.splice(insertIdx, 0, ...docLines, '')
      }
    } else {
      const lineIndex = activeInsightDefinition.line - 1
      const originalLine = lines[lineIndex] || ''
      const leadingWs = originalLine.match(/^\s*/)?.[0] || ''
      const docIndent = `${leadingWs}    `
      const safeLines = cleanNote.split('\n').map(l => l.replace(/"""/g, '\\"\\"\\"'))
      const docLines = [`${docIndent}"""`, ...safeLines.map(l => `${docIndent}${l}`), `${docIndent}"""`]
      const insertIndex = replaceExistingDocstring(lines, lineIndex + 1)
      lines.splice(insertIndex, 0, ...docLines)
    }

    const newCode = lines.join('\n')
    replaceProgrammaticEditorCode(newCode, openFilePath !== null)
  }

  const downloadNotesExport = (mode: 'comments' | 'docstrings') => {
    if (!canExportNotes) return
    if (isInsightEditing && activeInsightKey) saveInsightNote(activeInsightKey, noteDraft, true)
    const currentOverrides = (() => {
      if (!isInsightEditing || !activeInsightKey) return noteOverrides
      const definition = structureModel.definitionByKey[activeInsightKey] || null
      const defaultNote = getDefaultDefinitionNote(definition)
      const nextValue = sanitizeNoteText(noteDraft)
      const updated = { ...noteOverrides }
      if (!nextValue && !defaultNote) delete updated[activeInsightKey]
      else if (nextValue === defaultNote) delete updated[activeInsightKey]
      else updated[activeInsightKey] = nextValue
      return updated
    })()
    const stem = getBaseFileStem(codeFileName, DEFAULT_CODE_FILENAME)
    if (mode === 'comments') {
      triggerDownload(`${stem}_notes.txt`, buildCommentExport(structureModel, currentOverrides), 'text/plain;charset=utf-8')
    } else {
      triggerDownload(`${stem}_annotated.py`, buildDocstringExport(codeText, structureModel, currentOverrides), 'text/x-python;charset=utf-8')
    }
    setShowExportDialog(false)
  }

  // ── Output helpers ────────────────────────────────────────────────────────

  const appendOutput = (text: string) => {
    if (inputModeRef.current === 'inline-console') {
      consoleTermRef.current?.write(text + '\n')
    } else {
      setOutputLog(prev => prev + text + '\n')
    }
  }

  const setConsoleAutoFolded = (folded: boolean) => {
    if (consoleAutoFoldedRef.current === folded) return
    consoleAutoFoldedRef.current = folded
    setConsoleAutoFoldedState(folded)
  }

  /**
   * Output the program wrote itself — print, stderr, an error, an echoed input —
   * as opposed to the app's own lines ([INFO] notes, [RUN FINISHED]).
   *
   * The first of a run opens the console, however it came to be folded: an
   * error behind a folded header is an error the student never sees. Only the
   * first, so a student who folds it again mid-run is not overruled on every print.
   */
  const appendProgramOutput = (text: string) => {
    if (!runHasConsoleOutputRef.current) {
      runHasConsoleOutputRef.current = true
      setConsoleAutoFolded(false)
      setConsoleCollapsed(false)
    }
    appendOutput(text)
  }

  /**
   * A Display surface has just appeared for this run. If the program has not
   * written to the console yet, fold it to its header so the drawing gets the
   * room; appendProgramOutput opens it again the moment there is something to
   * read. The tab group ignores folds, so there this does nothing.
   */
  const foldConsoleForDisplay = () => {
    if (runHasConsoleOutputRef.current) return
    setConsoleAutoFolded(true)
  }

  /** Something was drawn: if input() took the tab group away from Display, give it back. */
  const displayUpdated = () => {
    if (!displayTabAfterInputRef.current) return
    displayTabAfterInputRef.current = false
    setGroupTab('display')
  }

  const clearConsole = () => {
    setOutputLog('')
    consoleTermRef.current?.clear()
  }

  /**
   * Put the console on the clipboard.
   *
   * The terminal owns its own selection and scrollback, so neither the
   * browser's Copy nor a text selection in the page can reach it — without a
   * button there is no way to get an error message out of the page at all.
   * A selection wins when there is one; otherwise the whole console is copied.
   */
  const copyConsoleOutput = async () => {
    const terminal = consoleTermRef.current
    const text = terminal
      ? (terminal.getSelection() || terminal.getAllText())
      : (window.getSelection()?.toString() || outputLog)
    if (!(await copyTextToClipboard(text.trim()))) return
    setConsoleCopied(true)
    window.setTimeout(() => setConsoleCopied(false), 1500)
  }

  const getWatchValue = (expr: string): string => {
    if (!isRunning) return '—'
    const node = watchValues[expr]
    if (!node) return '—'
    if (node.kind === 'primitive') {
      if (node.type === 'error') return node.summary ?? String(node.value)
      return typeof node.value === 'string' ? `"${node.value}"` : String(node.summary ?? node.value)
    }
    return node.summary ?? node.type ?? '?'
  }

  // ── Panel & theme controls ────────────────────────────────────────────────

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')
  const increaseDiagramFontSize = () => setDiagramFontSize(f => clampDiagramFontSize(f + 1))
  const decreaseDiagramFontSize = () => setDiagramFontSize(f => clampDiagramFontSize(f - 1))
  const togglePanelVisibility = (panelKey: string) => {
    setIsEditorFullScreen(false)
    setVisiblePanels(current => {
      const visibleCount = Object.values(current).filter(Boolean).length
      if (current[panelKey as keyof PanelVisibility] && visibleCount === 1) return current
      return { ...current, [panelKey]: !current[panelKey as keyof PanelVisibility] }
    })
  }

  const toggleFixedInputs = () => {
    const next = !appSettings.useFixedInputs
    setAppSettings(s => ({ ...s, useFixedInputs: next }))
    if (next) {
      // Reveal the console panel (which now hosts the Inputs tab) and focus that tab.
      setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
      setConsoleTab('inputs')
    } else {
      setConsoleTab('console')
    }
  }

  const toggleEditorCollapsed = () => {
    if (isEditorCollapsed) { setEditorCollapsed(false); return }
    setEditorCollapsed(true)
    // Folding both with nothing below to fill the column would fold neither.
    if (isOutputHeaderOnly) setConsoleCollapsed(false)
  }

  const toggleConsoleCollapsed = () => {
    if (isConsoleCollapsed) { setConsoleCollapsed(false); setConsoleAutoFolded(false); return }
    setConsoleCollapsed(true)
    if (isEditorCollapsed && !showDisplayPane) setEditorCollapsed(false)
  }

  /**
   * The student has picked a layout of their own, so the temporary ones give
   * way: the full-screen editor, and a run view held after its program ended
   * (whose snapshot is dropped, not restored — the new layout replaces it).
   */
  const leaveTransientLayouts = () => {
    setIsEditorFullScreen(false)
    if (runViewHeldRef.current) {
      runLayoutSnapshotRef.current = null
      runViewHeldRef.current = false
      setRunViewHeld(false)
    }
  }

  /** Opening a file or turning to an activity shows the code, folded or tabbed away or not. */
  const revealEditor = () => {
    setEditorCollapsed(false)
    setGroupTab('editor')
  }

  const toggleEditorFullScreen = () => {
    if (isEditorFullScreen) { setIsEditorFullScreen(false); return }
    // From a held run view, go via the layout the run took over, so the next
    // F11 lands there rather than back on the run view.
    if (runViewHeldRef.current) restoreRunPresentationMode({ release: true })
    setVisiblePanels(p => (p.code ? p : { ...p, code: true }))
    setIsEditorFullScreen(true)
    requestAnimationFrame(() => editorRef.current?.focus())
  }

  const handleRestoreDefaults = () => {
    leaveTransientLayouts()
    setTabGroup({ ...NO_TAB_GROUP })
    setViewMode('minimal')
    setVisiblePanels({ ...MINIMAL_VISIBLE_PANELS })
    setLeftSidebarCollapsed(true)
    setLeftWidth(55)
    setFsSidebarWidth(224)
    setLeftSidebarSplit(55)
    setInspectorSplit(50)
    setCenterVerticalSplit(70)
    setRightSidebarWidth(360)
    setRightSidebarCollapsed(false)
    setBookSectionHeight(null)
    setTeacherSectionHeight(260)
    setDisplaySplit(DEFAULT_DISPLAY_SPLIT)
    setPresentationDisplaySplit(DEFAULT_PRESENTATION_DISPLAY_SPLIT)
    setEditorCollapsed(false)
    setConsoleCollapsed(false)
    setConsoleAutoFolded(false)
    setIsPanelMenuOpen(false)
  }

  // A view is a fresh start, so it also breaks up any tab group.
  const handleSelectViewMode = (mode: ViewMode) => {
    leaveTransientLayouts()
    setTabGroup({ ...NO_TAB_GROUP })
    setViewMode(mode)
    setVisiblePanels(defaultPanelsForView(mode))
    setLeftSidebarCollapsed(mode === 'minimal')
    if (mode === 'minimal') setCenterVerticalSplit(70)
    setEditorCollapsed(false)
    setConsoleCollapsed(false)
    setConsoleAutoFolded(false)
    setIsPanelMenuOpen(false)
  }

  const handleSaveLayout = async () => {
    const name = await dialogs.prompt({ title: 'Save layout', message: 'Name for this layout:', placeholder: 'Layout name' })
    if (!name?.trim()) return
    const layout: NamedLayout = {
      name: name.trim(), visiblePanels: { ...visiblePanels }, leftWidth, fsSidebarWidth, leftSidebarSplit, inspectorSplit, bookPanelWidth: rightSidebarWidth,
      viewMode, leftSidebarCollapsed, rightSidebarCollapsed, centerVerticalSplit, bookSectionHeight, teacherSectionHeight, displaySplit, presentationDisplaySplit,
      editorCollapsed, consoleCollapsed, tabGroup: { ...tabGroup },
    }
    setSavedLayouts(prev => [...prev.filter(l => l.name !== layout.name), layout])
  }

  const handleRestoreLayout = (layout: NamedLayout) => {
    leaveTransientLayouts()
    setTabGroup(sanitiseTabGroup(layout.tabGroup))
    setVisiblePanels(layout.visiblePanels)
    setLeftWidth(layout.leftWidth)
    setFsSidebarWidth(layout.fsSidebarWidth)
    setLeftSidebarSplit(layout.leftSidebarSplit)
    setInspectorSplit(layout.inspectorSplit)
    setRightSidebarWidth(layout.bookPanelWidth)
    if (layout.viewMode) setViewMode(layout.viewMode)
    if (typeof layout.leftSidebarCollapsed === 'boolean') setLeftSidebarCollapsed(layout.leftSidebarCollapsed)
    if (typeof layout.centerVerticalSplit === 'number') setCenterVerticalSplit(layout.centerVerticalSplit)
    if (typeof layout.rightSidebarCollapsed === 'boolean') setRightSidebarCollapsed(layout.rightSidebarCollapsed)
    setBookSectionHeight(typeof layout.bookSectionHeight === 'number' ? layout.bookSectionHeight : null)
    if (typeof layout.teacherSectionHeight === 'number') setTeacherSectionHeight(layout.teacherSectionHeight)
    if (typeof layout.displaySplit === 'number') setDisplaySplit(layout.displaySplit)
    if (typeof layout.presentationDisplaySplit === 'number') setPresentationDisplaySplit(layout.presentationDisplaySplit)
    setEditorCollapsed(layout.editorCollapsed === true)
    setConsoleCollapsed(layout.consoleCollapsed === true)
    setIsPanelMenuOpen(false)
  }

  const handleDeleteLayout = (name: string) => {
    setSavedLayouts(prev => prev.filter(l => l.name !== name))
  }

  const jumpToSourceLine = (lineNumber: number) => {
    if (!editorRef.current || !lineNumber) return
    editorRef.current.focus()
    editorRef.current.setPosition({ lineNumber, column: 1 })
    editorRef.current.revealLineInCenter(lineNumber)
  }

  // ── Canvas helpers ────────────────────────────────────────────────────────

  const ensureMainThreadCanvas = () => {
    const canvas = mainThreadCanvasRef.current
    if (!canvas) throw new Error('The pygame canvas host is not available.')
    canvas.id = 'canvas'; canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'pygame canvas')
    if (!canvas.width) canvas.width = 960
    if (!canvas.height) canvas.height = 540
    return canvas
  }

  const clearMainThreadCanvas = () => {
    const canvas = mainThreadCanvasRef.current
    mainThreadCanvasSnapshotRef.current = null
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.save(); ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, canvas.width || 960, canvas.height || 540); ctx.restore()
  }

  /** Wipe the shared canvas at the start of a pygame / turtle-canvas run and reveal its Display surface. */
  const beginMainThreadCanvasRun = () => {
    setHasMainThreadCanvasOutput(true)
    setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
    setDisplaySurface('canvas')
    setGroupTab('display')
    foldConsoleForDisplay()
    clearMainThreadCanvas()
  }

  /**
   * Start a tkinter run: a fresh renderer (the last run's windows go), and the
   * Display pane showing its surface. The renderer is created once the host
   * exists — the output panel may only just have been switched on.
   */
  const beginTkinterRun = async (onEvent?: () => void, stepping = false): Promise<TkRenderer> => {
    setHasTkinterOutput(true)
    setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
    setDisplaySurface('tkinter')
    setGroupTab('display')
    foldConsoleForDisplay()
    // Debug and Trace keep the editor on screen. A window in the strip the
    // output usually gets there is shrunk past use, so it gets at least half
    // the column while the student steps through it. (A Run already gives the
    // output the whole screen.)
    if (stepping && viewMode === 'minimal') setCenterVerticalSplit(v => Math.min(v, 50))
    tkRendererRef.current?.dispose()
    tkRendererRef.current = null
    for (let i = 0; i < 10 && !tkinterHostRef.current; i++) {
      await new Promise<void>(r => requestAnimationFrame(() => r()))
    }
    const host = tkinterHostRef.current
    if (!host) throw new Error('The tkinter display is not available.')
    const renderer = new TkRenderer(host, {
      shouldYieldFocus: () => inputOwnsFocus(),
      onHistoryFrame: notePythonTurtleFrame,
      onEvent,
    })
    renderer.setZoom(displayZoomRef.current === 'fit' ? 'fit' : displayZoomRef.current / 100)
    tkRendererRef.current = renderer
    return renderer
  }

  /**
   * Whether the student is being asked for input right now. A canvas grabs
   * focus a frame after its run starts, and a program that asks a question
   * straight away can get there first: the console focuses itself, the canvas
   * then takes focus back, and the answer the student types goes nowhere
   * (seen in WebKit, where a turtle program sat waiting forever).
   */
  const inputOwnsFocus = () => mainThreadInputResolveRef.current !== null
    || popupDialogRef.current?.open === true

  const focusMainThreadCanvas = () => {
    const canvas = mainThreadCanvasRef.current
    if (!canvas) return
    requestAnimationFrame(() => {
      if (inputOwnsFocus()) return
      try { canvas.focus({ preventScroll: true }) } catch { canvas.focus() }
    })
  }

  const stopMainThreadCanvasWatcher = ({ restoreSnapshot = false } = {}) => {
    if (mainThreadCanvasWatcherRef.current) { cancelAnimationFrame(mainThreadCanvasWatcherRef.current); mainThreadCanvasWatcherRef.current = 0 }
    if (!restoreSnapshot) return
    const canvas = mainThreadCanvasRef.current
    const snapshot = mainThreadCanvasSnapshotRef.current
    if (!canvas || !snapshot) return
    if (canvas.width > 0 && canvas.height > 0) return
    canvas.width = snapshot.width; canvas.height = snapshot.height
    canvas.getContext('2d')?.drawImage(snapshot, 0, 0)
  }

  const startMainThreadCanvasWatcher = () => {
    stopMainThreadCanvasWatcher()
    const step = () => {
      const canvas = mainThreadCanvasRef.current
      if (canvas && canvas.width > 0 && canvas.height > 0) {
        let snapshot = mainThreadCanvasSnapshotRef.current
        if (!snapshot || snapshot.width !== canvas.width || snapshot.height !== canvas.height) {
          snapshot = document.createElement('canvas')
          snapshot.width = canvas.width; snapshot.height = canvas.height
          mainThreadCanvasSnapshotRef.current = snapshot
        }
        snapshot.getContext('2d')?.drawImage(canvas, 0, 0)
      }
      mainThreadCanvasWatcherRef.current = requestAnimationFrame(step)
    }
    mainThreadCanvasWatcherRef.current = requestAnimationFrame(step)
  }

  /**
   * Hand the screen over to a run.
   *
   * Visual output lives in the Display pane inside the Console panel, so every
   * kind of run wants the same thing: the output panel and nothing else. `kind`
   * only decides which run flag to raise (the banner and the Panels menu read
   * those), and which split the console/display divider uses.
   */
  const enterRunPresentationMode = (kind: 'pygame' | 'turtle-canvas' | 'turtle-svg' | 'tkinter' | 'console') => {
    // A run view held from the last run keeps its snapshot, so Previous still
    // means the layout from before the first of them.
    if (!runLayoutSnapshotRef.current) {
      runLayoutSnapshotRef.current = { visiblePanels: { ...visiblePanelsRef.current }, leftWidth: leftWidthRef.current }
    }
    runViewHeldRef.current = false
    setRunViewHeld(false)
    setShowExportDialog(false)
    setVisiblePanels({ code: false, visualizer: false, diagram: false, notes: false, output: true, filesystem: false, teacherTools: false })
    if (kind === 'pygame') setIsPygameRunActive(true)
    else if (kind === 'turtle-canvas') setIsTurtleCanvasRunActive(true)
    else if (kind === 'turtle-svg') setIsSvgTurtleRunActive(true)
    else if (kind === 'tkinter') setIsTkinterRunActive(true)
    else setIsConsolePresentationMode(true)
  }

  /**
   * Give the screen back at the end of a run.
   *
   * The layout goes straight back to whatever the student had before they
   * pressed Run — there is no "Return to editor" step to notice or miss, which
   * is what made the old bar unreliable for pygame and turtle programs, whose
   * run can end in half a dozen different places.
   *
   * The Console Output panel is forced back on either way: it hosts the Display
   * pane, so a pygame window, a turtle drawing or a stdctx canvas would vanish
   * with the program that drew it if the pre-run layout happened to have the
   * panel hidden. Safe to call at any ending, snapshot or not.
   *
   * With "Stay on run view" ticked, a run's ending keeps the run view instead
   * and raises the bar that offers the way back — the one place that still asks
   * for a click, and only because the student asked for it. `release` is that
   * way back (and navigation's): it always restores.
   */
  const restoreRunPresentationMode = ({ release = false }: { release?: boolean } = {}) => {
    setIsPygameRunActive(false)
    setIsTurtleCanvasRunActive(false)
    setIsSvgTurtleRunActive(false)
    setIsTkinterRunActive(false)
    setIsConsolePresentationMode(false)
    const snapshot = runLayoutSnapshotRef.current
    if (snapshot && !release && stayOnRunViewRef.current) {
      runViewHeldRef.current = true
      setRunViewHeld(true)
      setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
      return
    }
    runLayoutSnapshotRef.current = null
    runViewHeldRef.current = false
    setRunViewHeld(false)
    if (!snapshot) {
      setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
      return
    }
    setVisiblePanels({ ...snapshot.visiblePanels, output: true })
    setLeftWidth(snapshot.leftWidth)
  }

  // ── Filesystem switching ─────────────────────────────────────────────────

  const clearEditorForSwitch = () => {
    if (!replaceProgrammaticEditorCode('', false, {
      filesystemId: activeFilesystemId,
      workingDirectory: currentWorkingDir,
      sourcePath: DEFAULT_CODE_FILENAME,
    })) return false
    setCodeFileName(DEFAULT_CODE_FILENAME)
    setCodeStatus('No file open. Select a file from the file system panel.')
    setOpenFilePath(null)
    savedCodeRef.current = ''
    setCurrentLine(-1); setCurrentFunc(''); setCurrentClass(''); setSimState(null)
    setInputRequest(null); setInputValue(''); setOutputLog(''); setActiveRuntime('')
    traceSessionRef.current = null; setTraceSession(null); setConsoleTab('console')
    // mainThreadMountedPathsRef is deliberately left alone. It records what is
    // sitting in the cached main-thread Pyodide's filesystem, which switching
    // the editor to another filesystem does not change. Clearing it here meant
    // the next run unlinked nothing, and the post-run walk of the working
    // directory then swept the last activity's files into the new activity's
    // filesystem — a student opening exercise 04 found exercise 03's file in it.
    setHtmlPreview(null)
    return true
  }

  /** Save / Don't save / Cancel for the editor's unsaved changes. False means Cancel. */
  const settleUnsavedBeforeSwitch = async (title: string): Promise<boolean> => {
    if (!isUnsaved || !openFilePath) return true
    const choice = await dialogs.choose({
      title,
      message: `Save changes to "${codeFileName}" before switching filesystems?`,
      buttons: [
        { label: 'Save', value: 'save', tone: 'primary' },
        { label: "Don't save", value: 'discard', tone: 'neutral' },
        { label: 'Cancel', value: 'cancel', tone: 'neutral' },
      ],
    })
    if (choice === 'cancel' || choice === null) return false
    if (choice === 'save') await saveCurrentToVFS()
    else clearDraft(activeFilesystemId)
    return true
  }

  const handleFilesystemChange = async (id: string) => {
    if (id === activeFilesystemId) return
    if (!canSwitchCodeSource()) return
    if (!(await settleUnsavedBeforeSwitch('Switch filesystem'))) return
    if (!clearEditorForSwitch()) return
    setActiveFilesystemId(id)
    setCurrentWorkingDir('/')
  }

  const handleFilesystemForcedChange = (id: string) => {
    if (!clearEditorForSwitch()) return false
    setActiveFilesystemId(id)
    setCurrentWorkingDir('/')
    return true
  }

  const handleFilesystemCreated = async (id: string) => {
    if (!clearEditorForSwitch()) return
    setActiveFilesystemId(id)
    setCurrentWorkingDir('/')
    await autoOpenMainPy(id)
  }

  // Double-clicking a section's resize handle: minimise every other section and
  // grow this one to fill the remaining sidebar height.
  const fitSectionExclusive = (section: 'fs' | 'globals' | 'locals' | 'watches') => {
    setFsCollapsed(section !== 'fs')
    setInspectorCollapsed({ globals: section !== 'globals', locals: section !== 'locals', watches: section !== 'watches' })
    const targetRef = section === 'fs' ? fsSecRef : section === 'globals' ? globalsSecRef : section === 'locals' ? localsSecRef : watchesSecRef
    const setHeight = section === 'fs' ? setFsSectionHeight : section === 'globals' ? setGlobalsHeight : section === 'locals' ? setLocalsHeight : setWatchesHeight
    requestAnimationFrame(() => {
      const stack = sidebarStackRef.current
      const target = targetRef.current
      if (!stack || !target) return
      let used = 0
      for (const child of Array.from(stack.children)) {
        if (child === target) continue
        used += (child as HTMLElement).offsetHeight
      }
      setHeight(Math.max(80, stack.clientHeight - used - 4))
    })
  }

  // ── stdctx canvas ─────────────────────────────────────────────────────────

  /** Replay one JSON batch of stdctx draw commands on the Canvas tab. */
  const drawStdctxCommands = (commandsJson: unknown) => {
    let commands: StdctxCommand[]
    try {
      const parsed = JSON.parse(String(commandsJson ?? '[]'))
      if (!Array.isArray(parsed)) return
      commands = parsed as StdctxCommand[]
    } catch {
      return
    }
    if (commands.length === 0) return
    setHasCanvasOutput(true)
    displayUpdated()
    canvasPaneRef.current?.draw(commands)
  }

  /**
   * A finished matplotlib figure. Agg has already rendered it to a PNG in
   * whichever runtime ran the program, so there is nothing to draw here — only
   * somewhere to put it. Showing the Plot surface is unconditional: a chart the
   * student asked for must not land in a hidden panel.
   */
  const showPlotFigure = (figure: PlotFigure) => {
    setPlotFigures(previous => [...previous, figure])
    setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
    setDisplaySurface('plot')
    setGroupTab('display')
    displayTabAfterInputRef.current = false
    foldConsoleForDisplay()
  }

  const addPlotImage = (dataUri: unknown) => {
    const uri = String(dataUri ?? '')
    if (!uri.startsWith('data:image/')) return
    showPlotFigure({ kind: 'image', uri })
  }

  const addPlotHtml = (markup: unknown) => {
    const html = String(markup ?? '')
    if (!html.trim()) return
    showPlotFigure({ kind: 'html', html })
  }

  /** Wipe the canvas at the start of a stdctx run and reveal its Display surface. */
  const beginStdctxRun = () => {
    setHasCanvasOutput(true)
    stdctxPressedKeysRef.current.clear()
    // The Display pane only exists while the Console Output panel is on screen.
    setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
    setDisplaySurface('stdctx')
    setGroupTab('display')
    foldConsoleForDisplay()
    canvasPaneRef.current?.clear()
    // The canvas must own focus for stdctx.check_key() to see arrow keys.
    // Not if the program has already asked for input (see inputOwnsFocus).
    window.setTimeout(() => { if (!inputOwnsFocus()) canvasPaneRef.current?.focus() }, 0)
  }

  /**
   * Turn what a program passed to `sys.stdaud.load()` into something the
   * browser can fetch: a blob URL for a virtual-filesystem file, or the string
   * itself when it is already a real URL.
   */
  const resolveStdaudSource = (source: string): Promise<string> =>
    vfsMediaCacheRef.current.resolve(source, {
      fsId: activeFilesystemId,
      cwd: currentWorkingDir,
      defaultMimeType: 'audio/mpeg',
      onMissing: src => appendProgramOutput(`
[stdaud] file not found: ${src}`),
    })

  /** The same resolution for `stdctx.drawImage()`, kept synchronous for real URLs. */
  const resolveStdctxImageUri = useCallback((uri: string): string | Promise<string> => {
    if (isDirectMediaUrl(uri)) return uri
    return vfsMediaCacheRef.current.resolve(uri, {
      fsId: activeFilesystemId,
      cwd: currentWorkingDir,
      onMissing: src => appendProgramOutput(`
[stdctx] image not found: ${src}`),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilesystemId, currentWorkingDir])

  // load() has to resolve a file before play() runs, and the two arrive as
  // separate messages, so audio commands are applied strictly in order.
  const stdaudQueueRef = useRef<Promise<void>>(Promise.resolve())

  const handleStdaudCommand = (commandJson: unknown) => {
    let command: StdaudCommand
    try {
      command = JSON.parse(String(commandJson ?? '{}')) as StdaudCommand
    } catch {
      return
    }
    stdaudQueueRef.current = stdaudQueueRef.current
      .then(async () => {
        const audio = stdaudRef.current
        if (!audio) return
        const resolved = command.action === 'load'
          ? await resolveStdaudSource(String(command.source ?? ''))
          : ''
        processAudioCommand(audio, command, () => resolved)
      })
      .catch(() => { /* a bad clip must not wedge the queue */ })
  }

  const resetStdaud = () => {
    const audio = stdaudRef.current
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load() }
    vfsMediaCacheRef.current.releaseAll()
  }

  const setStdctxKeyState = (key: string, isDown: boolean) => {
    const code = keyToVirtualKeyCode(key)
    if (code === undefined || code <= 0 || code >= STDCTX_KEY_BUFFER_SIZE) return
    if (isDown) stdctxPressedKeysRef.current.add(code)
    else stdctxPressedKeysRef.current.delete(code)
    traceChannelRef.current?.setKey(code, isDown)
  }

  // ── Runtime execution ─────────────────────────────────────────────────────

  const addToTurtleHistory = (svg: string) => {
    if (!svg) return
    const current = turtleSvgHistoryRef.current
    if (current.length > 0 && current[current.length - 1] === svg) return
    const newHistory = [...current, svg]
    turtleSvgHistoryRef.current = newHistory
    setTurtleSvgHistory(newHistory)
    if (!turtleScrubLockedRef.current) setTurtleScrubStep(newHistory.length - 1)
  }

  /**
   * Show a turtle drawing that has just arrived from a runtime.
   *
   * Run mode has already switched to the presentation layout, but debug and
   * trace runs deliberately keep the normal layout — so if the Console Output
   * panel (which hosts the Display pane) happens to be hidden the drawing has
   * nowhere to appear and the run looks as though it did nothing. Reveal it
   * here, at the one point every runtime funnels turtle output through.
   */
  const showTurtleSvg = (svg: string) => {
    if (!svg) return
    setVisiblePanels(p => (p.output ? p : { ...p, output: true }))
    setDisplaySurface('turtle')
    // The first frame of a run brings the Display tab forward; later frames
    // leave the tab alone, or a student stepping in the Code tab would be
    // dragged away from it on every line that moves the turtle.
    // After an input() the next frame does too (displayUpdated), as the answer
    // is what the student was waiting to see drawn.
    if (turtleSvgHistoryRef.current.length === 0) {
      setGroupTab('display')
      foldConsoleForDisplay()
    } else if (turtleSvgHistoryRef.current[turtleSvgHistoryRef.current.length - 1] !== svg) {
      // Trace steps repeat the current frame; only a changed one counts as drawing.
      displayUpdated()
    }
    addToTurtleHistory(svg)
  }

  /** How many steps the slider has right now, ahead of the render that will show them. */
  const scrubCountNow = () => pyTurtleFramesRef.current || turtleSvgHistoryRef.current.length

  /**
   * The Python turtle finished another command (TkRenderer's onHistoryFrame).
   * A fast program finishes hundreds a second, so the slider catches up once
   * per animation frame rather than re-rendering the app for each one.
   */
  const notePythonTurtleFrame = (canvasId: number, count: number) => {
    if (pyTurtleDismissedRef.current) return
    // One turtle window per run is replayed: the first one that drew.
    if (pyTurtleCanvasRef.current !== null && pyTurtleCanvasRef.current !== canvasId) return
    pyTurtleCanvasRef.current = canvasId
    pyTurtleFramesRef.current = count
    if (pyTurtleFrameRafRef.current) return
    pyTurtleFrameRafRef.current = requestAnimationFrame(() => {
      pyTurtleFrameRafRef.current = 0
      const frames = pyTurtleFramesRef.current
      if (!frames) return
      setPyTurtleFrames(frames)
      if (!turtleScrubLockedRef.current) setTurtleScrubStep(frames - 1)
    })
  }

  /** A worker turtle run is over: nothing is left to answer its window. */
  const endWorkerTkinter = () => {
    const bridge = tkBridgeRef.current
    if (!bridge) return
    tkBridgeRef.current = null
    bridge.end()
    tkRendererRef.current?.end()
  }

  const resetPythonTurtleFrames = () => {
    if (pyTurtleFrameRafRef.current) cancelAnimationFrame(pyTurtleFrameRafRef.current)
    pyTurtleFrameRafRef.current = 0
    pyTurtleCanvasRef.current = null
    pyTurtleFramesRef.current = 0
    setPyTurtleFrames(0)
  }

  // Clearing the history is enough to retire the turtle surface — the Display
  // pane falls back to whatever else the program is drawing with.
  const resetTurtleHistory = () => {
    turtleSvgHistoryRef.current = []
    turtleScrubLockedRef.current = false
    setTurtleSvgHistory([])
    setTurtleScrubStep(0)
    setTurtleScrubPlaying(false)
    setTurtleSvg('')
    resetPythonTurtleFrames()
    pyTurtleDismissedRef.current = false
  }

  /** The slider's close button: the SVG turtle's frames go, or the Python turtle stops keeping steps. */
  const closeTurtleScrubber = () => {
    setTurtleScrubPlaying(false)
    if (pyTurtleFramesRef.current > 0) {
      pyTurtleDismissedRef.current = true
      tkRendererRef.current?.stopHistory()
      turtleScrubLockedRef.current = false
      setTurtleScrubStep(0)
      resetPythonTurtleFrames()
      return
    }
    resetTurtleHistory()
  }

  const resetExecutionState = () => {
    // A run that draws with neither library retires its Display surface;
    // beginStdctxRun / beginMainThreadCanvasRun (called straight after, for the
    // runs that do) put them back.
    setHasCanvasOutput(false)
    setHasMainThreadCanvasOutput(false)
    // The last run's tkinter windows go too; beginTkinterRun makes a fresh
    // renderer for a run that needs one. Without this, a finished GUI stayed
    // on screen through every later run, whatever program was loaded.
    setHasTkinterOutput(false)
    tkRendererRef.current?.dispose()
    tkRendererRef.current = null
    // Each run decides afresh whether its console gives way to its drawing.
    runHasConsoleOutputRef.current = false
    displayTabAfterInputRef.current = false
    setConsoleAutoFolded(false)
    // Last run's charts are not this run's. Unlike the canvases (latched so a
    // drawing outlives its program), figures are a list that would otherwise
    // grow without bound across runs.
    setPlotFigures([])
    setCurrentLine(-1); setCurrentFunc(''); setCurrentClass(''); setSimState(null)
    setWatchValues({})
    setInputRequest(null); setInputValue('')
    clearConsole()
  }

  const storeTraceSession = (session: TraceSession | null) => {
    traceSessionRef.current = session
    setTraceSession(session)
  }

  const finishTraceSession = (status: TraceSession['status'], error?: string) => {
    const current = traceSessionRef.current
    if (!current) return
    storeTraceSession(finishTraceSessionSafely(current, status, error))
  }

  const setTraceSessionActivity = (status: 'recording' | 'paused') => {
    const current = traceSessionRef.current
    if (!current || (current.status !== 'recording' && current.status !== 'paused')) return
    storeTraceSession({ ...current, status })
  }

  const handleBookOpen = async (url: string): Promise<boolean> => {
    if (!canSwitchCodeSource()) return false
    try {
      const manifest = await fetchBookManifest(url)
      if (!canSwitchCodeSource()) return false
      const newState: BookNavState = {
        rootUrl: url,
        currentBookUrl: url,
        breadcrumb: [],
        activeChallengeId: null,
      }
      setBookNavState(newState)
      persistBookNavState(newState)
      // A different book is now open at its contents: the previous book's
      // activity must not stay loaded behind it (a Parsons pane showing the
      // last book's puzzle is the visible symptom).
      setActiveBookChallenge(null)
      activeBookChallengeRef.current = null
      setTestResult(null)
      clearParsonsChallenge()
      return true
    } catch (e) {
      setCodeStatus(`Failed to open book: ${e instanceof Error ? e.message : String(e)}`)
      return false
    }
  }

  // Single entry point for "open a resource from the web" — used by the open-from-web
  // wizards and the ?book= querystring. A book.json URL opens directly as a book; any
  // other URL is fetched as a ZIP and opened as a book (if it contains book.json) or a
  // plain filesystem otherwise.
  const openResourceUrl = async (rawUrl: string, opts: { simple?: boolean } = {}): Promise<string | null> => {
    if (!canSwitchCodeSource()) return null
    const url = rawUrl.trim()
    if (!url) return null
    hideTeacherToolsPanel()
    try {
      // A simple learning book has no manifest to fetch: the folder, repo or ZIP
      // *is* the book, read straight from its own address so a student's ticks
      // stay keyed to it.
      if (opts.simple) {
        const rootUrl = simpleBookRootUrl(url)
        // Opening is the teacher's cue that the folder may have changed.
        invalidateSimpleBook(rootUrl)
        const opened = await handleBookOpen(rootUrl)
        if (opened) revealFilesystemPanel()
        return opened ? rootUrl : null
      }
      // What is there decides how it opens: book.json → a book, 01.py → a
      // simple book, anything else → files kept connected to the address.
      const found = await detectResourceKind(url)
      if (found.kind === 'book') {
        const opened = await handleBookOpen(found.url)
        revealFilesystemPanel()
        return opened ? found.url : null
      }
      if (found.kind === 'simple') return openResourceUrl(found.source, { simple: true })
      if (found.kind === 'zip-book') {
        // Re-fetched fresh each time: a student's work lives in the activities'
        // own filesystems, not in this copy of the book.
        const existing = (await listFilesystems()).find(f => f.name === url)
        if (existing) await deleteFilesystem(existing.id)
        const fsId = await createFilesystemFromFiles(url, found.files)
        const bookUrl = `vfs://fs:${fsId}/book.json`
        const opened = await handleBookOpen(bookUrl)
        revealFilesystemPanel()
        return opened ? bookUrl : null
      }
      const problem = await openSharedFilesystemUrl(url, undefined, found.files)
      if (problem) setCodeStatus(problem)
      return null
    } catch (e) {
      setCodeStatus(`Failed to open from URL: ${e instanceof Error ? e.message : String(e)}`)
      return null
    }
  }

  const handleLearningTutorialOpen = (tutorial: LearningTutorial) => {
    setIsLearningMenuOpen(false)
    if (tutorial.mode) setRunModeChoice(tutorial.mode)
    try {
      void openResourceUrl(tutorial.book ?? githubRepositoryBookUrl(tutorial.github))
    } catch (e) {
      setCodeStatus(`Failed to open tutorial: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  // Turning the page of a book must not leave a student reading one activity
  // while the editor and filesystem still hold the previous one's: the source
  // switch is refused outright while a program runs. So navigation stops the run
  // itself, waits for the runtime to let go, and puts the layout back the way the
  // post-run "Return to editor" bar would have. Returns false only if the runtime
  // never released, in which case the caller leaves everything as it was.
  const stopRunBeforeNavigating = async (): Promise<boolean> => {
    const released = await stopAndAwaitRuntimeRelease({
      isLocked: () => isRuntimeSourceLocked({
        isRunning: isRunningRef.current,
        hasWorker: workerRef.current !== null,
        isStarting: traceWorkerStartGuardRef.current.isStarting,
      }),
      stop: forceStop,
      wait: ms => new Promise<void>(resolve => { window.setTimeout(resolve, ms) }),
      now: () => Date.now(),
    })
    if (!released) {
      setCodeStatus('Stop the running program before changing code or switching files.')
      return false
    }
    // A run that ended normally has already restored the layout itself; this
    // covers navigating away from one that was still on screen.
    if (isRunPresentationModeRef.current) restoreRunPresentationMode({ release: true })
    return true
  }

  const handleBookNavStateChange = async (state: BookNavState) => {
    // Entering an activity only moves the panel; handleEnterChallenge, which
    // follows it, owns stopping the run before it swaps the code source.
    if (!state.activeChallengeId) {
      const loadId = challengeLoadIdRef.current
      if (!(await stopRunBeforeNavigating())) return
      // A later navigation started while the run was stopping — it wins.
      if (loadId !== challengeLoadIdRef.current) return
      if (!canSwitchCodeSource()) return
      challengeLoadIdRef.current += 1
    }
    setBookNavState(state)
    persistBookNavState(state)
    if (!state.activeChallengeId) {
      setChallengeHiddenPaths([])
      clearParsonsChallenge()
      if (!clearEditorForSwitch()) return
      setActiveFilesystemId('default')
      setCurrentWorkingDir('/')
    }
  }

  // ── Parsons activities ────────────────────────────────────────────────────

  // Every runtime path (trace worker, main-thread run, Submit, hasCode) reads
  // codeText, so keeping codeText equal to the assembled arrangement is all it
  // takes for Run / Debug / Trace to work on a Parsons puzzle unchanged.
  const applyParsonsArrangement = (
    problem: ParsonsProblem,
    arrangement: ParsonsArrangement,
    persist = true,
  ) => {
    setParsonsArrangement(arrangement)
    setParsonsFeedback(null)
    replaceProgrammaticEditorCode(assembleCode(problem, arrangement).code, false)
    const key = parsonsKeyRef.current
    if (persist && key) persistParsonsState(key.rootUrl, key.id, arrangement)
  }

  // A run may have rewritten the file on show (or removed it): read it again.
  useEffect(() => {
    const view = readOnlyFileView
    if (!view) return
    let cancelled = false
    void getEntryByPath(activeFilesystemId, view.path).then(entry => {
      if (cancelled) return
      const text = !entry?.content ? null
        : isTextMime(entry.mimeType ?? guessMimeType(entry.name)) ? new TextDecoder().decode(entry.content) : null
      if (!entry) { setReadOnlyFileView(null); return }
      if (text !== view.text) setReadOnlyFileView({ ...view, text })
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vfsReloadTrigger, activeFilesystemId])

  // Stepping shows itself in the program, so a file on show gives way to it.
  useEffect(() => {
    if (isRunning && !isParsonsChallenge && workerRunModeRef.current !== 'run') setReadOnlyFileView(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning])

  const handleParsonsShuffle = () => {
    if (!parsonsProblem) return
    applyParsonsArrangement(parsonsProblem, shuffledArrangement(parsonsProblem))
  }

  const clearParsonsChallenge = () => {
    parsonsKeyRef.current = null
    setParsonsProblem(null)
    setParsonsArrangement(null)
    setParsonsFeedback(null)
    setParsonsPreview(false)
    setReadOnlyFileView(null)
  }

  // Book edit mode: try the puzzle as a student would. The answer is saved
  // first, and the editor then holds no file (openFilePath null), exactly as a
  // student's does, so the assembled arrangement can never be saved over the
  // answer. Nothing is persisted; Submit gives the transient tick edit mode uses.
  const showParsonsPreview = async (challenge: BookChallenge) => {
    if (!challenge.py) return
    const entry = await getEntryByPath(activeFilesystemId, '/' + flatName(challenge.py))
    const text = entry?.content ? new TextDecoder().decode(entry.content) : ''
    const problem = parseParsonsSource(text, { indent: challenge.parsons?.indent })
    parsonsKeyRef.current = null
    setParsonsProblem(problem)
    setParsonsPreview(true)
    setTestResult(null)
    applyParsonsArrangement(problem, shuffledArrangement(problem), false)
  }

  const enterParsonsPreview = async () => {
    const challenge = activeBookChallengeRef.current
    if (!challenge?.py || parsonsPreview || !canSwitchCodeSource()) return
    if (!(await saveCurrentToVFS())) return
    if (!clearEditorForSwitch()) return
    await showParsonsPreview(challenge)
  }

  const leaveParsonsPreview = async () => {
    if (!parsonsPreview || !canSwitchCodeSource()) return false
    clearParsonsChallenge()
    setTestResult(null)
    return loadStarterBuffer()
  }

  // Mark the selected lines Fixed / Movable / Distractor: the markers are
  // rewritten as one undoable edit, and the selection kept on the same lines.
  const applyParsonsRole = (role: ParsonsSettableRole) => {
    const editor = editorRef.current
    const model = editor?.getModel()
    const selection = editor?.getSelection()
    if (!editor || !model || !selection || isRunning || !isParsonsAuthoring) return
    let last = selection.endLineNumber
    // A selection ending at the start of a line does not take that line.
    if (last > selection.startLineNumber && selection.endColumn === 1) last -= 1
    const before = model.getValue()
    const after = setParsonsRole(before, selection.startLineNumber, last, role)
    if (after === before) return
    // Where a line went: markers above it may have come or gone, but the
    // lines that are not markers keep their order.
    const beforeLines = before.split(/\r?\n/)
    const afterLines = after.split(/\r?\n/)
    const relocate = (line: number) => {
      if (isParsonsMarker(beforeLines[line - 1] ?? '')) return Math.min(line, afterLines.length)
      const k = beforeLines.slice(0, line).filter(l => !isParsonsMarker(l)).length
      let seen = 0
      for (let i = 0; i < afterLines.length; i++) {
        if (!isParsonsMarker(afterLines[i])) seen++
        if (seen === k) return i + 1
      }
      return afterLines.length
    }
    const start = relocate(selection.startLineNumber)
    const end = relocate(last)
    editor.pushUndoStop()
    editor.executeEdits('parsons-role', [{ range: model.getFullModelRange(), text: after }])
    editor.pushUndoStop()
    editor.setSelection({ startLineNumber: start, startColumn: 1, endLineNumber: end, endColumn: model.getLineMaxColumn(end) })
    editor.focus()
  }
  parsonsRoleRef.current = applyParsonsRole

  const handleParsonsIndentChange = async (indent: 'given' | 'student') => {
    const challenge = activeBookChallengeRef.current
    if (!challenge || !editManifest) return
    const parsons = { ...challenge.parsons, indent }
    const manifest: BookManifest = {
      ...editManifest,
      children: editManifest.children.map(c => (!isBookRef(c) && c.id === challenge.id) ? { ...c, parsons } : c),
    }
    await commitManifest(manifest)
    const updated = { ...challenge, parsons }
    setActiveBookChallenge(updated); activeBookChallengeRef.current = updated
    // A preview starts again under the new rule.
    if (parsonsPreview && canSwitchCodeSource()) await showParsonsPreview(updated)
  }

  const handleEnterChallenge = async (bookUrl: string, rootBookUrl: string, challenge: BookChallenge, forceReset = false) => {
    const loadId = ++challengeLoadIdRef.current
    // Resetting an activity means "give me the teacher's file again", so a
    // simple book's cached folder listing must not answer from the copy it read
    // when the book was opened.
    if (forceReset && isSimpleBookUrl(rootBookUrl)) invalidateSimpleBook(rootBookUrl)
    // Stop first: the run being stopped belongs to the activity we are leaving,
    // and saving it back below must not race the runtime's own file sync.
    if (!(await stopRunBeforeNavigating())) return
    if (loadId !== challengeLoadIdRef.current) return
    if (!canSwitchCodeSource()) return
    try {
      await saveCurrentToVFS()
      if (loadId !== challengeLoadIdRef.current) return
      if (!clearEditorForSwitch()) return
      // Turning to an activity shows its code (or its Parsons puzzle), even if
      // the editor was folded, or tabbed, away while the last one ran.
      revealEditor()
      setEditorTab('starter')
      solutionPathRef.current = challenge.sol?.file ?? null
      setActiveBookChallenge(challenge)
      activeBookChallengeRef.current = challenge
      setTestResult(null)
      clearParsonsChallenge()
      const isParsons = challenge.typ === 'parsons' && !isBookEditMode
      if (isParsons && forceReset) clearParsonsState(rootBookUrl, challenge.id)
      const { fsId, pyFilename, hiddenPaths } = await getOrCreateChallengeFs(
        bookUrl, rootBookUrl, challenge, forceReset, !isBookEditMode)
      if (loadId !== challengeLoadIdRef.current) return
      setActiveFilesystemId(fsId)
      setChallengeHiddenPaths(hiddenPaths)
      setCurrentWorkingDir('/')
      setVfsReloadTrigger(t => t + 1)
      if (pyFilename) {
        const entry = await getEntryByPath(fsId, `/${pyFilename}`)
        if (loadId !== challengeLoadIdRef.current) return
        if (entry?.content) {
          const text = new TextDecoder().decode(entry.content)
          if (isParsons) {
            // Deliberately no loadCodeText: openFilePath stays null so
            // saveCurrentToVFS can never write the student's shuffled
            // arrangement over the pristine model solution, which every
            // re-entry re-parses the puzzle from.
            const problem = parseParsonsSource(text, { indent: challenge.parsons?.indent })
            const arrangement = migrateArrangement(problem, getStoredParsonsState(rootBookUrl, challenge.id))
              ?? shuffledArrangement(problem)
            parsonsKeyRef.current = { rootUrl: rootBookUrl, id: challenge.id }
            setParsonsProblem(problem)
            applyParsonsArrangement(problem, arrangement, false)
          } else {
            loadCodeText(text, entry.name, entry.path)
          }
        }
      }
    } catch (e) {
      if (loadId === challengeLoadIdRef.current) {
        setCodeStatus(`Failed to load challenge: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
  }

  // "Reset book" — throw away the saved work for every activity in the tree,
  // and optionally the completion ticks with it. The activity on screen is
  // re-entered through handleEnterChallenge (which stops any run, then deletes
  // and re-creates its filesystem) so the editor is never left pointing at a
  // filesystem that has just been deleted underneath it.
  const handleResetBook = async (clearProgress: boolean) => {
    const nav = bookNavState
    if (!nav) return
    try {
      if (isSimpleBookUrl(nav.rootUrl)) invalidateSimpleBook(nav.rootUrl)
      const ids = await collectBookChallengeIds(nav.rootUrl)
      // Only the activity actually on screen is re-entered. The ref outlives a
      // walk back to the contents, so going by the ref alone would drag the
      // student back into an activity they had just left.
      const open = activeBookChallengeRef.current
      const current = nav.activeChallengeId && open?.id === nav.activeChallengeId ? open : null
      // Before re-entering, so the activity on screen reshuffles from scratch.
      clearParsonsStateForBook(nav.rootUrl)
      if (current) await handleEnterChallenge(nav.currentBookUrl, nav.rootUrl, current, true)
      await deleteChallengeFilesystems(ids.filter(id => id !== current?.id))
      setVfsReloadTrigger(t => t + 1)
      if (clearProgress) {
        clearCompletionsForBook(nav.rootUrl)
        setCompletedChallenges(getStoredCompletions())
      }
      setCodeStatus(clearProgress
        ? 'Book reset — every activity is back to its starting files and the ticks are cleared.'
        : 'Book reset — every activity is back to its starting files.')
    } catch (e) {
      setCodeStatus(`Failed to reset book: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const handleOpenFirstBookChallenge = async (rootBookUrl: string) => {
    const target = await findFirstBookChallenge(rootBookUrl)
    if (!target) {
      setCodeStatus('This learning book does not contain any examples or activities.')
      return
    }

    const newState: BookNavState = {
      rootUrl: rootBookUrl,
      currentBookUrl: target.bookUrl,
      breadcrumb: target.breadcrumb,
      activeChallengeId: target.challenge.id,
    }
    setBookNavState(newState)
    persistBookNavState(newState)
    await handleEnterChallenge(target.bookUrl, rootBookUrl, target.challenge)
  }

  // `?challenge=<id>` — jump straight to one activity (or section) of a book a
  // teacher linked. A link whose target has since been renamed or removed must
  // still leave the student somewhere useful, so it falls back to the contents.
  const handleOpenBookTarget = async (rootBookUrl: string, targetId: string) => {
    const target = await findBookTargetById(rootBookUrl, targetId).catch(() => null)
    if (!target) {
      setCodeStatus('That activity is no longer in this book — showing the contents instead.')
      return
    }

    const newState: BookNavState = {
      rootUrl: rootBookUrl,
      currentBookUrl: target.bookUrl,
      breadcrumb: target.breadcrumb,
      activeChallengeId: target.kind === 'challenge' ? target.challenge.id : null,
    }
    setBookNavState(newState)
    persistBookNavState(newState)
    if (target.kind === 'challenge') await handleEnterChallenge(target.bookUrl, rootBookUrl, target.challenge)
  }

  const handleCloseBook = async () => {
    const loadId = challengeLoadIdRef.current
    if (!(await stopRunBeforeNavigating())) return
    if (loadId !== challengeLoadIdRef.current) return
    if (!canSwitchCodeSource()) return
    challengeLoadIdRef.current += 1
    setBookNavState(null)
    persistBookNavState(null)
    setChallengeHiddenPaths([])
    setActiveBookChallenge(null)
    activeBookChallengeRef.current = null
    setTestResult(null)
    clearParsonsChallenge()
    if (!clearEditorForSwitch()) return
    setActiveFilesystemId('default')
    setCurrentWorkingDir('/')
    // Tear down any teacher edit session.
    const closedSession = bookEditSession
    bookEdit.closeBookSession()
    setBookEditSession(null)
    setEditManifest(null)
    setTransientTicks(new Set())
    if (closedSession && !closedSession.folderHandle) {
      setCodeStatus('The book is still saved in this browser: reopen it from the File System list.')
    }
    setAuthoredBooksTick(t => t + 1)
  }

  // ── Teacher Tools: book authoring lifecycle ───────────────────────────────

  const revealTeacherToolsPanel = () => {
    setVisiblePanels(prev => prev.teacherTools ? prev : { ...prev, teacherTools: true })
  }

  // Hide Teacher Tools when a student-facing source is opened; the teacher can
  // re-enable it from the Panels menu to resume authoring.
  const hideTeacherToolsPanel = () => {
    setVisiblePanels(prev => prev.teacherTools ? { ...prev, teacherTools: false } : prev)
  }

  // Enter edit mode for a freshly created/opened book source session.
  const enterBookEditSession = async (sess: BookEditSession) => {
    if (!canSwitchCodeSource()) return
    const manifest = await bookEdit.readManifest(sess.srcFsId)
    if (!canSwitchCodeSource()) return
    // Close any currently-open (non-edit) book first.
    setActiveBookChallenge(null)
    activeBookChallengeRef.current = null
    setChallengeHiddenPaths([])
    setTestResult(null)
    if (!clearEditorForSwitch()) return
    setActiveFilesystemId('default')
    setBookEditSession(sess)
    setEditManifest(manifest)
    setTransientTicks(new Set())
    const newState: BookNavState = {
      rootUrl: sess.rootUrl, currentBookUrl: sess.rootUrl, breadcrumb: [], activeChallengeId: null,
    }
    setBookNavState(newState)
    persistBookNavState(newState)
    revealTeacherToolsPanel()
  }

  // Called whenever the in-memory manifest changes: persist to the source VFS
  // (which mirrors to a connected folder) and refresh state.
  const commitManifest = async (manifest: BookManifest) => {
    if (!bookEditSession) return
    setEditManifest(manifest)
    try { await bookEdit.writeManifest(bookEditSession.srcFsId, manifest) }
    catch (e) { setCodeStatus(`Could not save book: ${e instanceof Error ? e.message : String(e)}`) }
  }

  // A new book is built either in an empty local folder — every change saved to
  // disk, so the book is ordinary files that outlive this browser — or in the
  // browser, where it is kept (authoredBook) and listed to reopen once closed.
  const handleNewBook = async () => {
    const taken = new Set((await bookEdit.listAuthoredBooks()).map(b => b.title.toLowerCase()))
    const name = (await dialogs.prompt({
      title: 'New learning book', message: 'What should the book be called?',
      placeholder: 'My Python Book', confirmLabel: 'Next',
      validate: value => taken.has(value.trim().toLowerCase())
        ? 'You already have a book with this name in this browser. Choose another name, or reopen that one from the File System list.'
        : null,
    }))?.trim()
    if (!name) return
    const picker = (window as unknown as { showDirectoryPicker?: (o?: { mode?: string }) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker
    const where = await dialogs.choose({
      title: `Where should "${name}" be built?`,
      message: picker
        ? 'In a local folder, every change is saved straight to the folder on your computer: the book is ordinary files you can back up, put on GitHub or share, and you reopen it with "Edit a local folder learning book".'
        : 'This browser cannot save into a folder on your computer, so the book will be built in the browser.',
      detail: 'In the browser, the book stays in this browser only. Once closed it is listed in the File System panel, where you can reopen it to edit or to try as a student. Clearing the browser\'s data loses it, so export a ZIP to keep a copy.',
      buttons: [
        ...(picker ? [{ label: 'Build in a local folder (recommended)', value: 'folder', tone: 'primary' as const }] : []),
        { label: 'Build in this browser', value: 'browser', tone: picker ? 'neutral' as const : 'primary' as const },
        { label: 'Cancel', value: 'cancel', tone: 'neutral' as const },
      ],
    })
    if (where !== 'folder' && where !== 'browser') return
    try {
      if (where === 'browser') {
        await enterBookEditSession(await bookEdit.createNewBook(name))
        setCodeStatus(`"${name}" is saved in this browser. Once closed, reopen it from the File System list.`)
        return
      }
      const handle = await picker!({ mode: 'readwrite' })
      if ((await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') { setCodeStatus('Folder permission denied.'); return }
      // A new book needs an empty folder: building one over other files would
      // mix the two, and a folder holding a book is edited, not created.
      if ((await readDirectoryToMap(handle)).size > 0) {
        await dialogs.alert({
          title: 'That folder is not empty',
          message: `"${handle.name}" already has files in it. Choose an empty folder for a new book — or, to work on a book already in a folder, use "Edit a local folder learning book".`,
        })
        return
      }
      await enterBookEditSession(await bookEdit.createNewBook(name, handle))
      setCodeStatus(`Building "${name}" in the local folder "${handle.name}" — changes save to disk.`)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      setCodeStatus(`Could not create book: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  // The Learning menu's "Make a learning book…": the same New learning book as
  // Teacher Tools, with that panel brought on screen to carry on from. A run is
  // stopped first (the run layout hides the sidebar, and a running program
  // refuses the switch), and a book already being edited is closed — it stays
  // saved where it is — because Teacher Tools offers New only when none is.
  const handleMakeBookFromMenu = async () => {
    setIsLearningMenuOpen(false)
    if (!(await stopRunBeforeNavigating())) return
    leaveTransientLayouts()
    revealTeacherToolsPanel()
    if (bookEditSession) {
      const ok = await dialogs.confirm({
        title: 'Start a new learning book?',
        message: `You are editing "${bookName ?? 'a book'}". It will be closed first.`,
        detail: bookEditSession.folderHandle
          ? 'Its changes are already saved in its local folder.'
          : 'It stays saved in this browser: reopen it from the File System list.',
        confirmLabel: 'Close it and continue',
      })
      if (!ok) return
      await handleCloseBook()
    }
    await handleNewBook()
  }

  // A book written in this browser, chosen from the File System list or Teacher
  // Tools: edit it, or open it as a student would see it.
  const handleOpenAuthoredBook = async (fsId: string, mode?: 'edit' | 'learn') => {
    if (!canSwitchCodeSource()) return
    const book = (await bookEdit.listAuthoredBooks()).find(b => b.id === fsId)
    if (!book) { setCodeStatus('That book is no longer in this browser.'); return }
    const choice = mode ?? await dialogs.choose({
      title: `Open "${book.title}"`,
      message: 'This is a learning book you are writing in this browser.',
      detail: 'Edit it to carry on writing, or open it as a student would see it: exercises to work through, tests to pass.',
      buttons: [
        { label: 'Edit the book', value: 'edit', tone: 'primary' },
        { label: 'Open as a student', value: 'learn', tone: 'neutral' },
        { label: 'Cancel', value: 'cancel', tone: 'neutral' },
      ],
    })
    if (choice === 'edit') {
      if (bookNavState) await handleCloseBook()
      await enterBookEditSession(bookEdit.openBookSession(fsId, null))
      setCodeStatus(`Editing "${book.title}", saved in this browser.`)
    } else if (choice === 'learn') {
      await handleBookOpen(`vfs://fs:${fsId}/book.json`)
    }
  }

  const handleContinueAuthoredBook = async () => {
    const books = await bookEdit.listAuthoredBooks()
    if (books.length === 0) return
    const choice = await dialogs.choose({
      title: 'Continue a book in this browser',
      message: 'Which book would you like to carry on editing?',
      buttons: [
        ...books.map(b => ({ label: b.title, value: b.id, tone: 'neutral' as const })),
        { label: 'Cancel', value: 'cancel', tone: 'neutral' as const },
      ],
    })
    if (choice && choice !== 'cancel') await handleOpenAuthoredBook(choice, 'edit')
  }

  const handleOpenBookZip = () => { teacherZipInputRef.current?.click() }

  const handleTeacherZipChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const { default: JSZip } = await import('jszip')
      const zip = await JSZip.loadAsync(await file.arrayBuffer())
      const fileMap = new Map<string, ArrayBuffer>()
      for (const [name, zf] of Object.entries(zip.files)) {
        if (zf.dir || name.startsWith('__MACOSX')) continue
        fileMap.set(name, await zf.async('arraybuffer'))
      }
      const sess = await bookEdit.createBookFromFileMap(fileMap, file.name.replace(/\.zip$/i, ''), null)
      await enterBookEditSession(sess)
    } catch (err) { setCodeStatus(`Could not open book ZIP: ${err instanceof Error ? err.message : String(err)}`) }
  }

  const handleConnectBookFolder = async () => {
    try {
      const picker = (window as unknown as { showDirectoryPicker?: (o?: { mode?: string }) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker
      if (!picker) { setCodeStatus('Your browser does not support connecting a local folder.'); return }
      const handle = await picker({ mode: 'readwrite' })
      const perm = await handle.requestPermission({ mode: 'readwrite' })
      if (perm !== 'granted') { setCodeStatus('Folder permission denied.'); return }
      const fileMap = await readDirectoryToMap(handle)
      let sess: BookEditSession
      try {
        sess = await bookEdit.createBookFromFileMap(fileMap, handle.name, handle)
      } catch {
        // No book.json in the folder — offer to start a new book there.
        const name = await dialogs.prompt({
          title: 'New book in this folder', message: 'No book.json found. Create a new book here?',
          placeholder: handle.name, confirmLabel: 'Create',
        })
        if (!name?.trim()) return
        sess = await bookEdit.createNewBook(name.trim(), handle)
      }
      await enterBookEditSession(sess)
      setCodeStatus(`Editing book in local folder "${handle.name}" — changes save to disk.`)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      setCodeStatus(`Folder connect failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const handleExportBookZip = async () => {
    if (!bookEditSession) return
    try { await downloadEntryAsZip(bookEditSession.srcFsId, '/', editManifest?.name || 'book') }
    catch (e) { setCodeStatus(`Export failed: ${e instanceof Error ? e.message : String(e)}`) }
  }

  const handleReloadBookFolder = async () => {
    if (!bookEditSession?.folderHandle) return
    try {
      const manifest = await bookEdit.reloadFromFolder(bookEditSession.srcFsId)
      setEditManifest(manifest)
      setVfsReloadTrigger(t => t + 1)
      setCodeStatus('Reloaded book from folder.')
    } catch (e) { setCodeStatus(`Reload failed: ${e instanceof Error ? e.message : String(e)}`) }
  }

  const handleOpenBookJsonEditor = () => {
    if (!editManifest) return
    setShowBookJsonEditor(true)
  }

  const handleBookJsonSave = (manifest: BookManifest) => {
    if (!bookEditSession) return
    setShowBookJsonEditor(false)
    setEditManifest(manifest)
    void bookEdit.writeManifest(bookEditSession.srcFsId, manifest)
    // If the active challenge was removed/renamed in the raw JSON, drop back to the list.
    const stillThere = activeBookChallengeRef.current
      && manifest.children.some(c => !isBookRef(c) && c.id === activeBookChallengeRef.current!.id)
    if (!stillThere && bookNavState?.activeChallengeId) {
      setActiveBookChallenge(null); activeBookChallengeRef.current = null
      handleBookNavStateChange({ ...bookNavState, activeChallengeId: null })
    }
  }

  // Run a set of tests against code+files in a throwaway tester worker.
  const runTestsInWorker = (code: string, files: Array<{ path: string; content: ArrayBuffer }>, tests: BookTestCase[]): Promise<TesterRunOutput[]> =>
    new Promise(resolve => {
      const worker = startAppWorker(TESTER_SCRIPT)
      worker.onmessage = (e: MessageEvent) => {
        const d = e.data
        if (d.type === 'done') { worker.terminate(); resolve(d.results as TesterRunOutput[]) }
        else if (d.type === 'error') { worker.terminate(); resolve([]) }
      }
      // A turtle or tkinter challenge is tested with the real modules (utils/tkinterHeadless.ts).
      void tkFilesForTesting(code, files, tests).then(tkFiles => worker.postMessage({ type: 'run_tests', code, files, tests, tkFiles }))
    })

  // Read a challenge's additional files from the book source into tester file specs.
  const readChallengeFiles = async (challenge: BookChallenge): Promise<Array<{ path: string; content: ArrayBuffer }>> => {
    if (!bookEditSession) return []
    const out: Array<{ path: string; content: ArrayBuffer }> = []
    for (const af of challenge.additionalFiles ?? []) {
      const name = flatName(af.filename)
      const entry = await getEntryByPath(bookEditSession.srcFsId, '/' + name)
      if (entry?.content) out.push({ path: '/' + name, content: entry.content })
    }
    return out
  }

  // Verify all solutions: run each challenge's reference solution against its own
  // tests. Flags challenges with tests but no solution, and solutions that fail.
  const handleVerifyAllSolutions = async () => {
    if (!bookEditSession || !editManifest || isVerifyingSolutions) return
    setIsVerifyingSolutions(true)
    try {
      const challenges = bookEdit.getChallenges(editManifest)
      const lines: string[] = []
      const passing = new Set(transientTicks)
      for (const c of challenges) {
        const tests = c.tests ?? []
        if (tests.length === 0) { lines.push(`•  ${c.name} — no tests`); continue }
        if (!c.sol?.file) { lines.push(`✗  ${c.name} — NO SOLUTION provided`); passing.delete(c.id); continue }
        const solCode = await bookEdit.readBookFile(bookEditSession.srcFsId, c.sol.file)
        const files = await readChallengeFiles(c)
        const runOutputs = await runTestsInWorker(solCode, files, tests)
        const result = evaluateAll(tests, runOutputs, solCode)
        if (result.allPassed) { lines.push(`✓  ${c.name} — all ${tests.length} passed`); passing.add(c.id) }
        else {
          const p = result.results.filter(r => r.passed).length
          lines.push(`✗  ${c.name} — ${p}/${tests.length} passed`); passing.delete(c.id)
        }
      }
      setTransientTicks(passing)
      await dialogs.alert({ title: 'Verify all solutions', message: lines.length ? lines.join('\n') : 'This book has no exercises yet.' })
    } catch (e) {
      setCodeStatus(`Verify failed: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIsVerifyingSolutions(false)
    }
  }

  // ── Teacher Tools: exercise-list editing ──────────────────────────────────

  const handleAddExercise = async (afterId?: string, kind: bookEdit.ExerciseKind = 'task') => {
    if (!bookEditSession || !editManifest) return
    try {
      const { manifest } = await bookEdit.addExercise(bookEditSession.srcFsId, editManifest, afterId, kind)
      setEditManifest(manifest)
    } catch (e) { setCodeStatus(`Could not add exercise: ${e instanceof Error ? e.message : String(e)}`) }
  }

  const handleDeleteExercise = async (id: string) => {
    if (!bookEditSession || !editManifest) return
    try {
      const manifest = await bookEdit.deleteExercise(bookEditSession.srcFsId, editManifest, id)
      setEditManifest(manifest)
    } catch (e) { setCodeStatus(`Could not delete exercise: ${e instanceof Error ? e.message : String(e)}`) }
  }

  const handleMoveExercise = async (id: string, dir: -1 | 1) => {
    if (!bookEditSession || !editManifest) return
    try {
      const manifest = await bookEdit.moveExercise(bookEditSession.srcFsId, editManifest, id, dir)
      setEditManifest(manifest)
    } catch (e) { setCodeStatus(`Could not reorder: ${e instanceof Error ? e.message : String(e)}`) }
  }

  const handleRenameExercise = (id: string, name: string) => {
    if (!editManifest) return
    const manifest: BookManifest = {
      ...editManifest,
      children: editManifest.children.map(c => (!isBookRef(c) && c.id === id) ? { ...c, name } : c),
    }
    void commitManifest(manifest)
  }

  // Example / task / Parsons puzzle. Only a task has tests, so leaving one
  // discards them; a task becoming a puzzle may take its solution as the answer.
  const handleSetExerciseType = async (id: string, kind: bookEdit.ExerciseKind) => {
    if (!editManifest || !bookEditSession) return
    const target = bookEdit.getChallenges(editManifest).find(c => c.id === id)
    if (!target) return
    const from = bookEdit.exerciseKind(target)
    if (from === kind) return
    const testCount = target.tests?.length ?? 0
    if (kind !== 'task' && testCount > 0) {
      const ok = await dialogs.confirm({
        title: kind === 'parsons' ? 'Make a Parsons puzzle' : 'Convert to example',
        message: `"${target.name}" has ${testCount} test case${testCount === 1 ? '' : 's'}. ${
          kind === 'parsons' ? 'A Parsons puzzle is marked by the order of its lines' : "Examples don't use tests"
        }, so they will be deleted. Continue?`,
        confirmLabel: 'Delete tests & convert', danger: true,
      })
      if (!ok) return
    }
    let answer: string | null = null
    if (kind === 'parsons' && target.sol?.file && target.py) {
      const sol = await bookEdit.readBookFile(bookEditSession.srcFsId, target.sol.file)
      // The placeholder a Solution tab writes when first opened is no answer.
      if (sol.trim() && !/^# Solution to ".*"$/.test(sol.trim())) {
        const choice = await dialogs.choose({
          title: 'Make a Parsons puzzle',
          message: "A Parsons puzzle's code is its answer, in order. Start from this exercise's solution, or from its starter code?",
          buttons: [
            { label: 'Use the solution', value: 'solution', tone: 'primary' },
            { label: 'Keep the starter code', value: 'starter', tone: 'neutral' },
          ],
        })
        if (choice === null) return
        if (choice === 'solution') answer = sol
      }
    }
    const isActive = activeBookChallengeRef.current?.id === id
    if (isActive) {
      if (!canSwitchCodeSource()) return
      // The file on screen is the one converted: leave a preview or the
      // Solution tab, and save, first.
      if (parsonsPreview) await leaveParsonsPreview()
      else if (editorTab === 'solution') await switchEditorTab('starter')
      await saveCurrentToVFS()
    }
    if (answer !== null && target.py) {
      await bookEdit.writeBookFile(bookEditSession.srcFsId, target.py, answer)
      if (isActive) {
        const name = flatName(target.py)
        await writeFile(activeFilesystemId, '/' + name, new TextEncoder().encode(answer).buffer as ArrayBuffer, guessMimeType(name))
      } else {
        await bookEdit.deleteChallengeWorkingFs(id)
      }
    }
    const manifest: BookManifest = {
      ...editManifest,
      children: editManifest.children.map(c => (isBookRef(c) || c.id !== id) ? c : bookEdit.withExerciseKind(c, kind)),
    }
    await commitManifest(manifest)
    if (isActive) {
      const updated = bookEdit.getChallenges(manifest).find(c => c.id === id) ?? null
      setActiveBookChallenge(updated); activeBookChallengeRef.current = updated
      if (answer !== null) await loadStarterBuffer()
    }
  }

  const handleSaveGuide = (guidePath: string, markdown: string) => {
    if (!bookEditSession) return
    void bookEdit.writeBookFile(bookEditSession.srcFsId, guidePath, markdown)
      .catch(e => setCodeStatus(`Could not save guide: ${e instanceof Error ? e.message : String(e)}`))
  }

  const handleTestsChange = (tests: BookTestCase[]) => {
    const challenge = activeBookChallengeRef.current
    if (!challenge || !bookEditSession || !editManifest) return
    const manifest: BookManifest = {
      ...editManifest,
      children: editManifest.children.map(c => (!isBookRef(c) && c.id === challenge.id) ? { ...c, tests } : c),
    }
    setEditManifest(manifest)
    void bookEdit.writeManifest(bookEditSession.srcFsId, manifest)
    const updated = { ...challenge, tests }
    setActiveBookChallenge(updated); activeBookChallengeRef.current = updated
  }

  // ── Teacher Tools: additional-file visibility + book-source sync ───────────

  const applyChallengeAdditionalFiles = async (challenge: BookChallenge, additionalFiles: BookAdditionalFile[]) => {
    if (!bookEditSession || !editManifest) return
    const manifest: BookManifest = {
      ...editManifest,
      children: editManifest.children.map(c => (!isBookRef(c) && c.id === challenge.id) ? { ...c, additionalFiles } : c),
    }
    setEditManifest(manifest)
    await bookEdit.writeManifest(bookEditSession.srcFsId, manifest)
    const updated = { ...challenge, additionalFiles }
    setActiveBookChallenge(updated); activeBookChallengeRef.current = updated
  }

  const handleToggleFileVisibility = (name: string) => {
    const challenge = activeBookChallengeRef.current
    if (!challenge) return
    const af = [...(challenge.additionalFiles ?? [])]
    const idx = af.findIndex(a => flatName(a.filename) === name)
    if (idx >= 0) af[idx] = { ...af[idx], visible: !af[idx].visible }
    else af.push({ filename: name, visible: false })  // first toggle hides it
    void applyChallengeAdditionalFiles(challenge, af)
    // Update the live hidden-paths set so the (student-facing) view is consistent.
    setChallengeHiddenPaths(af.filter(a => !a.visible).map(a => '/' + flatName(a.filename)))
  }

  const handleToggleFileReadOnly = (name: string) => {
    const challenge = activeBookChallengeRef.current
    if (!challenge) return
    const af = [...(challenge.additionalFiles ?? [])]
    const idx = af.findIndex(a => flatName(a.filename) === name)
    if (idx < 0) af.push({ filename: name, visible: true, readOnly: true })
    else if (af[idx].readOnly) { const { readOnly: _, ...rest } = af[idx]; af[idx] = rest }
    else af[idx] = { ...af[idx], readOnly: true }
    void applyChallengeAdditionalFiles(challenge, af)
  }

  // Mirror the active challenge's working-FS files (except the starter .py) back
  // into the book source, keeping additionalFiles in sync (new files default to
  // visible; existing visibility and read-only flags are preserved).
  const syncChallengeFilesToBook = async () => {
    const challenge = activeBookChallengeRef.current
    if (!isBookEditMode || !challenge || !bookEditSession || !editManifest) return
    const pyName = challenge.py ? flatName(challenge.py) : null
    const files = await getAllFiles(activeFilesystemId)
    const existing = challenge.additionalFiles ?? []
    const known = new Map(existing.map(a => [flatName(a.filename), a]))
    const newAF: BookAdditionalFile[] = []
    for (const f of files) {
      const name = flatName(f.path)
      if (name === pyName) continue
      await bookEdit.writeBookFileBuffer(bookEditSession.srcFsId, name, f.content)
      const was = known.get(name)
      newAF.push({ filename: name, visible: was?.visible ?? true, ...(was?.readOnly ? { readOnly: true } : {}) })
    }
    for (const a of existing) {
      const name = flatName(a.filename)
      if (!files.some(f => flatName(f.path) === name)) await bookEdit.deleteBookFile(bookEditSession.srcFsId, name)
    }
    if (JSON.stringify(newAF) !== JSON.stringify(existing)) {
      await applyChallengeAdditionalFiles(challenge, newAF)
    }
  }

  // After any working-filesystem change in edit mode, mirror files to the book source.
  useEffect(() => {
    if (!isBookEditMode || !activeBookChallenge) return
    const t = setTimeout(() => { void syncChallengeFilesToBook() }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vfsReloadTrigger, isBookEditMode, activeBookChallenge?.id])

  // ── Teacher Tools: Starter / Solution code tabs ───────────────────────────

  const flatName = (p: string) => p.replace(/^.*\//, '')
  const defaultSolutionPath = (challenge: BookChallenge) => {
    const base = challenge.py ? flatName(challenge.py).replace(/\.py$/, '') : 'solution'
    return `solutions/${base}.py`
  }

  const applyEditorText = (text: string) => {
    return replaceProgrammaticEditorCode(text, true)
  }

  const loadStarterBuffer = async () => {
    if (!canSwitchCodeSource()) return false
    const py = activeBookChallengeRef.current?.py
    if (!py) return false
    const name = flatName(py)
    const entry = await getEntryByPath(activeFilesystemId, '/' + name)
    const text = entry?.content ? new TextDecoder().decode(entry.content) : ''
    return loadCodeText(text, name, '/' + name)
  }

  const loadSolutionBuffer = async () => {
    if (!canSwitchCodeSource()) return false
    const challenge = activeBookChallengeRef.current
    if (!challenge || !bookEditSession || !editManifest) return false
    let solPath = challenge.sol?.file
    if (!solPath) {
      solPath = defaultSolutionPath(challenge)
      await bookEdit.writeBookFile(bookEditSession.srcFsId, solPath, `# Solution to "${challenge.name}"\n`)
      const manifest: BookManifest = {
        ...editManifest,
        children: editManifest.children.map(c => (!isBookRef(c) && c.id === challenge.id) ? { ...c, sol: { file: solPath!, showSolution: false } } : c),
      }
      setEditManifest(manifest)
      await bookEdit.writeManifest(bookEditSession.srcFsId, manifest)
      const updated = { ...challenge, sol: { file: solPath, showSolution: false } }
      setActiveBookChallenge(updated); activeBookChallengeRef.current = updated
    }
    solutionPathRef.current = solPath
    const text = await bookEdit.readBookFile(bookEditSession.srcFsId, solPath)
    return loadCodeText(text, flatName(solPath), solPath)
  }

  const switchEditorTab = async (next: 'starter' | 'solution') => {
    if (next === editorTab || !isBookEditMode || !activeBookChallengeRef.current) return
    if (!canSwitchCodeSource()) return
    await saveCurrentToVFS()
    if (!canSwitchCodeSource()) return
    const loaded = next === 'solution' ? await loadSolutionBuffer() : await loadStarterBuffer()
    if (loaded) setEditorTab(next)
  }

  const copyFromOtherTab = async () => {
    if (!canSwitchCodeSource()) return
    const challenge = activeBookChallengeRef.current
    if (!challenge || !bookEditSession) return
    if (editorTab === 'solution') {
      const py = challenge.py ? flatName(challenge.py) : null
      if (!py) return
      const entry = await getEntryByPath(activeFilesystemId, '/' + py)
      applyEditorText(entry?.content ? new TextDecoder().decode(entry.content) : '')
    } else {
      const solPath = challenge.sol?.file ?? defaultSolutionPath(challenge)
      applyEditorText(await bookEdit.readBookFile(bookEditSession.srcFsId, solPath))
    }
  }

  // ── Teacher Tools: Capture test case (interactive record) ─────────────────

  const startCaptureTestCase = () => {
    captureRunRef.current = true
    captureInputsRef.current = []
    // Keep the console visible (for interactive input) without entering fullscreen.
    setVisiblePanels(prev => prev.output ? prev : { ...prev, output: true })
    setConsoleTab('console')
    void startTraceWorker('run')
  }

  const runCaptureOutput = (code: string, files: Array<{ path: string; content: ArrayBuffer }>, inputs: Array<string | number>): Promise<string> =>
    new Promise(resolve => {
      const worker = startAppWorker(TESTER_SCRIPT)
      worker.onmessage = (e: MessageEvent) => {
        const d = e.data
        if (d.type === 'done') { worker.terminate(); resolve(String(d.results?.[0]?.output ?? '')) }
        else if (d.type === 'error') { worker.terminate(); resolve('') }
      }
      void tkFilesForTesting(code, files).then(tkFiles => worker.postMessage({ type: 'run_tests', code, files, tests: [{ in: inputs, out: [] }], tkFiles }))
    })

  const finishCaptureTestCase = async (inputs: string[]) => {
    const challenge = activeBookChallengeRef.current
    if (!challenge || !bookEditSession || !editManifest) return
    try {
      const files = await getAllFiles(activeFilesystemId)
      const output = await runCaptureOutput(codeText, files, inputs)
      const newTest: BookTestCase = { in: inputs.length === 1 ? inputs[0] : inputs, out: output }
      const manifest: BookManifest = {
        ...editManifest,
        children: editManifest.children.map(c => (!isBookRef(c) && c.id === challenge.id) ? { ...c, tests: [...(c.tests ?? []), newTest] } : c),
      }
      setEditManifest(manifest)
      await bookEdit.writeManifest(bookEditSession.srcFsId, manifest)
      const updated = { ...challenge, tests: [...(challenge.tests ?? []), newTest] }
      setActiveBookChallenge(updated); activeBookChallengeRef.current = updated
      setConsoleTab('tests')
      setCodeStatus('Captured a test case from the solution run. Edit it in the Tests tab.')
    } catch (e) { setCodeStatus(`Capture failed: ${e instanceof Error ? e.message : String(e)}`) }
  }

  // A Parsons submission is graded in-process by the widget — no Pyodide, no
  // tester worker. The detailed feedback lands in the pane; the results bar
  // just reports pass/fail, so its Input/Expected table stays hidden.
  const submitParsons = () => {
    if (!parsonsProblem || !parsonsArrangement) return
    const feedback = gradeParsons(parsonsProblem, parsonsArrangement)
    setParsonsFeedback(feedback)
    setTestResult({
      allPassed: feedback.success,
      results: [{
        caseIndex: 0,
        passed: feedback.success,
        reveal: false,
        inputs: [],
        out: '',
        output: undefined,
        error: feedback.success ? undefined : feedback.messages.join(' '),
        reqResults: [],
      }],
      reasons: feedback.success ? undefined : feedback.messages,
    })
    if (feedback.success && bookNavState && activeBookChallengeRef.current) {
      if (isBookEditMode) {
        const cid = activeBookChallengeRef.current.id
        setTransientTicks(prev => { const n = new Set(prev); n.add(cid); return n })
      } else {
        persistCompletion(bookNavState.rootUrl, activeBookChallengeRef.current.id)
        setCompletedChallenges(getStoredCompletions())
      }
    }
  }

  const handleSubmit = async () => {
    if (isRunning || isTestRunning) return
    if (isParsonsChallenge) { submitParsons(); return }
    if (!activeBookChallenge?.tests?.length) return
    await saveCurrentToVFS()
    const vfsFiles = await getAllFiles(activeFilesystemId)
    const capturedCode = codeText
    const capturedTests = activeBookChallenge.tests

    if (testerWorkerRef.current) {
      testerWorkerRef.current.terminate()
      testerWorkerRef.current = null
    }

    setTestResult(null)
    setIsTestRunning(true)
    setTestRunnerStatus('Preparing test runner…')

    const runOutputs: TesterRunOutput[] = []
    const worker = prewarmedTesterWorkerRef.current ?? startAppWorker(TESTER_SCRIPT)
    prewarmedTesterWorkerRef.current = null
    testerWorkerRef.current = worker

    const releaseWorker = () => {
      worker.terminate()
      if (testerWorkerRef.current === worker) testerWorkerRef.current = null
      window.setTimeout(prepareTesterWorker, 0)
    }

    worker.onmessage = (e: MessageEvent) => {
      workersHeardRef.current.add(worker)
      if (testerWorkerRef.current !== worker) return
      const data = e.data
      if (data.type === 'status') {
        setTestRunnerStatus(data.message as string)
      } else if (data.type === 'done') {
        const rawResults = data.results as TesterRunOutput[]
        for (let i = 0; i < capturedTests.length; i++) {
          runOutputs[i] = rawResults[i] ?? { output: '', error: 'No result', statementResults: {}, fileContents: {} }
        }
        const result = evaluateAll(capturedTests, runOutputs, capturedCode)
        setTestResult(result)
        if (result.allPassed && bookNavState && activeBookChallengeRef.current) {
          if (isBookEditMode) {
            // Editing: show a transient tick only, never persist progress.
            const cid = activeBookChallengeRef.current.id
            setTransientTicks(prev => { const n = new Set(prev); n.add(cid); return n })
          } else {
            persistCompletion(bookNavState.rootUrl, activeBookChallengeRef.current.id)
            setCompletedChallenges(getStoredCompletions())
          }
        }
        setIsTestRunning(false)
        releaseWorker()
      } else if (data.type === 'error') {
        const errorMsg = `Test runner error: ${data.error as string}`
        setTestResult({
          allPassed: false,
          results: capturedTests.map((tc, i) => ({
            caseIndex: i,
            passed: false,
            reveal: tc.reveal !== false,
            inputs: normalizeTestInputs(tc.in),
            out: tc.out ?? '',
            output: undefined,
            error: errorMsg,
            reqResults: [],
          })),
        })
        setIsTestRunning(false)
        releaseWorker()
      }
    }

    const failToStart = (errorMsg: string) => {
      setTestResult({
        allPassed: false,
        results: capturedTests.map((tc, i) => ({
          caseIndex: i,
          passed: false,
          reveal: tc.reveal !== false,
          inputs: normalizeTestInputs(tc.in),
          out: tc.out ?? '',
          output: undefined,
          error: errorMsg,
          reqResults: [],
        })),
      })
      setIsTestRunning(false)
      releaseWorker()
    }

    worker.onerror = (event: ErrorEvent) => {
      if (testerWorkerRef.current !== worker) return
      const errorMsg = `Test runner failed to start: ${event.message || 'Unknown worker error'}`
      if (!failedToBoot(worker)) { failToStart(errorMsg); return }
      // The browser would not start the test runner from its address: once
      // more from a copy, without the student having to press Submit again.
      void switchToBlobBoot().then(problem => {
        if (testerWorkerRef.current !== worker) return
        if (problem) { failToStart(`${errorMsg}. ${problem}`); return }
        setIsTestRunning(false)
        releaseWorker()
        void handleSubmit()
      })
    }

    void tkFilesForTesting(capturedCode, vfsFiles, capturedTests).then(tkFiles => {
      if (testerWorkerRef.current !== worker) return
      worker.postMessage({ type: 'run_tests', code: capturedCode, files: vfsFiles, tests: capturedTests, tkFiles })
    }).catch(error => failToStart(`Test runner could not be prepared: ${error instanceof Error ? error.message : String(error)}`))
  }

  const revealFilesystemPanel = () => {
    setLeftSidebarCollapsed(false)
    setVisiblePanels(prev => prev.filesystem ? prev : { ...prev, filesystem: true })
  }

  const autoOpenMainPy = async (fsId: string) => {
    const entry = await getEntryByPath(fsId, '/main.py')
    if (entry?.content) {
      const text = new TextDecoder().decode(entry.content)
      loadCodeText(text, 'main.py', '/main.py')
    }
  }

  /** Open one file of a filesystem in the editor, or main.py if it is not there. */
  const autoOpenFile = async (fsId: string, path: string) => {
    const entry = await getEntryByPath(fsId, path)
    if (!entry?.content) { await autoOpenMainPy(fsId); return }
    loadCodeText(new TextDecoder().decode(entry.content), path.slice(path.lastIndexOf('/') + 1), path)
  }

  // ── Sharing code ────────────────────────────────────────────────────────

  /**
   * Open the Share wizard. `path` shares that file (the file browser's
   * right-click); otherwise the file on offer is the one in the editor, as it
   * is now — unsaved changes included, since that is what the student sees.
   * `selection` is several files and folders chosen together in the browser.
   */
  const openShareDialog = async (opts: {
    scope?: ShareScope; path?: string; selection?: { paths: string[]; base: string }
  } = {}) => {
    if (bookEditSession) {
      // A book being edited is shared whole, from its own source filesystem.
      const srcFsId = bookEditSession.srcFsId
      setShareSource({
        fileName: null, filePath: '/book.json', fileText: '', fileUnavailable: 'Share the whole book.',
        filesystemLabel: editManifest?.name ?? 'This book',
        inBookActivity: false,
        initialScope: 'filesystem',
        loadFilesystem: async () => new Map((await getAllFiles(srcFsId)).map(f => [f.path, f.content])),
      })
      return
    }
    const fsId = activeFilesystemId
    const editorPath = openFilePath
    const editorText = codeText
    const hidden = new Set(isBookEditMode ? [] : challengeHiddenPaths)
    let filePath = editorPath ?? `/${codeFileName}`
    let fileText = editorText
    let fileUnavailable: string | undefined
    if (opts.path && opts.path !== editorPath) {
      const entry = await getEntryByPath(fsId, opts.path)
      filePath = opts.path
      const content = entry?.content ?? new ArrayBuffer(0)
      if (!isTextContent(content)) fileUnavailable = 'This file is not text, so it cannot be shared on its own.'
      fileText = fileUnavailable ? '' : new TextDecoder().decode(content)
    }
    if (isParsonsChallenge && !opts.path) {
      fileUnavailable = 'A Parsons puzzle has no file of its own to share — its pieces come from the answer.'
    } else if (!fileUnavailable && !fileText.trim()) {
      fileUnavailable = 'This file is empty.'
    }
    const fsName = (await listFilesystems()).find(f => f.id === fsId)?.name ?? fsId
    const filesystemLabel = fsName.startsWith(BOOK_FS_PREFIX) ? getBookFsDisplayName(fsName)
      : /^https?:\/\//i.test(fsName)
        ? decodeURIComponent(fsName.replace(/[?#].*$/, '').split('/').filter(Boolean).pop() ?? fsName)
        : fsName
    const inBookActivity = !!bookNavState?.activeChallengeId
    // The exercise file of an online book carries the book with it, so whoever
    // opens the link can open the code inside that book.
    let bookContext: SharedBookContext | null = null
    if (inBookActivity && bookNavState && activeBookChallenge && filePath === editorPath) {
      const url = await resolveBookShareSource(bookNavState.rootUrl).catch(() => null)
      if (url) {
        bookContext = {
          url,
          simple: isSimpleBookUrl(bookNavState.rootUrl),
          activity: activeBookChallenge.id,
          title: bookNavState.breadcrumb[0]?.name,
          activityTitle: activeBookChallenge.name,
        }
      }
    }
    setShareSource({
      bookContext,
      fileName: filePath.slice(filePath.lastIndexOf('/') + 1) || DEFAULT_CODE_FILENAME,
      filePath,
      fileText,
      fileUnavailable,
      filesystemLabel,
      filesystemUnavailable: inBookActivity
        ? 'In a learning book you can share the file you are working on, not the whole activity.'
        : undefined,
      inBookActivity,
      initialScope: opts.scope ?? (opts.path ? 'file' : undefined),
      selection: opts.selection,
      loadFilesystem: async () => {
        const files = new Map<string, ArrayBuffer>()
        for (const file of await getAllFiles(fsId)) {
          if (!hidden.has(file.path)) files.set(file.path, file.content)
        }
        // What the student sees in the editor, saved or not.
        if (editorPath) files.set(editorPath, new TextEncoder().encode(editorText).buffer as ArrayBuffer)
        return files
      },
    })
  }

  /** Ask for a new filesystem's name, refusing one that is empty, reserved or taken. */
  const promptNewFilesystemName = async (suggestion: string, title = 'Name the new filesystem'): Promise<string | null> => {
    const names = (await listFilesystems()).map(f => f.name)
    const name = await dialogs.prompt({
      title,
      message: 'What should it be called?',
      defaultValue: uniqueFilesystemName(suggestion, names),
      confirmLabel: 'Create',
      validate: value => validateFilesystemName(value, names),
    })
    return name === null ? null : name.trim()
  }

  /** Switch the editor to a filesystem that has just been filled, and open a file in it. */
  const showFilesystem = async (fsId: string, openPath: string | null, status: string): Promise<string | null> => {
    if (!handleFilesystemForcedChange(fsId)) return 'Could not switch to the shared code.'
    setVfsReloadTrigger(t => t + 1)
    revealFilesystemPanel()
    await autoOpenFile(fsId, openPath ?? '/main.py')
    setCodeStatus(status)
    return null
  }

  /** The file to open first among shared files: main.py, else the first .py, else the first. */
  const firstSharedFile = (paths: string[]) =>
    paths.length === 0 || paths.includes('/main.py') ? '/main.py' : paths.find(p => p.endsWith('.py')) ?? paths[0]

  /**
   * Reset a filesystem connected to an online address back to what is there
   * now, after a warning. Returns false when nothing changed.
   */
  const resetFilesystemToSource = async (fs: VFSFilesystem, fetched?: Map<string, ArrayBuffer>): Promise<boolean> => {
    const source = fs.source
    if (!source) return false
    let files = fetched
    if (!files) {
      try {
        files = (await fetchSharedFiles(source.url, { name: source.name })).files
      } catch (e) {
        setCodeStatus(`Could not reach the online version: ${e instanceof Error ? e.message : String(e)}`)
        return false
      }
    }
    const confirmed = await dialogs.confirm({
      title: 'Reset to the online version?',
      message: `Everything in “${filesystemLabel(fs)}” will be replaced by the online version.`,
      detail: 'Changes you have made here will be lost.',
      confirmLabel: 'Reset',
      danger: true,
    })
    if (!confirmed) return false
    await replaceFilesystemContents(fs.id, files)
    await updateFilesystemMeta(fs.id, { source: { ...source, digest: sharedFilesDigest(files) } })
    if (fs.id === activeFilesystemId) {
      savedCodeRef.current = ''
      setIsUnsaved(false)
      await showFilesystem(fs.id, firstSharedFile([...files.keys()]), 'Reset to the online version.')
    }
    setVfsReloadTrigger(t => t + 1)
    return true
  }

  /** The File System panel's refresh icon. */
  const handleResetToSource = async () => {
    if (!canSwitchCodeSource()) return
    if (bookNavState?.activeChallengeId && activeBookChallenge) {
      // Inside a book activity the "online version" is the book's own.
      const confirmed = await dialogs.confirm({
        title: 'Reset this activity?',
        message: `“${activeBookChallenge.name}” goes back to the book's version.`,
        detail: 'Changes you have made to it will be lost.',
        confirmLabel: 'Reset',
        danger: true,
      })
      if (confirmed) await handleEnterChallenge(bookNavState.currentBookUrl, bookNavState.rootUrl, activeBookChallenge, true)
      return
    }
    const fs = await getFilesystem(activeFilesystemId)
    if (fs?.source) await resetFilesystemToSource(fs)
  }

  /**
   * Open code kept at an online address (`?filesystem=`). The copy stays
   * connected to the address: the first visit makes it, a later one asks
   * whether to resume it or reset it to what is online now.
   * Returns why it could not open, or null once something is on screen.
   */
  const openSharedFilesystemUrl = async (
    url: string, name?: string, prefetched?: Map<string, ArrayBuffer>,
  ): Promise<string | null> => {
    const all = await listFilesystems()
    const existing = all.find(f => f.source?.url === url) ?? all.find(f => f.name === url && !f.source)
    let fetched: Map<string, ArrayBuffer> | null = prefetched ?? null
    let fetchError = ''
    if (!fetched) try {
      fetched = (await fetchSharedFiles(url, { name })).files
    } catch (e) {
      fetchError = e instanceof Error ? e.message : String(e)
    }

    if (!existing) {
      if (!fetched) return `Could not open the shared code: ${fetchError}`
      const label = uniqueFilesystemName(name ?? addressLabel(url), all.map(f => f.name))
      const fsId = await createFilesystemFromFiles(label, fetched, {
        source: { url, name, digest: sharedFilesDigest(fetched) },
      })
      return showFilesystem(fsId, firstSharedFile([...fetched.keys()]),
        `Opened “${label}”. It is your own copy, connected to where it was shared from.`)
    }

    if (!fetched) {
      return showFilesystem(existing.id, '/main.py',
        `Could not reach the shared code (${fetchError}) — opened your saved copy instead.`)
    }

    const digest = sharedFilesDigest(fetched)
    const record: VFSFilesystem = existing.source ? existing : { ...existing, source: { url, name, digest } }
    if (!existing.source) await updateFilesystemMeta(existing.id, { source: record.source })
    const changed = !!existing.source && existing.source.digest !== digest
    const choice = await dialogs.choose({
      title: 'You have opened this before',
      message: `You already have a copy of this in “${filesystemLabel(existing)}”.`,
      detail: changed ? 'The online version has changed since you last loaded it.' : undefined,
      buttons: [
        { label: 'Reset to the online version', value: 'reset', tone: 'danger' },
        { label: 'Resume my copy', value: 'resume', tone: 'primary' },
      ],
    })
    if (choice === 'reset' && await resetFilesystemToSource(record, fetched)) {
      return showFilesystem(existing.id, firstSharedFile([...fetched.keys()]), 'Reset to the online version.')
    }
    const paths = (await getAllFiles(existing.id)).map(f => f.path)
    return showFilesystem(existing.id, firstSharedFile(paths), `Opened your copy of “${filesystemLabel(existing)}”.`)
  }

  /** Make this tab's temporary filesystem, replacing the one it had. */
  const createTemporaryFilesystem = async (label: string, files: Map<string, ArrayBuffer>): Promise<string> => {
    const session = currentSession()
    for (const fs of await listFilesystems()) {
      if (fs.temporary?.session === session) await deleteFilesystem(fs.id)
    }
    return createFilesystemFromFiles(label, files, { temporary: { session } })
  }

  /**
   * Open shared code inside the learning book it came from: open the book, put
   * the code in the activity's file, and enter the activity. The recipient's
   * own work on that activity is replaced only after they agree.
   */
  const openSharedCodeInBook = async (book: SharedBookContext, files: Map<string, ArrayBuffer>): Promise<string | null> => {
    const code = [...files.values()][0]
    if (!code) return 'The shared code holds no file.'
    const rootUrl = await openResourceUrl(book.url, { simple: book.simple })
    if (!rootUrl) return 'Could not open the learning book the code belongs to.'
    const target = await findBookTargetById(rootUrl, book.activity).catch(() => null)
    if (!target || target.kind !== 'challenge' || !target.challenge) {
      return 'The book is open, but it no longer has the activity the code was shared from.'
    }
    const hasOwnWork = (await listFilesystems()).some(f => isChallengeFsName(f.name, book.activity))
    if (hasOwnWork) {
      const replace = await dialogs.confirm({
        title: 'Replace your work?',
        message: `You have already worked on “${target.challenge.name}”.`,
        detail: 'Putting the shared code there replaces what you have in that activity.',
        confirmLabel: 'Replace it',
        cancelLabel: 'Keep mine',
        danger: true,
      })
      if (!replace) {
        await handleOpenBookTarget(rootUrl, book.activity)
        return null
      }
    }
    const { fsId, pyFilename } = await getOrCreateChallengeFs(target.bookUrl, rootUrl, target.challenge)
    await writeFile(fsId, `/${pyFilename}`, code)
    await handleOpenBookTarget(rootUrl, book.activity)
    setCodeStatus(`Opened the shared code in “${target.challenge.name}”.`)
    return null
  }

  /**
   * A link that holds a whole learning book (shared by its author in edit
   * mode): open it as a book, from a temporary copy or a saved one.
   */
  const openEmbeddedBook = async (files: Map<string, ArrayBuffer>): Promise<{ opened: boolean; problem?: string }> => {
    let title = 'a learning book'
    try {
      const manifest = JSON.parse(new TextDecoder().decode(files.get('/book.json'))) as BookManifest
      if (manifest.name) title = `the learning book “${manifest.name}”`
    } catch { /* the book itself will say what is wrong */ }
    const choice = await dialogs.choose({
      title: 'Open shared code',
      message: `Someone has shared ${title} with you.`,
      detail: 'Open it for now — it is lost when you close this tab — or save a copy of its files to keep.',
      buttons: [
        { label: 'Cancel', value: 'cancel', tone: 'neutral' },
        { label: 'Save a copy of its files', value: 'new', tone: 'neutral' },
        { label: 'Open the learning book', value: 'temporary', tone: 'primary' },
      ],
    })
    let fsId: string
    if (choice === 'new') {
      const name = await promptNewFilesystemName(title.replace(/^the learning book “|”$|^a learning book$/g, '') || 'Shared book')
      if (!name) return { opened: false }
      fsId = await createFilesystemFromFiles(name, files)
    } else if (choice === 'temporary') {
      fsId = await createTemporaryFilesystem('Shared book', files)
    } else {
      return { opened: false }
    }
    setVfsReloadTrigger(t => t + 1)
    const opened = await handleBookOpen(`vfs://fs:${fsId}/book.json`)
    revealFilesystemPanel()
    return opened ? { opened: true } : { opened: false, problem: 'The shared learning book could not be opened.' }
  }

  /** The book option in a shared-code question, when the link carries a book. */
  const bookChoice = (book: SharedBookContext | undefined | null) => book
    ? [{ label: `Open it in the learning book${book.title ? ` “${book.title}”` : ''}`, value: 'book', tone: 'primary' as const }]
    : []

  /**
   * Open code carried inside a `#share=` link. Nothing is remembered about the
   * link: each visit asks whether to keep it as a new filesystem or to work on
   * it in a temporary one.
   */
  const openEmbeddedShare = async (encoded: string): Promise<{ opened: boolean; problem?: string }> => {
    let payload
    try {
      payload = await decodeSharePayload(encoded)
    } catch (e) {
      return { opened: false, problem: `Could not open the shared code: ${e instanceof Error ? e.message : String(e)}` }
    }
    const files = payloadFileMap(payload)
    if (payload.isBook && files.has('/book.json')) return openEmbeddedBook(files)
    const openName = payload.open.slice(payload.open.lastIndexOf('/') + 1)
    const choice = await dialogs.choose({
      title: 'Open shared code',
      message: `Someone has shared ${describeSharedFiles(files)} with you.`,
      detail: 'Keep it as a new filesystem of your own, or try it in a temporary one that is lost when you close this tab.',
      buttons: [
        { label: 'Cancel', value: 'cancel', tone: 'neutral' },
        { label: 'Use a temporary filesystem', value: 'temporary', tone: 'neutral' },
        { label: 'Save as a new filesystem', value: 'new', tone: 'primary' },
        ...bookChoice(payload.book),
      ],
    })
    let fsId: string
    let status: string
    if (choice === 'book' && payload.book) {
      const problem = await openSharedCodeInBook(payload.book, files)
      return problem ? { opened: false, problem } : { opened: true }
    }
    if (choice === 'new') {
      const name = await promptNewFilesystemName(openName.replace(/\.py$/i, '') || 'Shared code')
      if (!name) return { opened: false }
      fsId = await createFilesystemFromFiles(name, files)
      status = `Saved the shared code as “${name}”.`
    } else if (choice === 'temporary') {
      fsId = await createTemporaryFilesystem(openName || 'shared code', files)
      status = 'Opened the shared code in a temporary filesystem.'
    } else {
      return { opened: false }
    }
    const problem = await showFilesystem(fsId, payload.open, status)
    return problem ? { opened: false, problem } : { opened: true }
  }

  /** The temporary bar's Keep button: give the filesystem a name and keep it. */
  const keepTemporaryFilesystem = async () => {
    const fs = await getFilesystem(activeFilesystemId)
    if (!fs?.temporary) return
    const name = await promptNewFilesystemName(fs.name.replace(/\.py$/i, ''), 'Keep as a new filesystem')
    if (!name) return
    await updateFilesystemMeta(fs.id, { name, temporary: undefined })
    setVfsReloadTrigger(t => t + 1)
    setCodeStatus(`Kept as “${name}”.`)
  }

  // A `#share=` link pasted into a tab that is already open changes only the
  // fragment, which reloads nothing — so it is listened for.
  const shareHashHandlerRef = useRef<() => void>(() => {})
  shareHashHandlerRef.current = () => {
    const encoded = readShareFragment(window.location.hash)
    if (!encoded || !canSwitchCodeSource()) return
    void (async () => {
      if (!(await settleUnsavedBeforeSwitch('Open shared code'))) return
      const { problem } = await openEmbeddedShare(encoded)
      if (problem) setCodeStatus(problem)
    })()
  }
  useEffect(() => {
    const onHashChange = () => shareHashHandlerRef.current()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  /**
   * Import a folder or ZIP from disk. Returns the filesystem it landed in, or
   * null when it was a full learning book (opened straight away) or the import
   * was declined — so a caller can go on to read it as a simple learning book.
   */
  const importLocalFiles = async (fileMap: Map<string, ArrayBuffer>, sourceName: string): Promise<string | null> => {
    if (!canSwitchCodeSource()) return null
    hideTeacherToolsPanel()
    const bookJsonBuf = fileMap.get('book.json')
    if (bookJsonBuf) {
      // Never displaces a book being written in this browser under the same name.
      const stagingFsId = await bookEdit.claimBookSourceFs(sourceName, false)
      await importFileMapToFs(stagingFsId, fileMap, true)
      await handleBookOpen(`vfs://fs:${stagingFsId}/book.json`)
      return null
    } else {
      const fsList = await listFilesystems()
      const existing = fsList.find(f => f.name === sourceName)
      let fsId: string
      if (existing) {
        const choice = await dialogs.choose({
          title: 'Filesystem already exists',
          message: `A filesystem named "${sourceName}" already exists.`,
          detail: 'Reset replaces all its files. Merge keeps existing files and adds new ones.',
          buttons: [
            { label: 'Reset', value: 'reset', tone: 'danger' },
            { label: 'Merge', value: 'merge', tone: 'primary' },
            { label: 'Cancel', value: 'cancel', tone: 'neutral' },
          ],
        })
        if (choice === 'cancel' || choice === null) return null
        if (choice === 'reset') {
          await deleteFilesystem(existing.id)
          const { id } = await createFilesystem(sourceName)
          await importFileMapToFs(id, fileMap, true)
          fsId = id
        } else {
          await importFileMapToFs(existing.id, fileMap, false)
          fsId = existing.id
        }
      } else {
        const { id } = await createFilesystem(sourceName)
        await importFileMapToFs(id, fileMap, true)
        fsId = id
      }
      localFolderHandleRef.current = null
      setLocalFolderFsId(null)
      setVfsReloadTrigger(t => t + 1)
      if (!clearEditorForSwitch()) return null
      setActiveFilesystemId(fsId)
      setCurrentWorkingDir('/')
      revealFilesystemPanel()
      await autoOpenMainPy(fsId)
      return fsId
    }
  }

  /**
   * Read a filesystem that has just been imported from disk as a simple
   * learning book — a flat folder of `.py` exercises with no `book.json`. Useful
   * for checking a folder reads correctly before publishing it and handing out
   * the link.
   */
  const openSimpleBookFromFilesystem = async (fsId: string) => {
    const rootUrl = simpleBookRootUrl(`vfs://fs:${fsId}`)
    invalidateSimpleBook(rootUrl)
    await handleBookOpen(rootUrl)
  }

  /** A local ZIP or folder with numbered exercises and no book.json is a simple learning book. */
  const holdsSimpleBook = (fileMap: Map<string, ArrayBuffer>) =>
    !fileMap.has('book.json') && !fileMap.has('/book.json') && (fileMap.has('01.py') || fileMap.has('/01.py'))

  const handleLocalFileImport = async (fileMap: Map<string, ArrayBuffer>, sourceName: string) => {
    if (!canSwitchCodeSource()) return
    try {
      const fsId = await importLocalFiles(fileMap, sourceName)
      if (fsId && holdsSimpleBook(fileMap)) await openSimpleBookFromFilesystem(fsId)
    }
    catch (e) { setCodeStatus(`Import failed: ${e instanceof Error ? e.message : String(e)}`) }
  }

  const handleFolderConnect = async (handle: FileSystemDirectoryHandle) => {
    try {
      const perm = await handle.requestPermission({ mode: 'readwrite' })
      if (perm !== 'granted') { setCodeStatus('Folder permission denied.'); return }
      const fileMap = await readDirectoryToMap(handle)
      const fsId = await importLocalFiles(fileMap, handle.name)
      // A book.json import has opened the book itself and left no plain
      // filesystem to keep in sync with the folder.
      if (!fsId) return
      localFolderHandleRef.current = handle
      setLocalFolderFsId(fsId)
      setDiskDeleteWarnDismissed(false)
      setCodeStatus(`Connected to local folder "${handle.name}" — changes now save back to disk.`)
      if (holdsSimpleBook(fileMap)) await openSimpleBookFromFilesystem(fsId)
    } catch (e) { setCodeStatus(`Folder connect failed: ${e instanceof Error ? e.message : String(e)}`) }
  }

  /**
   * The one full teardown of both runtimes.
   *
   * Everywhere else Pyodide is deliberately kept alive — the main thread caches
   * it and the trace worker is recycled after a clean run — so this is what a
   * student reaches for when the environment itself looks wrong. It has to
   * throw away the parked worker *and* any worker mid-run, or the next Debug
   * would just pick the same runtime back up.
   */
  const resetPyodideRuntimes = (announce: boolean) => {
    traceWorkerStartGuardRef.current.cancel()
    if (isRunning && activeRuntime === 'main-thread') {
      mainThreadAbandonedRef.current = true
      mainThreadRunIdRef.current++
      setIsRunning(false)
      setActiveRuntime('')
      // A program suspended in input() is abandoned with the Pyodide that holds
      // it; it is never resumed, so it must not keep the input prompt open.
      mainThreadInputResolveRef.current = null
      setInputRequest(null)
      setInputValue('')
    }
    resetMainThreadPyodide()
    endWorkerTkinter()
    tkRendererRef.current?.end()
    if (workerRef.current) {
      workerRef.current.terminate()
      workerRef.current = null
      disposeTraceChannel()
      setIsRunning(false)
      setActiveRuntime('')
      setInputRequest(null)
      setInputValue('')
      workerRunModeRef.current = 'debug'
      workerStartModeRef.current = 'debug'
    }
    prewarmedTraceWorkerRef.current?.terminate()
    prewarmedTraceWorkerRef.current = null
    if (selectedRuntime === 'trace-worker') prepareTraceWorker()
    else void loadMainThreadPyodide().catch(() => { /* reported by the next run */ })
    setMainThreadStatus('Pyodide reset. Ready.')
    if (announce) appendOutput('\n[INFO] Pyodide environment reset. Files are preserved.')
  }
  const handlePyodideReset = () => resetPyodideRuntimes(true)

  /**
   * A run's Pyodide has died (utils/pyodideCrash.ts): do what the student
   * would otherwise have to find in the menu — Reset Pyodide — and run the
   * program again, once. A retry that crashes too is reset but not retried, so
   * a program that crashes Pyodide by itself cannot loop.
   *
   * Called from a run's own ending, whose closure still sees the run as
   * active, so the work waits until React has committed the run's end; a run
   * started in the meantime (the student pressing Run again) cancels it.
   */
  const scheduleCrashRecovery = (crashed: CrashedRun, wasRetry: boolean, error: string) => {
    const token = ++crashRecoveryTokenRef.current
    const deadline = Date.now() + 5000
    const attempt = () => {
      if (token !== crashRecoveryTokenRef.current) return
      if (isRunningRef.current || workerRef.current) {
        if (Date.now() < deadline) window.setTimeout(attempt, 50)
        return
      }
      pyodideCrashRecoveryRef.current(crashed, wasRetry, error)
    }
    window.setTimeout(attempt, 0)
  }
  // Re-pointed every render, so the recovery sees committed state.
  pyodideCrashRecoveryRef.current = (crashed, wasRetry, error) => {
    resetPyodideRuntimes(false)
    if (wasRetry) {
      appendOutput(PYODIDE_CRASHED_AGAIN_NOTE)
      setCodeStatus('Pyodide crashed again after restarting.')
      return
    }
    const note = pyodideCrashRetryNote(error)
    crashRetryRunRef.current = true
    if (crashed.runtime === 'trace-worker') void startTraceWorker(crashed.mode, note)
    else void startMainThreadRun(crashed.note ? `${crashed.note}\n${note}` : note)
  }

  /** Put the tab on a rung, remembered for the rest of the tab's session. */
  const applyWorkerPlan = (plan: WorkerPlan, reason: string) => {
    workerPlanRef.current = plan
    setWorkerPlan({ plan, reason })
    rememberWorkerPlan({ plan, reason }, getBootVersion())
    // A parked worker belongs to the rung it was made for: one created before
    // the service worker took control of the page never hears from it.
    prewarmedTraceWorkerRef.current?.terminate()
    prewarmedTraceWorkerRef.current = null
  }

  /** The banner's "Try again": forget the fallback and start from the best rung. */
  const retryTraceWorker = () => {
    rememberWorkerPlan(null, getBootVersion())
    workerFailuresRef.current = 0
    const fresh = detectWorkerPlan()
    workerPlanRef.current = fresh.plan
    setWorkerPlan(fresh)
    prepareTraceWorker()
  }

  /**
   * The trace worker failed in a way that is the browser's, not the program's
   * (utils/runtimeFallback.ts): step down a rung and run the program again
   * there, with a note saying what happened. Waits, like crash recovery, until
   * React has committed the failed run's end.
   */
  const scheduleWorkerFallback = (failed: TraceTransport, failure: WorkerFailure, reason: string, mode: WorkerRunMode) => {
    const token = ++crashRecoveryTokenRef.current
    const deadline = Date.now() + 5000
    const attempt = (kind: WorkerFailure, why: string) => {
      if (token !== crashRecoveryTokenRef.current) return
      if (isRunningRef.current || workerRef.current) {
        if (Date.now() < deadline) window.setTimeout(() => attempt(kind, why), 50)
        return
      }
      workerFallbackRef.current(failed, kind, why, mode)
    }
    if (failure !== 'boot') {
      window.setTimeout(() => attempt(failure, reason), 0)
      return
    }
    // The browser would not start the worker and would not say why. Asking for
    // the same script as the page is both the diagnosis — its status, type and
    // policy are in the note — and the cure, since the copy it yields is what
    // the worker is started from next.
    void Promise.all([describeWorkerScript(TRACER_SCRIPT.url), switchToBlobBoot()]).then(([seen, problem]) => {
      const detail = `${reason} [${seen}; page isolated: ${window.crossOriginIsolated ? 'yes' : 'no'}]`
      attempt(problem ? 'start' : 'boot', problem ? `${detail} ${problem}` : detail)
    })
  }
  // Re-pointed every render, so the fallback sees committed state.
  workerFallbackRef.current = (failed, failure, reason, mode) => {
    const decision = decideFallback(failed, failure, {
      serviceWorkerSupported: serviceWorkerSyncSupported(),
      workerFailures: workerFailuresRef.current,
    })
    // Counted only when the worker itself is what sent the run elsewhere.
    if (decision.rerunOn === 'main-thread' && failure !== 'transport') workerFailuresRef.current++
    if (decision.plan !== workerPlanRef.current) applyWorkerPlan(decision.plan, reason)
    const note = fallbackNote(failed, decision, reason)
    if (decision.rerunOn === 'main-thread') {
      void startMainThreadRun(note)
      return
    }
    // Pyodide has already been reset and retried once to get here, so a crash
    // on the new transport goes straight on to the main thread.
    if (failure === 'crash') crashRetryRunRef.current = true
    void startTraceWorker(mode, note)
  }

  /** `note` is printed once the console has been cleared for the run. */
  const startTraceWorker = async (modeOverride?: WorkerRunMode, note?: string) => {
    const transport = workerPlanRef.current
    if (transport === 'none' || !hasCode || isRunningRef.current || workerRef.current) return
    const isCrashRetry = crashRetryRunRef.current
    crashRetryRunRef.current = false
    crashRecoveryTokenRef.current++
    const startGuard = traceWorkerStartGuardRef.current
    const startClaim = startGuard.begin({ ...traceWorkerSourceRef.current })
    if (!startClaim) return
    const abortStart = (message: string) => {
      startGuard.finish(startClaim)
      setCodeStatus(message)
    }
    const startIsCurrent = () => startGuard.isCurrent(
      startClaim,
      traceWorkerSourceRef.current,
      sameTraceWorkerStartSource,
    )
    const choice = modeOverride ?? runModeChoice
    let vfsFiles: Awaited<ReturnType<typeof getAllFiles>>
    let workerTkFiles: Record<string, string> | null = null
    try {
      returnToTraceTableAfterInputRef.current = false
      // Auto-refocus the Console when a run starts from the Tests tab.
      if (consoleTab === 'tests') setConsoleTab('console')
      fixedInputsQueueRef.current = appSettings.useFixedInputs
        ? fixedInputsText.split('\n').filter(l => l.length > 0)
        : []
      // On every run, re-consume fixed inputs from the top and show the console (not the Inputs tab).
      setConsoleTab('console')
      setCodeStatus('Preparing trace-worker runtime...')

      // Held requests need the service worker in control of the page before
      // the worker is created. Not having it is that transport failing.
      const serviceWorkerProblem = transport === 'xhr' ? await ensureSyncServiceWorker() : null
      if (serviceWorkerProblem) {
        abortStart('The step-by-step runner could not start.')
        scheduleWorkerFallback('xhr', 'transport', serviceWorkerProblem, choice)
        return
      }

      const saved = await saveCurrentToVFS()
      if (!startIsCurrent()) {
        abortStart('Runtime start cancelled because the code source changed while preparing it.')
        return
      }
      if (!saved) {
        abortStart('Runtime start cancelled because the current file could not be saved.')
        return
      }
      vfsFiles = await getAllFiles(startClaim.source.filesystemId)
      if (!startIsCurrent()) {
        abortStart('Runtime start cancelled because the code source changed while preparing it.')
        return
      }
      // The Python turtle draws through Coder's tkinter from the worker, whose
      // first message carries the package: fetched now, while waiting is allowed.
      const source = startClaim.source
      const reached = programPythonFiles(source.code, source.sourcePath, vfsFiles, source.workingDirectory)
      const pythonTurtle = detectTurtle(source.code, reached) && effectiveTurtleMode(source.code) === 'cpython'
      if (pythonTurtle || (TK_IN_WORKER && detectTkinter(source.code, reached))) {
        workerTkFiles = await loadCoderTkFiles({ turtle: pythonTurtle })
        if (!startIsCurrent()) {
          abortStart('Runtime start cancelled because the code source changed while preparing it.')
          return
        }
      }
    } catch (error) {
      abortStart(`Worker runtime could not be prepared: ${error instanceof Error ? error.message : String(error)}`)
      return
    }

    const capturedFsId = startClaim.source.filesystemId
    const capturedCwd = startClaim.source.workingDirectory
    const capturedSourcePath = startClaim.source.sourcePath
    const capturedCode = startClaim.source.code
    // No await occurs between here and assigning workerRef, so releasing the
    // preparation claim cannot expose a source-switch window to another event.
    startGuard.finish(startClaim)
    // Checked across every module the program can import, not just the open
    // file: a challenge can keep its drawing in a module the editor is not
    // showing. Not across every file, though — a sibling file that plots must
    // not make Hello, World! load matplotlib.
    const programFiles = programPythonFiles(capturedCode, capturedSourcePath, vfsFiles, capturedCwd)
    // tkinter draws its windows into this page, so it cannot run in the worker
    // at all. The open file may not import it itself (a GUI in gui.py), which
    // is why the runtime was not already locked to the main thread.
    const turtleMode = detectTurtle(capturedCode, programFiles) ? effectiveTurtleMode(capturedCode) : null
    // CPython's turtle drawing from the worker, through Coder's tkinter (and
    // any tkinter the same program uses along with it).
    const turtleInWorker = turtleMode === 'cpython' && workerTkFiles !== null
    const turtleOnPage = turtleMode === 'pyo-js-turtle'
    // A tkinter program draws from the worker too, as the turtle does.
    const tkinterInWorker = !turtleInWorker && TK_IN_WORKER && workerTkFiles !== null && detectTkinter(capturedCode, programFiles)
    const tkInWorker = turtleInWorker || tkinterInWorker
    if (turtleOnPage || (!tkInWorker && detectTkinter(capturedCode, programFiles))) {
      crashRetryRunRef.current = isCrashRetry
      const pageLibrary = turtleOnPage ? 'turtle' : detectP5(capturedCode, programFiles) ? 'p5' : 'tkinter'
      const pageNote = `[INFO] This program uses ${pageLibrary}, which runs on the main thread: it runs normally, without stepping or the variable inspector.`
      void startMainThreadRun(note ? `${pageNote}
${note}` : pageNote)
      return
    }
    const traceTableSessionId = choice === 'trace'
      ? `trace-${Date.now()}-${Math.random().toString(36).slice(2)}`
      : ''

    if (traceTableSessionId) {
      resetTraceTablePreferencesForNewSession({ path: capturedSourcePath, filesystemId: capturedFsId })
      storeTraceSession(createTraceSession({
        id: traceTableSessionId,
        source: { path: capturedSourcePath, filesystemId: capturedFsId },
        eventLimit: TRACE_TABLE_EVENT_LIMIT,
      }))
      setConsoleTab('trace-table')
    }

    const hasTurtleForMode = codeUsesTurtle(capturedCode)
    const spongeLibs = detectSpongeLibs(capturedCode, programFiles)
    const usesStdctxForRun = spongeLibs.usesStdctx
    const usesSpongeLibsForRun = spongeLibs.usesStdctx || spongeLibs.usesStdaud
    const plottingLibsForRun = detectPlottingLibs(capturedCode, programFiles)
    const usesMatplotlibForRun = plottingLibsForRun.matplotlib
    const micropipPackagesForRun = micropipPackagesFor(plottingLibsForRun)
    const isSvgTurtleRun = (choice === 'run') && hasTurtleForMode && effectiveTurtleMode(capturedCode) === 'basthon-svg'

    workerRunModeRef.current = choice
    workerStartModeRef.current = choice
    // A run needs its console, so the full-screen editor gives way.
    setIsEditorFullScreen(false)
    // Stepping is done in the code; a plain run is watched in the console.
    setGroupTab(choice === 'run' ? 'console' : 'editor')
    // Capture runs stay in the editor (no fullscreen console) so the teacher can
    // immediately review the captured test.
    if (choice === 'run' && !captureRunRef.current) {
      enterRunPresentationMode(isSvgTurtleRun ? 'turtle-svg' : 'console')
    } else if (runViewHeldRef.current) {
      // Debugging from a held run view needs the editor back.
      restoreRunPresentationMode({ release: true })
    }

    resetExecutionState()
    resetTurtleHistory()
    endWorkerTkinter()
    if (note) appendOutput(note)
    // Say so when key handlers overrode the turtle preference, rather than
    // quietly using a turtle the student did not pick.
    if (turtleInWorker && appSettings.turtleMode === 'basthon-svg') {
      appendOutput('[INFO] This program responds to key presses, which the SVG turtle cannot do, so it is running with the Python turtle.')
    }
    if (usesSpongeLibsForRun) resetStdaud()
    if (usesStdctxForRun) beginStdctxRun()
    setIsRunning(true); setActiveRuntime('trace-worker')
    setCodeStatus(
      choice === 'run' ? 'Worker runtime starting...' :
      choice === 'debug' ? 'Debug runtime starting...' :
      'Trace runtime starting...'
    )
    setMainThreadStatus(choice === 'debug' ? 'Debug worker runtime is active.' : 'Trace-worker runtime is active.')

    let worker: Worker
    let channel: TraceChannel
    try {
      channel = transport === 'xhr'
        ? createXhrChannel()
        : createSabChannel(usesSpongeLibsForRun ? STDCTX_KEY_BUFFER_SIZE : null)
      traceChannelRef.current = channel

      // Claim the background-warmed worker when available. If the user clicked
      // before warm-up completed, the queued init message simply shares the same
      // Pyodide-loading promise inside the worker.
      worker = prewarmedTraceWorkerRef.current ?? startAppWorker(TRACER_SCRIPT)
      prewarmedTraceWorkerRef.current = null
      workerRef.current = worker
      startGuard.finish(startClaim)
      if (tkInWorker) {
        // The window is made asynchronously (it waits for the Display pane);
        // the bridge holds whatever the worker sends before it is ready.
        const bridge = new TkWorkerBridge(channel, ops => { if (ops.length > 2) displayUpdated() })
        tkBridgeRef.current = bridge
        void beginTkinterRun(() => bridge.eventQueued(), choice !== 'run').then(renderer => {
          if (tkBridgeRef.current === bridge) bridge.attach(renderer)
        }).catch(error => {
          appendOutput(`\n[INFO] The turtle window could not be shown: ${error instanceof Error ? error.message : String(error)}`)
        })
      }
    } catch (error) {
      startGuard.finish(startClaim)
      disposeTraceChannel()
      setIsRunning(false); setActiveRuntime('')
      workerRunModeRef.current = 'debug'
      workerStartModeRef.current = 'debug'
      if (traceTableSessionId) finishTraceSession('error', String(error))
      setCodeStatus(`Worker runtime failed to start: ${error instanceof Error ? error.message : String(error)}`)
      restoreRunPresentationMode()
      scheduleWorkerFallback(transport, 'transport', String(error), choice)
      return
    }

    /**
     * Let go of the worker at the end of a run.
     *
     * `recycle` keeps it (and its compiled Pyodide) for the next run — only
     * safe once the worker has posted a terminal `done`/`error`, which proves
     * its Python has unwound and it is back in its own event loop, ready to
     * clear the run's state on the next `init`. Every other ending — a forced
     * stop, a wedged or errored worker, a trace that hit the event limit and
     * deliberately parked itself for good — must terminate instead.
     */
    const releaseWorker = (recycle = false) => {
      traceWorkerStartGuardRef.current.cancel()
      if (traceStopTimeoutRef.current !== null) window.clearTimeout(traceStopTimeoutRef.current)
      traceStopTimeoutRef.current = null
      traceStopAckHandlerRef.current = null
      if (workerRef.current === worker) workerRef.current = null
      if (traceChannelRef.current === channel) traceChannelRef.current = null
      endWorkerTkinter()
      channel.dispose()
      if (recycle && holdIdleTraceWorker(worker)) return
      worker.terminate()
      window.setTimeout(prepareTraceWorker, 0)
    }

    traceStopAckHandlerRef.current = (ack) => {
      if (workerRef.current !== worker) return
      const current = traceSessionRef.current
      if (current?.id === traceTableSessionId) {
        if (ack) storeTraceSession(finalizeTraceWorkerStop(current, ack))
        else storeTraceSession({
          ...current,
          status: 'error',
          error: 'Trace table stop timed out before the final recording batch was acknowledged.',
          truncated: true,
          endedAt: Date.now(),
        })
      }
      setInputRequest(null); setInputValue(''); setIsRunning(false); setActiveRuntime('')
      setCodeStatus(ack ? 'Worker runtime stopped.' : 'Worker stopped without a complete trace table.')
      workerRunModeRef.current = 'debug'
      workerStartModeRef.current = 'debug'
      releaseWorker()
    }

    worker.onmessage = (e: MessageEvent) => {
      workersHeardRef.current.add(worker)
      if (workerRef.current !== worker) return
      const data = e.data
      // What the worker is about to block on, noted before anything answers it.
      // (A `trace` with no turn number only reports state: nothing is waiting.)
      if ((data.type === 'trace' || data.type === 'input') && typeof data.seq === 'number') channel.workerWaiting(data.type, data.seq)
      if (data.type === 'tk_ops') {
        tkBridgeRef.current?.ops(Number(data.seq) || 0, String(data.ops ?? '[]'))
      } else if (data.type === 'tk_request') {
        channel.workerWaiting('reply', Number(data.seq) || 0)
        tkBridgeRef.current?.request(String(data.body ?? '{}'))
      } else if (data.type === 'sync-probe') {
        // The handshake a run starts with: answering it is the whole test.
        channel.workerWaiting('probe', Number(data.seq) || 0)
        channel.answerProbe()
      } else if (data.type === 'started') {
        workerProvenRef.current = true
        workerFailuresRef.current = 0
      } else if (data.type === 'trace-table-batch') {
        const current = traceSessionRef.current
        if (!current || data.sessionId !== current.id) return
        try {
          const normalized = adaptTraceWorkerBatch(current, data as TraceWorkerBatchMessage, capturedSourcePath)
          const merged = mergeTraceBatch(current, normalized)
          storeTraceSession(maybeAppendTraceCheckpoint(merged))
        } catch (error) {
          finishTraceSession('error', `Trace table recording failed: ${String(error)}`)
        }
      } else if (data.type === 'trace-table-limit-reached') {
        const limitReached = data as TraceWorkerLimitReachedMessage
        const current = traceSessionRef.current
        if (current?.id === limitReached.sessionId) {
          storeTraceSession(finalizeTraceWorkerLimitReached(current, limitReached))
          setCodeStatus(`Trace event limit of ${limitReached.eventLimit.toLocaleString()} reached; execution stopped.`)
        }
      } else if (data.type === 'trace-table-end') {
        const ended = data as TraceWorkerEndMessage
        const current = traceSessionRef.current
        if (current?.id === ended.sessionId) storeTraceSession(finalizeTraceWorkerEnd(current, ended))
      } else if (data.type === 'trace-table-stop-ack') {
        traceStopAckHandlerRef.current?.(data as TraceWorkerStopAckMessage)
      } else if (data.type === 'trace') {
        if (data.turtleSvg) { setTurtleSvg(data.turtleSvg); showTurtleSvg(data.turtleSvg) }
        const mode = workerRunModeRef.current
        if (mode === 'run') {
          sendTraceCommand(TRACE_CMD_CONTINUE)
        } else if (mode === 'debug') {
          // The worker only reports isBreakpoint when an enabled breakpoint's
          // condition (if any) held, so trust its verdict rather than re-checking.
          if (data.isBreakpoint) {
            workerRunModeRef.current = 'trace'
            setGroupTab('editor')
            setCurrentLine(data.line); setCurrentFunc(data.func); setCurrentClass(data.cls || '')
            if (data.state && data.state !== '{}') {
              try { setSimState(JSON.parse(data.state)) } catch { /* ignore */ }
            }
            if (data.watchValues) setWatchValues(data.watchValues as Record<string, InspectorNode>)
          } else {
            sendTraceCommand(TRACE_CMD_CONTINUE)
          }
        } else {
          setTraceSessionActivity('paused')
          setCurrentLine(data.line); setCurrentFunc(data.func); setCurrentClass(data.cls || '')
          if (data.state && data.state !== '{}') {
            try { setSimState(JSON.parse(data.state)) } catch { /* ignore */ }
          }
          if (data.watchValues) setWatchValues(data.watchValues as Record<string, InspectorNode>)
        }
      } else if (data.type === 'input') {
        setInputValue('')
        if (appSettings.useFixedInputs && fixedInputsQueueRef.current.length > 0) {
          const next = fixedInputsQueueRef.current.shift()!
          appendProgramOutput((data.prompt ?? '') + next)
          setTimeout(() => handleInputSubmit(next), 0)
        } else {
          const handoff = beginTraceInputTabHandoff(
            consoleTabRef.current,
            workerStartModeRef.current === 'trace',
          )
          returnToTraceTableAfterInputRef.current = handoff.returnToTraceTable
          if (handoff.nextTab !== consoleTabRef.current) setConsoleTab(handoff.nextTab)
          setInputRequest({ id: Date.now(), prompt: data.prompt ?? '' })
        }
      } else if (data.type === 'print') {
        appendProgramOutput(data.text)
      } else if (data.type === 'stderr') {
        appendProgramOutput('[stderr] ' + data.text)
      } else if (data.type === 'error') {
        if (data.files?.length) {
          void syncFilesFromPyodide(capturedFsId, data.files, readOnlyPaths).then(() => setVfsReloadTrigger(t => t + 1))
        }
        appendProgramOutput('\n[ERROR] ' + data.error)
        setInputRequest(null); setInputValue(''); setIsRunning(false); setActiveRuntime('')
        if (workerStartModeRef.current === 'trace' && traceSessionRef.current?.status !== 'error') {
          finishTraceSession('error', String(data.error))
        }
        setCodeStatus('Worker runtime failed.')
        restoreRunPresentationMode()
        workerRunModeRef.current = 'debug'
        workerStartModeRef.current = 'debug'
        // A reported Python error still means the worker unwound cleanly —
        // unless its Pyodide died, when recycling it would hand every later
        // run the same dead runtime.
        // The worker is reusable only when the failure was the program's.
        releaseWorker(!data.fatal && !data.failure)
        if (data.failure) {
          scheduleWorkerFallback(transport, data.failure as WorkerFailure, String(data.error), choice)
        } else if (data.fatal && isCrashRetry && !workerProvenRef.current) {
          // Dead again straight after a reset, in a tab where no worker run has
          // ever reached the program: this browser, not this program.
          scheduleWorkerFallback(transport, 'crash', String(data.error), choice)
        } else if (data.fatal) {
          scheduleCrashRecovery({ runtime: 'trace-worker', mode: choice }, isCrashRetry, String(data.error))
        }
      } else if (data.type === 'done') {
        if (data.files?.length) {
          void syncFilesFromPyodide(capturedFsId, data.files, readOnlyPaths).then(() => setVfsReloadTrigger(t => t + 1))
        }
        if (data.turtleSvg) { setTurtleSvg(data.turtleSvg); showTurtleSvg(data.turtleSvg) }
        const startedMode = workerStartModeRef.current
        const wasRunMode = startedMode === 'run'
        const traceLimitReached = startedMode === 'trace' && traceSessionRef.current?.status === 'limit-reached'
        const label = wasRunMode ? '[RUN FINISHED]' : startedMode === 'debug' ? '[DEBUG FINISHED]' : traceLimitReached ? '[TRACE LIMIT REACHED]' : '[TRACE FINISHED]'
        appendOutput(`\n${label}`)
        setInputRequest(null); setInputValue(''); setIsRunning(false); setActiveRuntime('')
        if (workerStartModeRef.current === 'trace') {
          const current = traceSessionRef.current
          if (current && (current.status === 'recording' || current.status === 'paused')) {
            finishTraceSession('error', 'Trace runtime ended without a trace-table completion summary.')
          }
        }
        // A "capture test case" run just finished: build a test from the recorded inputs.
        if (captureRunRef.current) {
          captureRunRef.current = false
          void finishCaptureTestCase([...captureInputsRef.current])
        }
        if (bookNavState && activeBookChallengeRef.current && !isBookEditMode) {
          const ch = activeBookChallengeRef.current
          const isExample = ch.isExample === 'True' || ch.isExample === true
          if (isExample) {
            persistCompletion(bookNavState.rootUrl, ch.id)
            setCompletedChallenges(getStoredCompletions())
          }
        }
        setCurrentLine(-1)
        setCodeStatus(
          wasRunMode ? 'Worker runtime finished.' :
          startedMode === 'debug' ? 'Debug runtime finished.' :
          traceLimitReached ? `Trace event limit of ${traceSessionRef.current?.retention?.eventLimit.toLocaleString() ?? TRACE_TABLE_EVENT_LIMIT.toLocaleString()} reached; execution stopped.` :
          'Trace runtime finished.'
        )
        restoreRunPresentationMode()
        workerRunModeRef.current = 'debug'
        workerStartModeRef.current = 'debug'
        // A trace that hit the event limit parks itself for good after
        // posting this, so that worker can never be reused.
        releaseWorker(!data.traceTableLimitReached)
      } else if (data.type === 'turtle_update') {
        const svg = data.svg || ''
        setTurtleSvg(svg)
        if (svg) { showTurtleSvg(svg) }
      } else if (data.type === 'stdctx_draw') {
        drawStdctxCommands(data.commands)
      } else if (data.type === 'stdaud') {
        handleStdaudCommand(data.command)
      } else if (data.type === 'matplotlib_figure') {
        addPlotImage(data.figure)
      } else if (data.type === 'plotly_figure') {
        addPlotHtml(data.figure)
      }
    }

    worker.onerror = (event: ErrorEvent) => {
      if (workerRef.current !== worker) return
      appendProgramOutput(`\n[ERROR] Worker failed to start: ${event.message || 'Unknown worker error'}`)
      setInputRequest(null); setInputValue(''); setIsRunning(false); setActiveRuntime('')
      setCodeStatus('Worker runtime failed.')
      if (workerStartModeRef.current === 'trace') finishTraceSession('error', event.message || 'Worker failed')
      restoreRunPresentationMode()
      workerRunModeRef.current = 'debug'
      workerStartModeRef.current = 'debug'
      // Silent, and started the ordinary way: worth starting from a copy
      // before anything about the rung is concluded.
      const failure: WorkerFailure = failedToBoot(worker) ? 'boot' : 'start'
      const startedFromCopy = workerStartsRef.current.get(worker) === 'blob' ? ' (started from a copy)' : ''
      releaseWorker()
      scheduleWorkerFallback(transport, failure, `Worker failed to start${startedFromCopy}: ${event.message || 'unknown worker error'}`, choice)
    }

    const svgTurtleBootstrap = hasTurtleForMode && effectiveTurtleMode(capturedCode) === 'basthon-svg' ? SVG_TURTLE_WORKER_SETUP : ''
    const initialBreakpoints = choice === 'run' ? [] : [...breakpointsRef.current.entries()]
      .filter(([, breakpoint]) => breakpoint.enabled)
      .map(([line, breakpoint]) => ({ line, condition: breakpoint.condition.trim() }))
    try {
      worker.postMessage({
        type: 'init',
        ...channel.initFields(),
        code: capturedCode,
        files: vfsFiles,
        cwd: capturedCwd,
        svgTurtleBootstrap,
        stdctxBootstrap: usesSpongeLibsForRun ? STDCTX_WORKER_BOOTSTRAP : '',
        matplotlibBootstrap: usesMatplotlibForRun ? MATPLOTLIB_BOOTSTRAP : '',
        matplotlibFlush: usesMatplotlibForRun ? MATPLOTLIB_FLUSH_CODE : '',
        plotlyBootstrap: plottingLibsForRun.plotly ? PLOTLY_BOOTSTRAP : '',
        extraPackages: pyodidePackagesFor(plottingLibsForRun),
        micropipInstall: micropipPackagesForRun.length ? micropipInstallCode(micropipPackagesForRun) : '',
        moduleSources: programFiles.map(file => new TextDecoder().decode(file.content)),
        tkBootstrap: tkInWorker ? TKINTER_WORKER_BOOTSTRAP : '',
        tkFiles: tkInWorker ? workerTkFiles : null,
        tkTurtle: turtleInWorker,
        tkAfterProgram: TKINTER_WORKER_AFTER_PROGRAM,
        tkShutdown: TKINTER_WORKER_SHUTDOWN,
        watches: watchesRef.current,
        breakpoints: initialBreakpoints,
        traceTableEnabled: choice === 'trace',
        traceTableSessionId,
        traceTableEventLimit: TRACE_TABLE_EVENT_LIMIT,
        pauseOnFirstLine: choice === 'trace',
      })
    } catch (error) {
      setInputRequest(null); setInputValue(''); setIsRunning(false); setActiveRuntime('')
      if (choice === 'trace') finishTraceSession('error', String(error))
      setCodeStatus(`Worker runtime failed to start: ${error instanceof Error ? error.message : String(error)}`)
      restoreRunPresentationMode()
      workerRunModeRef.current = 'debug'
      workerStartModeRef.current = 'debug'
      releaseWorker()
      // Shared memory that cannot be handed to the worker is that transport failing.
      scheduleWorkerFallback(transport, 'transport', String(error), choice)
    }
  }

  /** `note` is printed once the console has been cleared for the run. */
  const startMainThreadRun = async (note?: string) => {
    if (!hasCode) return
    const isCrashRetry = crashRetryRunRef.current
    crashRetryRunRef.current = false
    crashRecoveryTokenRef.current++
    await saveCurrentToVFS()
    const vfsFiles = await getAllFiles(activeFilesystemId)
    const capturedFsId = activeFilesystemId
    const capturedCwd = currentWorkingDir

    const runId = ++mainThreadRunIdRef.current
    mainThreadAbandonedRef.current = false
    const shouldRunPygame = codeUsesPygame(codeText)
    // Only what the program can import decides what it needs (see startTraceWorker).
    const programFiles = programPythonFiles(codeText, openFilePath ?? codeFileName, vfsFiles, capturedCwd)
    const shouldRunTurtle = !shouldRunPygame && detectTurtle(codeText, programFiles)
    const turtleMode = shouldRunTurtle ? effectiveTurtleMode(codeText) : null
    const shouldRunTurtleCanvas = turtleMode === 'pyo-js-turtle'
    const shouldRunTurtleSvg = turtleMode === 'basthon-svg'
    // CPython's own turtle.py, drawn by Coder's tkinter: a tkinter run in all
    // but name (the bootstrap is told it is turtle, see __coder_turtle__).
    const shouldRunTurtlePython = turtleMode === 'cpython'
    const spongeLibs = detectSpongeLibs(codeText, programFiles)
    const plottingLibs = detectPlottingLibs(codeText, programFiles)
    const shouldRunMatplotlib = plottingLibs.matplotlib
    const micropipPackages = micropipPackagesFor(plottingLibs)
    // A GUI kept in an imported module (gui.py) still needs the tkinter shim.
    const shouldRunTkinter = !shouldRunPygame
      && (shouldRunTurtlePython || (!shouldRunTurtle && detectTkinter(codeText, programFiles)))
    const shouldRunSpongeLibs = !shouldRunPygame && !shouldRunTurtle && !shouldRunTkinter
      && (spongeLibs.usesStdctx || spongeLibs.usesStdaud)
    const shouldRunStdctx = shouldRunSpongeLibs && spongeLibs.usesStdctx

    mainThreadStopRequestedRef.current = false
    mainThreadInputResolveRef.current = null
    mainThreadRecentOutputRef.current = ''
    // Fixed inputs are consumed from the top on every run, as in the worker.
    fixedInputsQueueRef.current = appSettings.useFixedInputs
      ? fixedInputsText.split('\n').filter(l => l.length > 0)
      : []
    const runUsesFixedInputs = appSettings.useFixedInputs
    // Show the console, not the Inputs tab, exactly as a worker run does.
    setConsoleTab('console')
    setIsEditorFullScreen(false)
    setGroupTab('console')
    enterRunPresentationMode(
      shouldRunPygame ? 'pygame'
      : shouldRunTurtleCanvas ? 'turtle-canvas'
      : shouldRunTurtleSvg ? 'turtle-svg'
      : shouldRunTkinter ? 'tkinter'
      : 'console',
    )

    resetExecutionState()
    resetTurtleHistory()
    if (note) appendOutput(note)
    if (shouldRunPygame || shouldRunTurtleCanvas) beginMainThreadCanvasRun()
    if (shouldRunSpongeLibs) resetStdaud()
    if (shouldRunStdctx) beginStdctxRun()
    setIsRunning(true); setActiveRuntime('main-thread')
    setCodeStatus('Main-thread runtime starting...')
    setMainThreadStatus(
      shouldRunPygame ? 'Loading Pyodide 0.29.3 and pygame-ce on the main thread...' :
      shouldRunTurtleCanvas ? 'Loading Pyodide 0.29.3 for turtle canvas...' :
      'Loading Pyodide 0.29.3 on the main thread...'
    )

    const turtlePendingKeys: string[] = []
    let turtleKeyListener: ((e: KeyboardEvent) => void) | null = null
    let tkRenderer: TkRenderer | null = null
    let tkFiles: Record<string, string> = {}

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let pyodide: any = null
    try {
      pyodide = await loadMainThreadPyodide()
      if (runId !== mainThreadRunIdRef.current) return

      const printFromRun = (text: string) => {
        mainThreadRecentOutputRef.current = rememberRecentOutput(mainThreadRecentOutputRef.current, text + '\n')
        appendProgramOutput(text)
      }
      if (typeof pyodide.setStdout === 'function') pyodide.setStdout({ batched: (text: string) => printFromRun(text) })
      if (typeof pyodide.setStderr === 'function') pyodide.setStderr({ batched: (text: string) => printFromRun('[stderr] ' + text) })
      if (pyodide._api) pyodide._api._skip_unwind_fatal_error = true
      // Pyodide calls this the moment it dies, and a fatal error inside
      // runPythonAsync can leave that promise unsettled for good — so the run
      // is ended from here rather than left waiting for a catch that never
      // comes. It is abandoned exactly as Reset Pyodide abandons a run, which
      // makes anything the dead run does later a no-op.
      if (pyodide._api) pyodide._api.on_fatal = (err: unknown) => {
        if (runId !== mainThreadRunIdRef.current) return
        mainThreadRunIdRef.current++
        mainThreadAbandonedRef.current = true
        mainThreadInputResolveRef.current = null
        appendProgramOutput('\n[ERROR] ' + String(err))
        setCodeStatus('Main-thread runtime failed.')
        setMainThreadStatus('Main-thread run failed. See console output for details.')
        setInputRequest(null); setInputValue('')
        setIsRunning(false); setActiveRuntime('')
        tkRenderer?.end()
        stopMainThreadCanvasWatcher({ restoreSnapshot: shouldRunPygame || shouldRunTurtleCanvas })
        restoreRunPresentationMode()
        scheduleCrashRecovery({ runtime: 'main-thread', note }, isCrashRetry, String(err))
      }

      cleanFilesFromPyodide(pyodide, mainThreadMountedPathsRef.current)
      // This Pyodide is cached across runs, so the last run's imported modules
      // would otherwise be served back out of sys.modules after an edit.
      try { await pyodide.runPythonAsync(PYODIDE_RUNTIME_RESET_CODE) } catch { /* best effort */ }
      mountFilesToPyodide(pyodide, vfsFiles, capturedCwd)
      mainThreadMountedPathsRef.current = vfsFiles.map(f => f.path)

      if (shouldRunPygame) {
        if (!mainThreadCanvasRef.current) await new Promise<void>(r => requestAnimationFrame(() => r()))
        const canvas = ensureMainThreadCanvas()
        if (!pyodide.canvas?.setCanvas2D) throw new Error('Pyodide canvas support is unavailable.')
        pyodide.canvas.setCanvas2D(canvas)
        focusMainThreadCanvas()
        startMainThreadCanvasWatcher()
      } else if (shouldRunTurtleCanvas) {
        if (!mainThreadCanvasRef.current) await new Promise<void>(r => requestAnimationFrame(() => r()))
        ensureMainThreadCanvas()
        focusMainThreadCanvas()
        startMainThreadCanvasWatcher()
      } else if (shouldRunTkinter) {
        tkRenderer = await beginTkinterRun()
        if (runId !== mainThreadRunIdRef.current) return
        tkFiles = await loadCoderTkFiles({ turtle: shouldRunTurtlePython })
        if (runId !== mainThreadRunIdRef.current) return
      }

      setMainThreadStatus(shouldRunPygame ? 'Loading pygame dependencies from imports...' : 'Loading packages from imports...')
      if (!shouldRunTurtleCanvas && !shouldRunTurtleSvg) {
        // Same as the trace worker: don't report a SyntaxWarning once per parse,
        // and never against Pyodide's anonymous "<unknown>" import scan.
        await pyodide.runPythonAsync('import warnings; warnings.simplefilter("ignore", SyntaxWarning)')
        await pyodide.loadPackagesFromImports(codeText)
        // A module the program imports may need packages the open file never names.
        for (const file of programFiles) {
          await pyodide.loadPackagesFromImports(new TextDecoder().decode(file.content))
        }
        await pyodide.runPythonAsync('warnings.simplefilter("once", SyntaxWarning)')
      }
      if (runId !== mainThreadRunIdRef.current) return

      setMainThreadStatus(
        shouldRunPygame ? 'Preparing pygame for browser execution...' :
        shouldRunTurtleCanvas ? 'Running turtle canvas program...' :
        shouldRunTurtleSvg ? 'Running turtle SVG program...' :
        shouldRunTurtlePython ? 'Running turtle program...' :
        shouldRunTkinter ? 'Running tkinter program...' :
        'Executing code on the main thread...'
      )

      // A fixed input answers without asking, and is echoed as though typed.
      const takeFixedInput = (promptText: string): string | null => {
        if (!runUsesFixedInputs || fixedInputsQueueRef.current.length === 0) return null
        const next = fixedInputsQueueRef.current.shift()!
        printFromRun(promptText + next)
        return next
      }
      const execGlobalsObj: Record<string, unknown> = {
        __name__: '__main__',
        __coder_user_code__: codeText,
        // input() when JSPI can suspend Python (utils/mainThreadInput.ts): the
        // same console prompt the trace worker uses, answered by handleInputSubmit.
        js_input_async: (promptText: string): Promise<string> => {
          const prompt = String(promptText ?? '')
          if (mainThreadStopRequestedRef.current || runId !== mainThreadRunIdRef.current) return Promise.resolve('')
          const fixed = takeFixedInput(prompt)
          if (fixed !== null) return Promise.resolve(fixed)
          return new Promise<string>(resolve => {
            mainThreadInputResolveRef.current = (answer: string) => {
              mainThreadRecentOutputRef.current = rememberRecentOutput(mainThreadRecentOutputRef.current, prompt + answer + '\n')
              resolve(answer)
            }
            setInputValue('')
            setInputRequest({ id: Date.now(), prompt })
          })
        },
        // input() without JSPI. Must stay synchronous — Python is blocked on the
        // returned string and the page cannot run until it has one — so this is
        // the one deliberate window.prompt in the app. The pop-up hides the
        // console, so it repeats the latest output above the question, and the
        // exchange is echoed into the console so the transcript reads as typed.
        js_input_prompt: (promptText: string): string => {
          const prompt = String(promptText ?? '')
          const fixed = takeFixedInput(prompt)
          if (fixed !== null) return fixed
          const answer = window.prompt(promptWithRecentOutput(mainThreadRecentOutputRef.current, prompt)) ?? ''
          printFromRun(prompt + answer)
          return answer
        },
        // A run that has been abandoned (a newer run, a Reset) counts as stopped
        // too, so it ends at its next input() or frame instead of running on.
        js_should_stop_main_thread: () => Boolean(mainThreadStopRequestedRef.current) || runId !== mainThreadRunIdRef.current,
        js_set_main_thread_status: (message: string) => setMainThreadStatus(String(message ?? '')),
        // The bootstraps' own [INFO] notes are the app talking; anything else
        // (an [ERROR], a key callback failing) is the program's.
        js_append_main_thread_log: (message: string) => {
          const text = String(message ?? '')
          if (text.startsWith('[INFO]')) appendOutput(text)
          else appendProgramOutput(text)
        },
      }
      if (shouldRunPygame) {
        // pygame.quit() blanks the canvas as it tears SDL down; these lift the
        // finished frame off it and paint it back, so the drawing outlives the
        // program exactly as a turtle drawing does.
        let pygameSnapshot: HTMLCanvasElement | null = null
        execGlobalsObj.js_pygame_snapshot_canvas = () => {
          const canvas = mainThreadCanvasRef.current
          if (!canvas?.width || !canvas.height) { pygameSnapshot = null; return }
          const copy = document.createElement('canvas')
          copy.width = canvas.width
          copy.height = canvas.height
          copy.getContext('2d')?.drawImage(canvas, 0, 0)
          pygameSnapshot = copy
        }
        execGlobalsObj.js_pygame_restore_canvas = () => {
          const canvas = mainThreadCanvasRef.current
          const snapshot = pygameSnapshot
          pygameSnapshot = null
          if (!canvas || !snapshot) return
          // Assigning width/height also clears the canvas, so both happen before
          // the frame goes back on.
          canvas.width = snapshot.width
          canvas.height = snapshot.height
          canvas.getContext('2d')?.drawImage(snapshot, 0, 0)
        }
      }
      if (shouldRunTurtleCanvas) {
        execGlobalsObj.js_turtle_canvas_id = 'canvas'
        execGlobalsObj.js_turtle_resize = (w: number, h: number) => {
          const canvas = mainThreadCanvasRef.current
          if (canvas) { canvas.width = w; canvas.height = h }
        }
        execGlobalsObj.js_turtle_listen = () => {
          const canvas = mainThreadCanvasRef.current
          if (!canvas) return
          turtleKeyListener = (e: KeyboardEvent) => { turtlePendingKeys.push(e.key); e.preventDefault() }
          canvas.addEventListener('keydown', turtleKeyListener)
          canvas.focus()
        }
        execGlobalsObj.js_turtle_poll_keys = () => pyodide.toPy(turtlePendingKeys.splice(0))
      }
      if (plottingLibs.matplotlib) {
        execGlobalsObj.js_matplotlib_figure = (dataUri: string) => addPlotImage(dataUri)
      }
      if (plottingLibs.plotly) {
        execGlobalsObj.js_plotly_figure = (html: string) => addPlotHtml(html)
      }
      if (shouldRunSpongeLibs) {
        execGlobalsObj.js_stdctx_send = (commandsJson: string) => drawStdctxCommands(commandsJson)
        execGlobalsObj.js_stdctx_check_key = (keyCode: number) => stdctxPressedKeysRef.current.has(Number(keyCode))
        // Only the worker needs a blocking sleep; here the AST rewrite awaits instead.
        execGlobalsObj.js_stdctx_sleep = () => undefined
        execGlobalsObj.js_stdaud_send = (commandJson: string) => handleStdaudCommand(commandJson)
      }
      if (shouldRunTkinter && tkRenderer) {
        const renderer = tkRenderer
        execGlobalsObj.__coder_tk_files__ = JSON.stringify(tkFiles)
        execGlobalsObj.__coder_turtle__ = shouldRunTurtlePython
        execGlobalsObj.js_tk_flush = (ops: string) => {
          const json = String(ops ?? '[]')
          if (json.length > 2) displayUpdated()
          renderer.flush(json)
        }
        execGlobalsObj.js_tk_query = (q: string) => renderer.query(String(q ?? '{}'))
        execGlobalsObj.js_tk_poll = () => renderer.poll()
        execGlobalsObj.js_tk_sleep = (ms: number, interruptible?: boolean) => renderer.sleep(Number(ms) || 0, interruptible !== false)
        execGlobalsObj.js_tk_dialog = (spec: string) => renderer.dialog(String(spec ?? '{}'))
        // Without JSPI Python cannot wait on the page's own dialog, so this
        // falls back to the browser's blocking alert/confirm/prompt.
        execGlobalsObj.js_tk_dialog_sync = (spec: string) => renderer.dialogSync(String(spec ?? '{}'))
      }
      if (shouldRunTurtleSvg) {
        execGlobalsObj.js_turtle_update_svg = (svg: string) => {
          const svgStr = String(svg ?? '')
          setTurtleSvg(svgStr)
          if (svgStr) { showTurtleSvg(svgStr) }
        }
      }
      const execGlobals = pyodide.toPy(execGlobalsObj)

      try {
        // Ahead of every other bootstrap, and ahead of the user's own
        // `import matplotlib.pyplot`: pyplot binds its backend at import time.
        if (micropipPackages.length) {
          setMainThreadStatus(`Installing ${micropipPackages.join(', ')}...`)
          await pyodide.loadPackage('micropip')
          await pyodide.runPythonAsync(micropipInstallCode(micropipPackages))
        }
        const extraPackages = pyodidePackagesFor(plottingLibs)
        if (extraPackages.length) await pyodide.loadPackage(extraPackages)
        if (shouldRunMatplotlib) {
          await pyodide.runPythonAsync(MATPLOTLIB_BOOTSTRAP, { globals: execGlobals })
        }
        if (plottingLibs.plotly) {
          await pyodide.runPythonAsync(PLOTLY_BOOTSTRAP, { globals: execGlobals })
        }
        // input() for every mode below; each bootstrap's own input helpers call
        // the __coder_read_line this defines.
        await pyodide.runPythonAsync(MAIN_THREAD_INPUT_BOOTSTRAP, { globals: execGlobals })
        if (shouldRunPygame) {
          await pyodide.loadPackage('pygame-ce')
          await pyodide.runPythonAsync(PYGAME_MAIN_THREAD_BOOTSTRAP, { globals: execGlobals })
        } else if (shouldRunTurtleCanvas) {
          await pyodide.runPythonAsync(TURTLE_CANVAS_BOOTSTRAP, { globals: execGlobals })
        } else if (shouldRunTurtleSvg) {
          await pyodide.runPythonAsync(TURTLE_SVG_BOOTSTRAP, { globals: execGlobals })
        } else if (shouldRunTkinter) {
          await pyodide.runPythonAsync(TKINTER_MAIN_THREAD_BOOTSTRAP, { globals: execGlobals })
        } else if (shouldRunSpongeLibs) {
          await pyodide.runPythonAsync(STDCTX_MAIN_THREAD_BOOTSTRAP, { globals: execGlobals })
        } else {
          await pyodide.runPythonAsync(`
code_obj = compile(__coder_user_code__, "simulation.py", "exec")
${runProgramPython('exec(code_obj, globals())')}
          `, { globals: execGlobals })
        }
      } finally {
        // Nothing can answer an input() once the program is over.
        if (runId === mainThreadRunIdRef.current && mainThreadInputResolveRef.current) {
          mainThreadInputResolveRef.current = null
          setInputRequest(null); setInputValue('')
        }
        // Figures built but never shown still belong on screen — and a failed
        // run may well have drawn one before it failed.
        if (shouldRunMatplotlib) {
          try { await pyodide.runPythonAsync(MATPLOTLIB_FLUSH_CODE, { globals: execGlobals }) } catch { /* best effort */ }
        }
        execGlobals.destroy?.()
        if (turtleKeyListener && mainThreadCanvasRef.current) {
          mainThreadCanvasRef.current.removeEventListener('keydown', turtleKeyListener)
        }
      }

      if (runId !== mainThreadRunIdRef.current) return
      if (pyodide) {
        try {
          const updatedFiles = readFilesFromPyodide(pyodide, vfsFiles.map(f => f.path), capturedCwd)
          await syncFilesFromPyodide(capturedFsId, updatedFiles, readOnlyPaths)
          setVfsReloadTrigger(t => t + 1)
        } catch { /* ignore */ }
      }
      const wasStopRequested = Boolean(mainThreadStopRequestedRef.current)
      appendOutput(wasStopRequested ? '\n[MAIN-THREAD RUN STOPPED]' : '\n[MAIN-THREAD RUN FINISHED]')
      setCodeStatus(wasStopRequested ? 'Main-thread runtime stopped.' : 'Main-thread runtime finished.')
      setMainThreadStatus(wasStopRequested ? 'Main-thread run stopped.' : 'Main-thread run finished.')
      setIsRunning(false); setActiveRuntime('')
      if (!wasStopRequested && bookNavState && activeBookChallengeRef.current) {
        const ch = activeBookChallengeRef.current
        const isExample = ch.isExample === 'True' || ch.isExample === true
        if (isExample) {
          persistCompletion(bookNavState.rootUrl, ch.id)
          setCompletedChallenges(getStoredCompletions())
        }
      }
    } catch (error) {
      if (runId !== mainThreadRunIdRef.current) return
      if (pyodide) {
        try {
          const updatedFiles = readFilesFromPyodide(pyodide, vfsFiles.map(f => f.path), capturedCwd)
          void syncFilesFromPyodide(capturedFsId, updatedFiles, readOnlyPaths).then(() => setVfsReloadTrigger(t => t + 1))
        } catch { /* ignore */ }
      }
      const message = error instanceof Error ? error.message : String(error)
      appendProgramOutput('\n[ERROR] ' + message)
      setCodeStatus('Main-thread runtime failed.')
      setMainThreadStatus('Main-thread run failed. See console output for details.')
      setIsRunning(false); setActiveRuntime('')
      // The cached Pyodide is reused by every later run, so a dead one has to
      // be replaced. A null one never loaded, which a reset would not cure.
      if (pyodide && (isPyodideFatalError(error) || !isPyodideUsable(pyodide))) {
        scheduleCrashRecovery({ runtime: 'main-thread', note }, isCrashRetry, message)
      }
    } finally {
      mainThreadStopRequestedRef.current = false
      // The windows stay on screen, but nothing is left to answer their buttons.
      tkRenderer?.end()
      stopMainThreadCanvasWatcher({ restoreSnapshot: shouldRunPygame || shouldRunTurtleCanvas })
      // An abandoned run has already been superseded (a Reset, a forced stop,
      // or a newer run) — whoever abandoned it owns the layout.
      if (!mainThreadAbandonedRef.current) restoreRunPresentationMode()
      mainThreadAbandonedRef.current = false
    }
  }

  const sendTraceCommand = (cmd: number) => {
    const channel = traceChannelRef.current
    if (!channel?.isWaiting('trace')) return
    if (turtleScrubLockedRef.current) {
      turtleScrubLockedRef.current = false
      setTurtleScrubPlaying(false)
      setTurtleScrubStep(scrubCountNow() - 1)
    }
    // Only enabled breakpoints reach the worker, with the current watches.
    const enabledBreakpoints = [...breakpointsRef.current.entries()]
      .filter(([, breakpoint]) => breakpoint.enabled)
      .map(([line, breakpoint]) => ({ line, condition: breakpoint.condition.trim() }))
    channel.sendCommand(cmd, enabledBreakpoints, watchesRef.current)
    if (workerStartModeRef.current === 'trace') setTraceSessionActivity('recording')
  }

  const handleInputSubmit = (submittedValue = inputValue) => {
    const resolveMainThreadInput = mainThreadInputResolveRef.current
    if (resolveMainThreadInput) {
      mainThreadInputResolveRef.current = null
      if (captureRunRef.current) captureInputsRef.current.push(submittedValue)
      setInputRequest(null); setInputValue('')
      // pygame and the canvas turtle paint the canvas directly, with nothing
      // for displayUpdated to hear, so their Display tab returns with the answer.
      if (activeDisplaySurface === 'canvas') displayUpdated()
      resolveMainThreadInput(submittedValue)
      return
    }
    const channel = traceChannelRef.current
    if (!channel) return
    if (captureRunRef.current) captureInputsRef.current.push(submittedValue)
    if (channel.sendInput(submittedValue)) {
      if (workerStartModeRef.current === 'trace') setTraceSessionActivity('recording')
      setInputRequest(null); setInputValue('')
      const returnTab = completeTraceInputTabHandoff(
        returnToTraceTableAfterInputRef.current,
        traceSessionRef.current !== null,
      )
      returnToTraceTableAfterInputRef.current = false
      if (returnTab) setConsoleTab(returnTab)
    }
  }

  const forceStop = () => {
    if (traceWorkerStartGuardRef.current.isStarting && !workerRef.current) {
      traceWorkerStartGuardRef.current.cancel()
      setCodeStatus('Worker runtime start cancelled.')
      return
    }
    if (workerRef.current) {
      if (workerStartModeRef.current === 'trace' && traceChannelRef.current && traceStopAckHandlerRef.current) {
        // Wakes a worker paused either for stepping or for input. The worker
        // sees the request, flushes, and acknowledges before termination.
        if (traceChannelRef.current.requestStop()) {
          setCodeStatus('Stopping trace runtime and saving its final trace events...')
          traceStopTimeoutRef.current = window.setTimeout(() => {
            traceStopAckHandlerRef.current?.(null)
          }, 5000)
        }
        return
      }
      workerRef.current.terminate(); workerRef.current = null; disposeTraceChannel()
      endWorkerTkinter()
      setCodeStatus('Worker runtime stopped.')
      restoreRunPresentationMode()
      workerRunModeRef.current = 'debug'
      workerStartModeRef.current = 'debug'
      window.setTimeout(prepareTraceWorker, 0)
    } else if (activeRuntime === 'main-thread') {
      const resolvePendingInput = mainThreadInputResolveRef.current
      if (resolvePendingInput) {
        // The program is suspended in input(), not running, so it can be ended
        // properly: wake it with the stop flag up and __coder_read_line raises
        // SystemExit, and the run finishes through its own normal ending.
        mainThreadStopRequestedRef.current = true
        mainThreadInputResolveRef.current = null
        setInputRequest(null); setInputValue('')
        setMainThreadStatus('Stopping main-thread run...')
        resolvePendingInput('')
        return
      }
      if (isPygameRunActive || isTurtleCanvasRunActive || isTkinterRunActive) {
        mainThreadStopRequestedRef.current = true
        // A tkinter program may be waiting on a message box or asleep between
        // events; both give way at once so it can see the stop.
        tkRendererRef.current?.cancelDialogs()
        tkRendererRef.current?.wakeAll()
        appendOutput('\n[INFO] Stop requested for main-thread run.')
        setMainThreadStatus('Stopping main-thread run...')
        return
      }
      mainThreadAbandonedRef.current = true
      mainThreadRunIdRef.current++
      setIsRunning(false)
      setActiveRuntime('')
      setMainThreadStatus('Main-thread run stopped.')
      appendOutput('\n[INFO] Main-thread run stopped.')
      restoreRunPresentationMode()
      return
    }
    setIsRunning(false); setActiveRuntime(''); setCurrentLine(-1); setCurrentFunc(''); setCurrentClass('')
    setSimState(null); setInputRequest(null); setInputValue('')
  }

  // ── Render ───────────────────────────────────────────────────────────────

  const structurePanelInner = (
    <div className="flex-1 flex flex-col overflow-hidden min-h-0">
      <div className="bg-slate-900 py-2 px-4 border-b border-slate-700 flex-shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="font-bold uppercase tracking-wider text-xs text-emerald-400">Structure</div>
          <div className="flex items-center gap-2">
            <div className="flex rounded overflow-hidden border border-slate-700 text-[11px]">
              {(['outline', 'hierarchy', 'uml', 'notes'] as DiagramView[]).map(view => (
                <button type="button" key={view} onClick={() => setDiagramView(view)}
                  className={`px-2.5 py-1 ${diagramView === view ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                  {view === 'outline' ? 'Outline' : view === 'hierarchy' ? 'Hierarchy' : view === 'uml' ? 'Class' : 'Notes'}
                </button>
              ))}
            </div>
            {diagramView !== 'outline' && diagramView !== 'notes' && diagramView !== 'inputs' && (
              <DiagramFontControls fontSize={diagramFontSize} onDecrease={decreaseDiagramFontSize} onIncrease={increaseDiagramFontSize}
                canDecrease={diagramFontSize > DIAGRAM_FONT_MIN} canIncrease={diagramFontSize < DIAGRAM_FONT_MAX} />
            )}
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-4 relative min-h-0">
        {(
          diagramView === 'notes' ? (
            <div className="h-full flex flex-col">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h3 className="text-sm font-bold text-white mb-0.5">{activeInsightHeading}</h3>
                  <div className="text-[11px] uppercase tracking-wider text-slate-500">
                    {hasCustomInsightNote ? 'Custom Note' : effectiveNoteKey === GLOBAL_NOTE_KEY ? 'Module Notes' : 'Default Note'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {!isInsightEditing ? (
                    <IconButton title="Edit note" onClick={beginEditingInsightNote}>
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536M9 13l6.232-6.232a2.5 2.5 0 113.536 3.536L12.536 16.536A4 4 0 019.707 17.707L7 18l.293-2.707A4 4 0 018.464 12.536L14.696 6.304" />
                      </svg>
                    </IconButton>
                  ) : (
                    <IconButton title="Save note" onClick={() => saveInsightNote(effectiveNoteKey, noteDraft, true)}>
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                    </IconButton>
                  )}
                  {!isCodeSourceLocked && (
                    <IconButton title="Insert/update docstring in code" onClick={handleInsertDocstring} disabled={!activeInsightText && !noteDraft}>
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                      </svg>
                    </IconButton>
                  )}
                  <IconButton title="Reset note to original" onClick={resetInsightNote}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 1020 12" />
                    </svg>
                  </IconButton>
                  <IconButton title="Export notes" onClick={() => setShowExportDialog(true)} disabled={!canExportNotes}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 16V4m0 12l4-4m-4 4l-4-4M5 20h14" />
                    </svg>
                  </IconButton>
                </div>
              </div>
              <div className="flex min-h-0 flex-1 flex-col">
                {isInsightEditing ? (
                  <textarea value={noteDraft} onChange={e => setNoteDraft(e.target.value)}
                    className="insight-note-editor min-h-0 flex-1"
                    placeholder="Write your note here..." />
                ) : (
                  <p className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap text-slate-300 leading-relaxed text-sm">
                    {activeInsightText || <span className="text-slate-500 italic">No note yet. Click the pencil icon to add one.</span>}
                  </p>
                )}
                <div className="mt-3 text-[11px] text-slate-500">
                  {isInsightEditing
                    ? 'Click save or move to another definition to commit.'
                    : isRunning
                      ? hasCustomInsightNote ? 'Your saved note is shown here.' : 'The built-in note is shown until you save your own version.'
                      : 'Move the cursor inside a function or class to edit its note, or edit the module-level note here.'}
                </div>
              </div>
              {showExportDialog && (
                <div className="export-modal-backdrop" onClick={() => setShowExportDialog(false)}>
                  <div className="export-modal-card" onClick={e => e.stopPropagation()}>
                    <div className="text-sm font-bold text-white">Export Notes</div>
                    <p className="mt-2 text-sm text-slate-300 leading-relaxed">Choose a plain text revision outline or an annotated Python file with your notes inserted as docstrings.</p>
                    <div className="mt-4 flex flex-col gap-3">
                      <button type="button" onClick={() => downloadNotesExport('comments')}
                        className="rounded border border-slate-600 bg-slate-900 px-4 py-3 text-left transition-colors hover:border-emerald-400">
                        <div className="font-semibold text-slate-200">Comments Only</div>
                        <div className="mt-1 text-xs text-slate-400">Exports class and function interfaces with the notes listed underneath in code order.</div>
                      </button>
                      <button type="button" onClick={() => downloadNotesExport('docstrings')}
                        className="rounded border border-slate-600 bg-slate-900 px-4 py-3 text-left transition-colors hover:border-emerald-400">
                        <div className="font-semibold text-slate-200">Docstrings</div>
                        <div className="mt-1 text-xs text-slate-400">Exports the current Python code with each note inserted as a function docstring.</div>
                      </button>
                    </div>
                    <div className="mt-4 flex justify-end">
                      <button type="button" onClick={() => setShowExportDialog(false)}
                        className="rounded border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-400">
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto h-full min-h-[280px]">
              {diagramView === 'uml' ? (
                <UmlDiagram currentClass={currentClass} diagramModel={diagramModel} fontSize={diagramFontSize} />
              ) : diagramView === 'outline' ? (
                <OutlinePanel outlineModel={outlineModel} expandedIds={outlineExpandedIds}
                  setExpandedIds={setOutlineExpandedIds} onJumpToLine={jumpToSourceLine} currentLine={currentLine} />
              ) : (
                <HierarchyChart currentFunc={currentFunc} hierarchyModel={hierarchyModel} fontSize={diagramFontSize} />
              )}
            </div>
          )
        )}
      </div>
    </div>
  )

  // ── Layout of the central column ──────────────────────────────────────────
  const PANEL_CARD = 'bg-slate-800 rounded-lg shadow border border-slate-700'
  /**
   * A panel's box while the tab group is on screen: the one panel left out of
   * the group goes first at the column's usual split, the chosen tab fills the
   * rest, and the other tabs are hidden (never unmounted). `order` does the
   * placing, which is why the output column's wrappers become `contents` —
   * their console and display boxes then sit in the column beside the editor.
   */
  const groupedBox = (slot: GroupSlot): { className: string; style?: React.CSSProperties } => {
    if (slot === 'hidden' || slot === null) return { className: 'hidden' }
    const base = `${PANEL_CARD} flex flex-col overflow-hidden min-h-0 min-w-0`
    if (slot === 'tab') return { className: `${base} flex-1`, style: { order: 3 } }
    return {
      className: `${base} flex-shrink-0`,
      style: viewMode === 'developer'
        ? { order: 1, width: `calc(${leftWidth}% - 6px)` }
        : { order: 1, height: `calc(${centerVerticalSplit}% - 3px)` },
    }
  }
  const tabStrip = activeGroupTab && (
    <PanelTabStrip tabs={groupedPanels} active={activeGroupTab} onSelect={setGroupTab} />
  )
  const editorBox = isEditorFullScreen
    ? { className: `${PANEL_CARD} flex flex-col overflow-hidden flex-1 min-h-0 min-w-0`, style: undefined }
    : editorSlot !== null
      ? groupedBox(editorSlot)
      : {
        className: `${PANEL_CARD} flex flex-col overflow-hidden ${isOutputHeaderOnly ? 'flex-1 min-h-0' : 'flex-shrink-0'}`,
        style: viewMode === 'minimal'
          ? (isEditorCollapsed || isOutputHeaderOnly
            ? { width: '100%' }
            : { height: visiblePanels.output ? `calc(${centerVerticalSplit}% - 3px)` : '100%', width: '100%' })
          : { width: hasRightCol ? `calc(${leftWidth}% - 6px)` : '100%' },
      }

  // ── Keyboard shortcuts ───────────────────────────────────────────────────
  // Exactly when the step buttons are on screen and enabled.
  const isPausedInDebugger = isRunning && activeRuntime === 'trace-worker' && currentLine > 0
    && !isConsolePresentationMode && inputRequest === null
  shortcutStateRef.current = { isRunning: isRunning || isCodeSourceLocked, isPaused: isPausedInDebugger }
  shortcutHandlerRef.current = (action: ShortcutAction) => {
    switch (action.kind) {
      case 'start':
        // A shortcut is a choice in the Debug / Run / Trace menu too.
        setRunModeChoice(action.mode)
        setIsRunDropdownOpen(false)
        if (selectedRuntime === 'trace-worker') {
          if (hasCode && canUseTraceWorker) void startTraceWorker(action.mode)
        } else if (hasCode) {
          void startMainThreadRun()
        }
        break
      case 'step':
        sendTraceCommand(
          action.step === 'into' ? TRACE_CMD_STEP_INTO
          : action.step === 'over' ? TRACE_CMD_STEP_OVER
          : action.step === 'out' ? TRACE_CMD_STEP_OUT_BLOCK
          : TRACE_CMD_CONTINUE,
        )
        break
      case 'stop':
        forceStop()
        break
      case 'toggle-editor-full-screen':
        toggleEditorFullScreen()
        break
    }
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden text-sm">
      {/* sys.stdaud playback target — always mounted so a clip survives layout changes */}
      <audio ref={stdaudRef} className="hidden" preload="auto" crossOrigin="anonymous" />
      {/* Header */}
      <div className="relative z-40 bg-slate-800 border-b border-slate-700 flex justify-between items-center px-6 py-1.5 shadow-md">
        <div className="flex items-center gap-3">
          <svg className="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
          <h1 className="text-xl font-bold tracking-wider">Coder</h1>
        </div>

        <div className="flex items-center gap-3">
          <LearningMenu menuRef={learningMenuRef} isOpen={isLearningMenuOpen}
            onToggleOpen={() => { setIsPanelMenuOpen(false); setIsQuickSettingsOpen(false); setIsLearningMenuOpen(o => !o) }}
            onOpenTutorial={handleLearningTutorialOpen}
            onMakeBook={() => void handleMakeBookFromMenu()} />
          <PanelVisibilityMenu menuRef={panelMenuRef} isOpen={isPanelMenuOpen}
            onToggleOpen={() => { setIsLearningMenuOpen(false); setIsQuickSettingsOpen(false); setIsPanelMenuOpen(o => !o) }}
            panelOptions={PANEL_OPTIONS} visiblePanels={visiblePanels} onTogglePanel={togglePanelVisibility}
            buttonHoverClass="hover:border-emerald-400" checkboxAccent="#34d399" disabled={isRunLayout}
            onRestoreDefaults={handleRestoreDefaults}
            savedLayouts={savedLayouts}
            onSaveLayout={handleSaveLayout}
            onRestoreLayout={handleRestoreLayout}
            onDeleteLayout={handleDeleteLayout}
            viewMode={viewMode}
            onSelectViewMode={handleSelectViewMode}
            onOpenTabGroup={() => { setIsPanelMenuOpen(false); setIsEditorFullScreen(false); setIsTabGroupDialogOpen(true) }}
            tabGroupSummary={describeTabGroup(tabGroup)} />
          <div ref={quickSettingsRef} className="relative">
            <button type="button" title="Settings"
              onClick={() => { setIsLearningMenuOpen(false); setIsPanelMenuOpen(false); setIsQuickSettingsOpen(o => !o) }}
              className={`rounded border p-1.5 transition-colors ${isQuickSettingsOpen ? 'border-slate-400 text-slate-200' : 'border-slate-600 text-slate-400 hover:border-slate-400 hover:text-slate-200'}`}>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
            {isQuickSettingsOpen && (
              <div className="absolute right-0 top-full mt-1.5 z-50 w-52 rounded-lg border border-slate-600 bg-slate-800 shadow-xl py-1">
                <button type="button"
                  onClick={toggleFixedInputs}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-200 hover:bg-slate-700 transition-colors">
                  <span className={`flex h-4 w-4 items-center justify-center rounded border text-xs ${appSettings.useFixedInputs ? 'border-emerald-500 bg-emerald-600 text-white' : 'border-slate-500'}`}>
                    {appSettings.useFixedInputs && '✓'}
                  </span>
                  Use Fixed Inputs
                </button>
                <div className="my-1 border-t border-slate-700" />
                <button type="button"
                  onClick={() => { handlePyodideReset(); setIsQuickSettingsOpen(false) }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-400 hover:bg-slate-700 hover:text-amber-300 transition-colors">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 1020 12" />
                  </svg>
                  Reset Pyodide…
                </button>
                <button type="button" disabled={isRunning}
                  title="Choose the execution mode"
                  onClick={() => { setIsExecutionDialogOpen(true); setIsQuickSettingsOpen(false) }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition-colors disabled:cursor-not-allowed disabled:opacity-50">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Execution: {RUNTIME_SHORT_LABELS[selectedRuntime]}…
                </button>
                <label
                  title={isParsonsChallenge
                    ? 'A Parsons problem is arranged by dragging, not indented here'
                    : 'Worked out from each file as it opens. Choosing another re-indents the file.'}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-400">
                  <svg className="h-4 w-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M11 10h9M11 14h9M4 18h16M4 9.5l3 2.5-3 2.5" />
                  </svg>
                  Indent:
                  <select
                    data-testid="editor-indent"
                    value={String(editorIndent)}
                    disabled={isRunning || isParsonsChallenge}
                    onChange={event => handleEditorIndentChange(event.target.value === 'tab' ? 'tab' : Number(event.target.value))}
                    className="ml-auto min-w-0 rounded border border-slate-600 bg-slate-900 px-1.5 py-0.5 text-xs text-slate-200 disabled:cursor-not-allowed disabled:opacity-50">
                    {(INDENT_CHOICES.includes(editorIndent) ? INDENT_CHOICES : [...INDENT_CHOICES, editorIndent]).map(unit => (
                      <option key={String(unit)} value={String(unit)}>{describeIndent(unit)}</option>
                    ))}
                  </select>
                </label>
                <button type="button"
                  onClick={() => { setIsSettingsOpen(true); setIsQuickSettingsOpen(false) }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition-colors">
                  More settings…
                </button>
              </div>
            )}
          </div>
          <ThemeToggleButton theme={theme} onToggle={toggleTheme} />

          {!isRunning ? (
            selectedRuntime === 'trace-worker' ? (
              /* ── Split run button ───────────────────────────────────────── */
              <div ref={runDropdownRef} className="relative flex">
                <button
                  onClick={() => void startTraceWorker()}
                  disabled={!hasCode || !canUseTraceWorker}
                  className={`rounded-l px-5 py-2 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-white ${
                    runModeChoice === 'trace' ? 'bg-emerald-600 hover:bg-emerald-500' :
                    runModeChoice === 'run'   ? 'bg-sky-600 hover:bg-sky-500' :
                                               'bg-violet-600 hover:bg-violet-500'
                  }`}
                >
                  {runModeChoice === 'trace' ? 'Trace' : runModeChoice === 'run' ? 'Run' : 'Debug'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsRunDropdownOpen(o => !o)}
                  disabled={!hasCode || !canUseTraceWorker}
                  title="Choose run mode (F5 Debug · Ctrl+F5 Run · Ctrl+Shift+F5 Trace)"
                  className={`rounded-r border-l border-white/20 px-2 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-white ${
                    runModeChoice === 'trace' ? 'bg-emerald-600 hover:bg-emerald-500' :
                    runModeChoice === 'run'   ? 'bg-sky-600 hover:bg-sky-500' :
                                               'bg-violet-600 hover:bg-violet-500'
                  }`}
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {isRunDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1 z-50 w-60 rounded-lg border border-slate-600 bg-slate-800 shadow-xl py-1">
                    {([
                      { key: 'debug' as const, label: 'Debug', desc: 'Run here and pause at enabled breakpoints', color: 'text-violet-300', keys: 'F5' },
                      { key: 'trace' as const, label: 'Trace', desc: 'Pause on the first line, then step through', color: 'text-emerald-300', keys: 'Ctrl+Shift+F5' },
                      { key: 'run'   as const, label: 'Run',   desc: 'Run without stopping',  color: 'text-sky-300', keys: 'Ctrl+F5' },
                    ] as Array<{ key: WorkerRunMode; label: string; desc: string; color: string; keys: string }>).map(({ key, label, desc, color, keys }) => (
                      <div key={key}>
                        <button
                          type="button"
                          onClick={() => { setRunModeChoice(key); setIsRunDropdownOpen(false); void startTraceWorker(key) }}
                          className="w-full px-3 py-2.5 text-left transition-colors hover:bg-slate-700"
                        >
                          <div className={`font-semibold text-sm flex items-center gap-1.5 ${runModeChoice === key ? color : 'text-slate-200'}`}>
                            {runModeChoice === key && <span className="text-[10px]">✓</span>}
                            {label}
                            <kbd className="ml-auto font-sans text-[10px] font-normal text-slate-500">{keys}</kbd>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{desc}</div>
                        </button>
                        {/* A setting of Run's, not a way to start it: ticking it leaves the menu open. */}
                        {key === 'run' && (
                          <label className="flex cursor-pointer items-start gap-2 px-3 pb-2.5 pl-6 text-[11px] text-slate-400 hover:text-slate-200">
                            <input type="checkbox" checked={appSettings.stayOnRunView}
                              onChange={() => setAppSettings(prev => ({ ...prev, stayOnRunView: !prev.stayOnRunView }))}
                              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-500 bg-slate-900" style={{ accentColor: '#38bdf8' }} />
                            Stay on run view when the program ends
                          </label>
                        )}
                      </div>
                    ))}
                    {isBookEditMode && editorTab === 'solution' && activeBookChallenge && (
                      <>
                        <div className="border-t border-slate-700 my-1" />
                        <button type="button"
                          onClick={() => { setIsRunDropdownOpen(false); startCaptureTestCase() }}
                          className="w-full px-3 py-2.5 text-left transition-colors hover:bg-slate-700">
                          <div className="font-semibold text-sm flex items-center gap-1.5 text-amber-300">Capture test case</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">Run the solution, type inputs, save as a test</div>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                <button onClick={() => void startMainThreadRun()} disabled={!hasCode}
                  className="bg-sky-600 hover:bg-sky-500 text-white px-5 py-2 rounded font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  Run
                </button>
                <button onClick={handlePyodideReset}
                  title="Reset Pyodide environment (clears Python state, keeps files)"
                  className="rounded border border-slate-600 p-1.5 text-slate-400 hover:border-amber-400 hover:text-amber-300 transition-colors">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </>
            )
          ) : activeRuntime === 'trace-worker' && currentLine > 0 && !isConsolePresentationMode ? (
            /* ── Step controls ──────────────────────────────────────────── */
            <>
              <button onClick={() => sendTraceCommand(TRACE_CMD_STEP_INTO)} disabled={inputRequest !== null}
                title="Step Into (F11)"
                className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2 rounded font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
                {/* Step Into: arrow going down into a call */}
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="3" x2="12" y2="15"/>
                  <polyline points="8 11 12 15 16 11"/>
                  <path d="M8 19h8"/>
                </svg>
                Into
              </button>
              <button onClick={() => sendTraceCommand(TRACE_CMD_STEP_OVER)} disabled={inputRequest !== null}
                title="Step Over (F10)"
                className="bg-teal-700 hover:bg-teal-600 text-white px-4 py-2 rounded font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
                {/* Step Over: arrow jumping over a block */}
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12 Q5 5 12 5 Q19 5 19 12"/>
                  <polyline points="15 8 19 12 23 8"/>
                  <line x1="5" y1="19" x2="19" y2="19"/>
                </svg>
                Over
              </button>
              <button onClick={() => sendTraceCommand(TRACE_CMD_STEP_OUT_BLOCK)} disabled={inputRequest !== null}
                title="Step Out (Shift+F11)"
                className="bg-cyan-700 hover:bg-cyan-600 text-white px-4 py-2 rounded font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
                {/* Step Out: arrow going up and out */}
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="21" x2="12" y2="9"/>
                  <polyline points="8 13 12 9 16 13"/>
                  <path d="M8 5h8"/>
                </svg>
                Out
              </button>
              <button onClick={() => sendTraceCommand(TRACE_CMD_CONTINUE)} disabled={inputRequest !== null}
                title="Continue (F5)"
                className="bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
                {/* Continue: play/resume triangle */}
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5,3 19,12 5,21"/>
                </svg>
                Continue
              </button>
              <button onClick={forceStop} title="Stop (Shift+F5)" className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded font-semibold transition-colors">Stop</button>
            </>
          ) : (activeRuntime === 'trace-worker' && (isConsolePresentationMode || currentLine <= 0)) ? (
            <div className="flex items-center overflow-hidden rounded border border-sky-500/70 bg-sky-900/30 text-sm font-semibold text-sky-100">
              <div className="px-4 py-2">
                {workerRunModeRef.current === 'debug' ? 'Debugging…' : 'Worker running'}
              </div>
              <button type="button" onClick={forceStop}
                className="self-stretch border-l border-sky-500/70 bg-red-700 px-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-red-600">
                Stop
              </button>
            </div>
          ) : (
            <div className="flex items-center overflow-hidden rounded border border-amber-500/70 bg-amber-900/30 text-sm font-semibold text-amber-100">
              <div className="px-4 py-2">Main-thread execution running</div>
              <button type="button" onClick={forceStop}
                className="self-stretch border-l border-amber-500/70 bg-red-700 px-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-red-600">
                Stop
              </button>
            </div>
          )}

          {/* Submit button — only for testable task challenges */}
          {isTaskChallenge && !isRunning && (
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={isTestRunning || (!hasCode && !isParsonsChallenge)}
              title="Run all test cases"
              className="bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded font-semibold transition-colors flex items-center gap-1.5 text-sm"
            >
              {isTestRunning ? (
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
              {isTestRunning ? 'Testing…' : 'Submit'}
            </button>
          )}
        </div>
      </div>

      {/* A temporary filesystem (code opened from a link) is lost with the tab. */}
      {activeFsRecord?.temporary && (
        <div role="region" aria-label="Temporary filesystem"
          className="flex-shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/50 bg-amber-500/10 px-5 py-2 text-sm">
          <span className="dialog-warning-text text-amber-300 min-w-0">
            <strong>Temporary filesystem.</strong> “{filesystemLabel({ name: activeFsRecord.name })}” is lost when you close this tab.
          </span>
          <button type="button" onClick={() => void keepTemporaryFilesystem()}
            className="rounded bg-amber-600 hover:bg-amber-500 px-3 py-1 text-xs font-bold text-white transition-colors flex-shrink-0">
            Keep as a new filesystem
          </button>
        </div>
      )}

      {/* New version available banner */}
      {updateAvailable && (
        <div className="flex-shrink-0 flex items-center justify-between gap-3 border-b border-emerald-600/60 bg-emerald-900/40 px-5 py-2 text-sm text-emerald-100">
          <div className="flex items-center gap-2 min-w-0">
            <svg className="h-4 w-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="truncate">A new version of Coder is available.</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button type="button" onClick={() => setUpdateAvailable(false)}
              className="rounded border border-emerald-600/60 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:border-emerald-400 hover:text-emerald-100 transition-colors">
              Later
            </button>
            <button type="button" onClick={() => window.location.reload()}
              className="rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-bold text-white transition-colors">
              Reload now
            </button>
          </div>
        </div>
      )}

      {/* This tab cannot run the trace worker: say why. Programs already run on
          the main thread; choosing it as the preference dismisses the notice. */}
      {!canUseTraceWorker && runtimePreference === 'trace-worker' && (
        <div role="alert" className="m-4 rounded border border-red-500 bg-red-900/50 p-4 text-red-200">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <strong>The step-by-step runner isn't available in this tab.</strong>{' '}
              {workerPlan.reason
                ? workerUnavailableMessage(workerPlan.reason)
                : isolationProblemMessage(
                    diagnoseIsolationProblem(currentIsolationEnvironment()),
                    ['localhost', '127.0.0.1'].includes(window.location.hostname),
                  )}
              <div className="mt-2 text-sm text-red-100">
                Programs run on the main thread instead: {mainThreadInputSummary(browserSupportsJspi())}{' '}
                Step debugging and live inspection are turned off there.
              </div>
              <div className="mt-1 text-[11px] text-red-200/70">
                (<code>window.crossOriginIsolated</code> is <code>{String(isCrossOriginIsolated)}</code>.)
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {workerPlan.reason && (
                <button type="button" onClick={retryTraceWorker}
                  className="rounded border border-red-300/60 px-4 py-2 text-sm font-semibold text-red-100 transition-colors hover:bg-red-500/20">
                  Try again
                </button>
              )}
              <button type="button" onClick={() => setRuntimePreference('main-thread')}
                className="rounded border border-amber-400 bg-amber-500/15 px-4 py-2 text-sm font-semibold text-amber-100 transition-colors hover:bg-amber-500/25">
                Use Main Thread
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pygame / turtle canvas / tkinter banner */}
      {(isPygameRunActive || isTurtleCanvasRunActive || isTkinterRunActive) && (
        <div className="flex-shrink-0 border-b border-sky-700 bg-sky-950/80 px-5 py-2 text-sm text-sky-100 shadow-md">
          {isTkinterRunActive ? (
            <>
              {codeUsesTurtle(codeText) ? 'turtle' : 'tkinter'} is running in the main page thread. Debugging and live inspection are disabled while it runs; close its window or click Stop to end it.
              {!browserSupportsJspi() && <> This browser cannot pause Python, so code after mainloop() runs straight away and message boxes use pop-ups.</>}
            </>
          ) : (
            <>{isPygameRunActive ? 'pygame' : 'turtle'} is running in the main page thread. Debugging and live inspection are disabled while it runs. Click inside the canvas panel to focus keyboard controls.</>
          )}
          {/* Say so when key handlers overrode the turtle-mode preference, rather
              than quietly using a renderer the user did not pick. */}
          {isTkinterRunActive && appSettings.turtleMode === 'basthon-svg' && codeUsesTurtle(codeText) && (
            <> This program responds to key presses, which the SVG turtle cannot do, so it is running with the Python turtle.</>
          )}
        </div>
      )}



      {/* Popup dialog — always in DOM, shown via showModal() when needed */}
      <dialog ref={popupDialogRef}
        className="rounded-xl border border-slate-600 bg-slate-800 p-6 shadow-2xl w-full max-w-sm backdrop:bg-slate-900/70"
        onCancel={e => e.preventDefault()}>
        <div className="flex flex-col gap-4">
          <div className="text-sm font-mono text-amber-300">
            {inputRequest?.prompt || 'Input required:'}
          </div>
          <input
            type="text"
            value={popupInputValue}
            autoFocus
            className="bg-slate-900 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:ring-1 focus:ring-amber-400 font-mono"
            placeholder="Enter value..."
            onChange={e => setPopupInputValue(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { handleInputSubmit(popupInputValue); setPopupInputValue('') } }}
          />
          <div className="flex gap-2 justify-end">
            <button type="button"
              onClick={() => { forceStop(); setPopupInputValue('') }}
              className="rounded border border-slate-600 px-4 py-1.5 text-sm font-semibold text-red-400 hover:text-red-300 hover:border-red-500 transition-colors">
              Stop
            </button>
            <button type="button"
              onClick={() => { handleInputSubmit(popupInputValue); setPopupInputValue('') }}
              className="rounded bg-emerald-600 hover:bg-emerald-500 px-4 py-1.5 text-sm font-semibold text-white transition-colors">
              OK
            </button>
          </div>
        </div>
      </dialog>

      {/* A Run that ended with "Stay on run view" ticked: its layout stays until
          the student picks where to go back to. */}
      {runViewHeld && (
        <div className="flex-shrink-0 flex flex-wrap items-center gap-2 border-b border-emerald-500/40 bg-emerald-500/10 px-5 py-2 text-sm text-emerald-300"
          role="region" aria-label="Return to editor view">
          <span className="mr-1 font-semibold">Program ended. Return to editor view:</span>
          {([
            { label: 'Previous', title: 'The layout from before the run', onClick: () => restoreRunPresentationMode({ release: true }) },
            { label: 'Minimal', title: 'The Minimal view', onClick: () => handleSelectViewMode('minimal') },
            { label: 'Developer', title: 'The Developer view', onClick: () => handleSelectViewMode('developer') },
          ]).map(({ label, title, onClick }) => (
            <button key={label} type="button" title={title} onClick={onClick}
              className="rounded border border-emerald-500/50 px-3 py-0.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20">
              {label}
            </button>
          ))}
          {savedLayouts.length > 0 && (
            <select value="" aria-label="Return to a saved layout"
              onChange={e => {
                const layout = savedLayouts.find(l => l.name === e.target.value)
                if (layout) handleRestoreLayout(layout)
              }}
              className="rounded border border-emerald-500/50 bg-slate-800 px-2 py-0.5 text-xs text-slate-300 cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500">
              <option value="" disabled>…or choose a saved layout</option>
              {savedLayouts.map(layout => <option key={layout.name} value={layout.name}>{layout.name}</option>)}
            </select>
          )}
        </div>
      )}

      {/* Main Layout */}
      <div ref={mainContainerRef} className="flex-1 flex overflow-hidden p-2 gap-[3px]">

        {/* LEFT SIDEBAR: File System (top) + Variable Inspector (bottom) */}
        {hasLeftSidebar && leftSidebarCollapsed && (
          <div className="flex-shrink-0 bg-slate-800 rounded-lg shadow border border-slate-700 flex flex-col overflow-hidden"
            style={{ width: 32 }}>
            <button type="button" title="Expand sidebar"
              onClick={() => setLeftSidebarCollapsed(false)}
              className="flex flex-col items-center gap-2 py-2 text-slate-400 hover:text-slate-200 transition-colors">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
              {visiblePanels.filesystem && (
                <svg className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <title>File System</title>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                </svg>
              )}
              {visiblePanels.visualizer && (
                <svg className="h-4 w-4 text-sky-500/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <title>Variables</title>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h10M4 18h7" />
                </svg>
              )}
            </button>
          </div>
        )}
        {hasLeftSidebar && !leftSidebarCollapsed && (
          <>
            <div ref={leftSidebarRef}
              className="flex-shrink-0 bg-slate-800 rounded-lg shadow border border-slate-700 flex flex-col overflow-hidden"
              style={{ width: fsSidebarWidth }}>

              {/* Sidebar collapse strip */}
              <div className="bg-slate-900 px-2 py-1 border-b border-slate-700 flex items-center justify-end flex-shrink-0">
                <button type="button" title="Collapse sidebar"
                  onClick={() => setLeftSidebarCollapsed(true)}
                  className="text-slate-400 hover:text-slate-200 p-0.5">
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                  </svg>
                </button>
              </div>

              {/* Scrollable stack — each section has a fixed pixel height so the
                  combined total may exceed the viewport, in which case this
                  container scrolls. Each section carries its own resize handle. */}
              <div ref={sidebarStackRef} className="flex-1 min-h-0 overflow-y-auto flex flex-col">

                {/* File System (collapsible; auto-collapses while running) */}
                {visiblePanels.filesystem && (
                  <>
                    <div ref={fsSecRef} className="flex flex-col overflow-hidden flex-shrink-0 min-h-0"
                      style={fsCollapsed ? undefined : { height: fsSectionHeight }}>
                      <div className="bg-slate-900 py-2 px-3 border-b border-slate-700 flex items-center justify-between flex-shrink-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">File System</div>
                        <button type="button"
                          onClick={() => setFsCollapsed(c => !c)}
                          title={fsCollapsed ? 'Expand' : 'Collapse'}
                          className="text-slate-500 hover:text-slate-300 transition-colors">
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            {fsCollapsed
                              ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                              : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 15l7-7 7 7" />}
                          </svg>
                        </button>
                      </div>
                      {!fsCollapsed && (
                        <div className="overflow-hidden min-h-0 flex-1">
                          <FileSystemPanel
                            onOpenAuthoredBook={fsId => void handleOpenAuthoredBook(fsId)}
                            activeFilesystemId={activeFilesystemId}
                            currentWorkingDir={currentWorkingDir}
                            openFilePath={openFilePath}
                            hiddenPaths={isBookEditMode ? [] : challengeHiddenPaths}
                            editMode={isBookEditMode && !!activeBookChallenge}
                            challengePyName={activeBookChallenge?.py ? activeBookChallenge.py.replace(/^.*\//, '') : undefined}
                            fileVisibility={Object.fromEntries((activeBookChallenge?.additionalFiles ?? []).map(a => [a.filename.replace(/^.*\//, ''), a.visible]))}
                            onToggleFileVisibility={handleToggleFileVisibility}
                            readOnlyPaths={isBookEditMode ? readOnlyPathsOf(activeBookChallenge) : readOnlyPaths}
                            onToggleFileReadOnly={handleToggleFileReadOnly}
                            isChallengeMode={!!bookNavState?.activeChallengeId}
                            isBookOpen={!!bookNavState}
                            onCloseBook={handleCloseBook}
                            onOpenResourceUrl={url => void openResourceUrl(url)}
                            onFilesystemChange={id => void handleFilesystemChange(id)}
                            onFilesystemForcedChange={handleFilesystemForcedChange}
                            onFilesystemCreated={id => void handleFilesystemCreated(id)}
                            onCwdChange={setCurrentWorkingDir}
                            onOpenFile={entry => void onOpenVFSFile(entry)}
                            onBeforeNewFile={handleBeforeNewFile}
                            onOpenNewFile={entry => void onOpenVFSFile(entry, { unsavedSettled: true })}
                            onPreviewHtml={entry => void handlePreviewHtml(entry)}
                            onShare={(scope, path, selection) => void openShareDialog({ scope, path, selection })}
                            shareBook={isBookEditMode}
                            onResetToSource={activeFsRecord?.source || bookNavState?.activeChallengeId
                              ? () => void handleResetToSource() : undefined}
                            onError={msg => setCodeStatus(msg)}
                            onNotice={msg => setCodeStatus(msg)}
                            onBookOpen={url => void handleBookOpen(url)}
                            onLocalFileImport={(m, n) => handleLocalFileImport(m, n)}
                            onFolderConnect={h => handleFolderConnect(h)}
                            isLocalFolderConnected={localFolderFsId === activeFilesystemId}
                            onLocalFolderSync={op => syncToLocalFolder(op)}
                            onReloadFolder={() => void handleReloadFolder()}
                            onDisconnectFolder={handleDisconnectFolder}
                            onCloseFolder={() => void handleCloseFolder()}
                            diskDeleteWarnDismissed={diskDeleteWarnDismissed}
                            onDismissDiskDeleteWarn={() => setDiskDeleteWarnDismissed(true)}
                            reloadTrigger={vfsReloadTrigger}
                          />
                        </div>
                      )}
                    </div>
                    {!fsCollapsed && (
                      <div className="resize-handle-row flex-shrink-0"
                        title="Drag to resize · double-click to fill"
                        onDoubleClick={() => fitSectionExclusive('fs')}
                        onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-fs', startX: e.clientX, startY: e.clientY, startVal: fsSectionHeight }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
                        <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
                      </div>
                    )}
                  </>
                )}

                {/* Variable inspector sections */}
                {visiblePanels.visualizer && (
                  <>
                    {/* Global Variables */}
                    <div ref={globalsSecRef} className="overflow-hidden flex flex-col flex-shrink-0 min-h-0"
                      style={inspectorCollapsed.globals ? undefined : { height: globalsHeight }}>
                      <InspectorPane title="Global Variables" root={globalsInspectorRoot}
                        path={globalsInspectorPath} setPath={setGlobalsInspectorPath}
                        emptyMessage="Run code to see globals."
                        unavailableMessage={isMainThreadRuntime ? 'Live inspection unavailable in main-thread mode.' : ''}
                        isCollapsed={inspectorCollapsed.globals}
                        onToggleCollapsed={() => setInspectorCollapsed(c => ({ ...c, globals: !c.globals }))} />
                    </div>
                    {!inspectorCollapsed.globals && (
                      <div className="resize-handle-row flex-shrink-0"
                        title="Drag to resize · double-click to fill"
                        onDoubleClick={() => fitSectionExclusive('globals')}
                        onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-globals', startX: e.clientX, startY: e.clientY, startVal: globalsHeight }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
                        <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
                      </div>
                    )}

                    {/* Local Variables */}
                    {currentFunc && (
                      <>
                        <div ref={localsSecRef} className="overflow-hidden flex flex-col flex-shrink-0 min-h-0"
                          style={inspectorCollapsed.locals ? undefined : { height: localsHeight }}>
                          <InspectorPane title="Local Variables" root={localsInspectorRoot}
                            path={localsInspectorPath} setPath={setLocalsInspectorPath}
                            emptyMessage="Waiting for code to enter a function..."
                            unavailableMessage={isMainThreadRuntime ? 'Live inspection unavailable in main-thread mode.' : ''}
                            isCollapsed={inspectorCollapsed.locals}
                            onToggleCollapsed={() => setInspectorCollapsed(c => ({ ...c, locals: !c.locals }))} />
                        </div>
                        {!inspectorCollapsed.locals && (
                          <div className="resize-handle-row flex-shrink-0"
                            title="Drag to resize · double-click to fill"
                            onDoubleClick={() => fitSectionExclusive('locals')}
                            onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-locals', startX: e.clientX, startY: e.clientY, startVal: localsHeight }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
                            <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
                          </div>
                        )}
                      </>
                    )}

                    {/* Watches */}
                    <div ref={watchesSecRef} className="border-t border-slate-700 overflow-hidden flex flex-col flex-shrink-0 min-h-0"
                      style={inspectorCollapsed.watches ? undefined : { height: watchesHeight }}>
                      <div className="flex-shrink-0 px-3 py-2 flex items-center justify-between">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Watches</div>
                        <div className="flex items-center gap-1">
                          <IconButton title="Add watch expression"
                            onClick={() => { void (async () => { const expr = await dialogs.prompt({ title: 'Add watch', message: 'Watch expression:', placeholder: 'e.g. x + y' }); if (expr?.trim()) setWatches(w => w.includes(expr.trim()) ? w : [...w, expr.trim()]) })() }}>
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                            </svg>
                          </IconButton>
                          {watches.length > 0 && (
                            <IconButton title="Clear all watches" onClick={() => setWatches([])}>
                              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </IconButton>
                          )}
                          <button type="button"
                            onClick={() => setInspectorCollapsed(c => ({ ...c, watches: !c.watches }))}
                            title={inspectorCollapsed.watches ? 'Expand' : 'Collapse'}
                            className="text-slate-500 hover:text-slate-300 transition-colors">
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              {inspectorCollapsed.watches
                                ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                                : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 15l7-7 7 7" />}
                            </svg>
                          </button>
                        </div>
                      </div>
                      {!inspectorCollapsed.watches && (
                        <div className="section-scroll flex-1 overflow-y-auto min-h-0">
                          {watches.length === 0
                            ? <div className="px-3 py-2 text-xs text-slate-500 italic">No watches. Click + to add.</div>
                            : <div className="p-2 flex flex-col gap-1">
                                {watches.map((expr, idx) => (
                                  <div key={idx} className="flex items-center gap-2 rounded border border-slate-700 bg-slate-900/40 px-2 py-1.5">
                                    <span className="flex-1 font-mono text-xs text-slate-200 truncate">{expr}</span>
                                    <span className="text-xs text-emerald-300 truncate max-w-[60px]" title={getWatchValue(expr)}>{getWatchValue(expr)}</span>
                                    <button type="button" onClick={() => setWatches(w => w.filter((_, j) => j !== idx))}
                                      className="text-slate-500 hover:text-red-400 transition-colors flex-shrink-0" title="Remove watch">
                                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                      </svg>
                                    </button>
                                  </div>
                                ))}
                              </div>
                          }
                        </div>
                      )}
                    </div>
                    {!inspectorCollapsed.watches && (
                      <div className="resize-handle-row flex-shrink-0"
                        title="Drag to resize · double-click to fill"
                        onDoubleClick={() => fitSectionExclusive('watches')}
                        onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-watches', startX: e.clientX, startY: e.clientY, startVal: watchesHeight }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
                        <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
                      </div>
                    )}
                    {/* Marks the end of the sections */}
                    <div className="border-t border-slate-700 flex-shrink-0" />
                  </>
                )}
              </div>
            </div>

            {/* Resize handle: left sidebar width */}
            <div className="resize-handle-col"
              onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'col-fssidebar', startX: e.clientX, startY: e.clientY, startVal: fsSidebarWidth }; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none' }}>
              <div className="resize-bar" style={{ width: '3px', height: '48px' }} />
            </div>
          </>
        )}

        {/* CENTER: Code Editor + Right Column (Developer) OR Code top / Console bottom (Minimal) */}
        {(visiblePanels.code || visiblePanels.output || (visiblePanels.diagram && viewMode === 'developer')) && (
        <div ref={centerRef} className={`flex-1 ${viewMode === 'minimal' ? 'flex flex-col' : 'flex'} overflow-hidden gap-[3px] min-w-0`}>

        {/* Code Editor */}
        {visiblePanels.code && (
          <div className={editorBox.className} style={editorBox.style}>
            {/* Code editor area */}
            <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
              <input ref={fileInputRef} type="file" className="hidden" aria-hidden="true" onChange={handleCodeFileChange} />
              <input ref={teacherZipInputRef} type="file" accept=".zip" className="hidden" aria-hidden="true" onChange={e => void handleTeacherZipChange(e)} />
              <div className="bg-slate-900 py-1.5 px-4 border-b border-slate-700 text-slate-400 text-xs flex-shrink-0">
                <div className="flex justify-between items-center gap-3">
                  <div className="min-w-0 flex items-baseline gap-2">
                    <div className="font-bold uppercase tracking-wider flex-shrink-0 flex items-center gap-1.5">
                      {editorSlot === 'tab' && tabStrip}
                      {openFilePath && (
                        <button type="button" onClick={() => void handleCloseFile()}
                          title="Close file" aria-label="Close file"
                          className="text-slate-500 hover:text-red-400 transition-colors self-center flex-shrink-0">
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                      {isUnsaved && <span className="inline-block w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" title="Unsaved changes" />}
                      {isParsonsChallenge ? 'Parsons Problem'
                        // The Code tab already says what the panel is.
                        : editorSlot === 'tab' ? (openFilePath ? codeFileName : '')
                        : `Code Editor${openFilePath ? ` (${codeFileName})` : ''}`}
                    </div>
                    <div className="normal-case tracking-normal text-[11px] text-slate-500 truncate">
                      {isParsonsChallenge
                        ? 'Put the lines in order, hide any that do not belong, then Submit'
                        : codeStatus}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* Editor font size dropdown — also sizes Parsons fragments */}
                    <select
                      value={editorFontSize}
                      onChange={e => {
                        const sz = parseInt(e.target.value, 10)
                        setEditorFontSize(sz)
                        editorRef.current?.updateOptions({ fontSize: sz })
                      }}
                      title="Editor font size"
                      className="bg-slate-800 border border-slate-600 rounded text-[11px] text-slate-300 px-1.5 py-0.5 focus:outline-none hover:border-slate-400 cursor-pointer"
                    >
                      {EDITOR_FONT_SIZES.map(sz => (
                        <option key={sz} value={sz}>{sz}px</option>
                      ))}
                    </select>
                    {!isParsonsChallenge && (
                    <div ref={bpToolMenuRef} className="relative">
                      <button
                        type="button"
                        title="Breakpoints"
                        aria-label="Breakpoints"
                        onClick={() => setIsBpToolMenuOpen(o => !o)}
                        disabled={breakpoints.size === 0}
                        className="icon-button"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="7" strokeWidth="2" />
                        </svg>
                      </button>
                      {isBpToolMenuOpen && (
                        <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-lg border border-slate-600 bg-slate-800 shadow-xl py-1">
                          {([
                            { key: 'remove' as const, label: 'Remove all breakpoints' },
                            { key: 'disable' as const, label: 'Disable all' },
                            { key: 'enable' as const, label: 'Enable all' },
                          ]).map(({ key, label }) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                if (key === 'remove') commitBreakpoints(new Map())
                                else setAllBreakpointsEnabled(key === 'enable')
                                setIsBpToolMenuOpen(false)
                              }}
                              className="w-full px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700 transition-colors"
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    )}
                    {!isParsonsChallenge && (
                    <SaveSplitButton
                      mode={saveMode}
                      onModeChange={setSaveMode}
                      onSave={() => void handleSaveCode()}
                      onSaveAs={handleSaveCodeAs}
                      disabled={!hasCode || isRunning}
                      // Book edit mode saves into the book's own files: no new names there.
                      saveOnly={isBookEditMode}
                    />
                    )}
                    {!isBookEditMode && (
                    <IconButton title="Share your code" onClick={() => void openShareDialog({ scope: 'file' })}>
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12s-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                      </svg>
                    </IconButton>
                    )}
                    {!isRunning && (
                      <button type="button" onClick={toggleEditorFullScreen}
                        title={isEditorFullScreen ? 'Exit full-screen editor (F11)' : 'Full-screen editor (F11)'}
                        aria-label={isEditorFullScreen ? 'Exit full-screen editor' : 'Full-screen editor'}
                        aria-pressed={isEditorFullScreen}
                        className={`p-0.5 transition-colors ${isEditorFullScreen ? 'text-emerald-300 hover:text-emerald-200' : 'text-slate-400 hover:text-slate-200'}`}>
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                            d={isEditorFullScreen ? 'M8 4v4H4M16 4v4h4M8 20v-4H4M16 20v-4h4' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
                        </svg>
                      </button>
                    )}
                    {canCollapseEditor && (
                      <FoldButton collapsed={isEditorCollapsed} towards="up" label="editor" onToggle={toggleEditorCollapsed} />
                    )}
                  </div>
                </div>
                {/* Parsons authoring (book edit mode): the answer, its lines' roles, a preview */}
                {isBookEditMode && activeBookChallenge?.typ === 'parsons' && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5 pt-1.5 border-t border-slate-700/60 normal-case tracking-normal">
                    <div className="flex items-center rounded overflow-hidden border border-slate-700" role="group" aria-label="Parsons view">
                      <button type="button" onClick={() => void leaveParsonsPreview()} disabled={isCodeSourceLocked} aria-pressed={!parsonsPreview}
                        title="The answer: the program in order, its lines marked by role"
                        className={`px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${!parsonsPreview ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                        Answer
                      </button>
                      <button type="button" onClick={() => void enterParsonsPreview()} disabled={isCodeSourceLocked} aria-pressed={parsonsPreview}
                        title="Try the puzzle as a student sees it (saves the answer first)"
                        className={`px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${parsonsPreview ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                        Preview as student
                      </button>
                    </div>
                    {!parsonsPreview && (
                      <div className="flex items-center gap-1" role="group" aria-label="Mark the selected lines">
                        <span className="text-[10px] text-slate-500">Selected lines:</span>
                        {([
                          { role: 'fixed' as const, label: 'Fixed', title: 'Fixed — the line stays where it is', cls: 'parsons-role-btn-fixed' },
                          { role: 'movable' as const, label: 'Movable', title: 'Movable — the student puts it in order', cls: 'parsons-role-btn-movable' },
                          { role: 'distractor' as const, label: 'Distractor', title: 'Distractor — a wrong line the student should hide', cls: 'parsons-role-btn-distractor' },
                        ]).map(b => (
                          <button key={b.role} type="button" title={`${b.title} (also on the right-click menu)`}
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => applyParsonsRole(b.role)} disabled={isRunning}
                            className={`parsons-role-btn ${b.cls} px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors disabled:opacity-40`}>
                            {b.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <label className="flex items-center gap-1 text-[11px] text-slate-400"
                      title="Given: lines appear at their indentation and the student only orders them. Student sets it: lines start unindented and the student indents them too.">
                      Indentation
                      <select value={activeBookChallenge.parsons?.indent ?? 'student'} disabled={isRunning}
                        onChange={e => void handleParsonsIndentChange(e.target.value as 'given' | 'student')}
                        className="bg-slate-800 border border-slate-600 rounded text-[11px] text-slate-300 px-1 py-0.5 focus:outline-none">
                        <option value="given">given</option>
                        <option value="student">student sets it</option>
                      </select>
                    </label>
                    {parsonsAuthoringSummary && (
                      <span className="text-[10px] text-slate-500">
                        {parsonsAuthoringSummary.blocks > 1 ? `${parsonsAuthoringSummary.blocks} blocks · ` : ''}
                        {parsonsAuthoringSummary.toPlace} line{parsonsAuthoringSummary.toPlace === 1 ? '' : 's'} to place
                        {' · '}{parsonsAuthoringSummary.distractors} distractor{parsonsAuthoringSummary.distractors === 1 ? '' : 's'}
                      </span>
                    )}
                    {parsonsAuthoringSummary && parsonsAuthoringSummary.warnings.length > 0 && (
                      <span className="text-[10px] text-amber-400" title={parsonsAuthoringSummary.warnings.join('\n')}>
                        ⚠ {parsonsAuthoringSummary.warnings[0]}
                        {parsonsAuthoringSummary.warnings.length > 1 ? ` (+${parsonsAuthoringSummary.warnings.length - 1} more)` : ''}
                      </span>
                    )}
                  </div>
                )}
                {/* Starter / Solution tabs (book edit mode) */}
                {isBookEditMode && activeBookChallenge && activeBookChallenge.typ !== 'parsons' && (
                  <div className="flex items-center gap-2 mt-1.5 pt-1.5 border-t border-slate-700/60">
                    <div className="flex items-center rounded overflow-hidden border border-slate-700">
                      <button type="button" onClick={() => void switchEditorTab('starter')} disabled={isCodeSourceLocked}
                        className={`px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${editorTab === 'starter' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                        Starter
                      </button>
                      <button type="button" onClick={() => void switchEditorTab('solution')} disabled={isCodeSourceLocked}
                        className={`px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${editorTab === 'solution' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                        Solution
                      </button>
                    </div>
                    <button type="button" onClick={() => void copyFromOtherTab()} disabled={isCodeSourceLocked}
                      title={editorTab === 'starter' ? 'Overwrite the starter with the solution code' : 'Overwrite the solution with the starter code'}
                      className="text-[11px] text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded border border-slate-700 hover:border-slate-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                      {editorTab === 'starter' ? 'Copy from solution' : 'Copy from starter'}
                    </button>
                    {editorTab === 'solution' && (
                      <span className="text-[10px] text-emerald-400/80">Editing the reference solution</span>
                    )}
                  </div>
                )}
              </div>
              <div className={`flex-1 overflow-hidden relative ${isEditorCollapsed ? 'hidden' : ''}`}>
                {/* Monaco stays mounted even with no file open (placeholder overlays it)
                    to avoid the editor-dispose "Canceled" churn on every navigation.
                    Folding the editor hides it for the same reason. */}
                {!isEditorReady && openFilePath !== null && (
                  <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm z-10">Loading Monaco editor...</div>
                )}
                <Editor
                  height="100%"
                  language="python"
                  theme={theme === 'light' ? 'as-tracer-light' : 'as-tracer-dark'}
                  value={codeText}
                  onChange={handleEditorChange}
                  beforeMount={handleEditorBeforeMount}
                  onMount={handleEditorMount}
                  options={{
                    glyphMargin: true,
                    minimap: { enabled: false },
                    lineNumbersMinChars: 4,
                    // Room for a Parsons answer's role marks beside the line numbers.
                    lineDecorationsWidth: isParsonsAuthoring ? 18 : 10,
                    scrollBeyondLastLine: false,
                    smoothScrolling: true,
                    // Indentation is the model's, set per file by applyEditorIndent.
                    detectIndentation: false,
                    fontSize: editorFontSize,
                    padding: { top: 14, bottom: 18 },
                    renderLineHighlight: 'none',
                    wordWrap: 'off',
                    readOnly: isRunning,
                  }}
                />
                {/* A Parsons activity replaces the editor. Monaco stays mounted
                    underneath for the same dispose-churn reason as above. */}
                {isParsonsChallenge && parsonsProblem && parsonsArrangement && (
                  <div className="absolute inset-0 z-20">
                    <ParsonsView
                      problem={parsonsProblem}
                      arrangement={parsonsArrangement}
                      onChange={next => applyParsonsArrangement(parsonsProblem, next)}
                      feedback={parsonsFeedback}
                      onShuffle={handleParsonsShuffle}
                      monaco={monacoRef.current}
                      highlightPython={(activeBookChallenge?.py ?? '').toLowerCase().endsWith('.py')}
                      fontSize={editorFontSize}
                      disabled={isRunning}
                      activeLine={isRunning ? currentLine : -1}
                    />
                  </div>
                )}
                {readOnlyFileView && (
                  <div className="absolute inset-0 z-30 flex flex-col bg-slate-950" role="region" aria-label={`File ${readOnlyFileView.name}`}>
                    <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-700 text-[11px] text-slate-400">
                      <button type="button" onClick={() => setReadOnlyFileView(null)}
                        className="flex flex-shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-600 px-2 py-0.5 text-slate-200 hover:border-slate-400">
                        <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                        </svg>
                        {isParsonsChallenge ? 'Back to the puzzle' : 'Back to your program'}
                      </button>
                      <span className="font-mono text-slate-200 truncate">{readOnlyFileView.name}</span>
                      <span className="truncate" title={readOnlyFileNote}>{readOnlyFileNote}</span>
                    </div>
                    <pre className="flex-1 overflow-auto p-3 font-mono text-slate-200 whitespace-pre" style={{ fontSize: editorFontSize }}>
                      {readOnlyFileView.text ?? 'This file is not text, so it cannot be shown here. Use the file panel to download it.'}
                    </pre>
                  </div>
                )}
                {openFilePath === null && !isParsonsChallenge && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-500 bg-slate-950 z-20">
                    <svg className="w-10 h-10 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="text-sm">Open a file to start editing</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Resize handle: code ↔ right column (developer) or code ↔ console row (minimal) */}
        {viewMode === 'developer' && visiblePanels.code && hasRightCol && !isTabGrouped && !isEditorFullScreen && (
          <div className="resize-handle-col"
            onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'col-main', startX: e.clientX, startY: e.clientY, startVal: leftWidth }; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none' }}>
            <div className="resize-bar" style={{ width: '3px', height: '48px' }} />
          </div>
        )}
        {viewMode === 'minimal' && visiblePanels.code && visiblePanels.output && !isEditorCollapsed && !isOutputHeaderOnly && !isTabGrouped && !isEditorFullScreen && (
          <div className="resize-handle-row"
            onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-center', startX: e.clientX, startY: e.clientY, startVal: centerVerticalSplit }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
            <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
          </div>
        )}

        {/* Resize handle: the panel left out of the tab group ↔ the group. It
            drives the same split as the handles above. */}
        {isTabGrouped && hasGroupLead && (viewMode === 'developer' ? (
          <div className="resize-handle-col" style={{ order: 2 }}
            onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'col-main', startX: e.clientX, startY: e.clientY, startVal: leftWidth }; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none' }}>
            <div className="resize-bar" style={{ width: '3px', height: '48px' }} />
          </div>
        ) : (
          <div className="resize-handle-row" style={{ order: 2 }}
            onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-center', startX: e.clientX, startY: e.clientY, startVal: centerVerticalSplit }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
            <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
          </div>
        ))}

        {/* RIGHT COLUMN (developer) — Console Output (top) + Structure (bottom).
            In minimal mode, the right column is just the Console rendered directly inside the flex-col center. */}
        {(viewMode === 'developer' ? hasRightCol : visiblePanels.output) && (
          <div ref={rightColRef}
            // Full screen hides the output rather than unmounting it, so the
            // console's transcript and the drawing are there to come back to.
            className={isEditorFullScreen ? 'hidden' : isTabGrouped ? 'contents'
              : `${outputHasSplitHeight || isOutputHeaderOnly ? 'flex-shrink-0' : 'flex-1'} ${PANEL_CARD} flex flex-col overflow-hidden min-w-0`}
            style={isEditorFullScreen || isTabGrouped ? undefined
              : outputHasSplitHeight
                ? { height: `calc(${100 - centerVerticalSplit}% - 3px)`, width: '100%' }
                : isOutputHeaderOnly ? { width: '100%' } : undefined}>

            {/* OUTPUT REGION — Console (top) + Display (bottom), one draggable split.
                Every kind of visual output lands in the Display pane, so the console
                and the drawing are always on screen together. */}
            {visiblePanels.output && (
              <div ref={outputPaneRef} className={isTabGrouped ? 'contents' : 'flex flex-col overflow-hidden min-h-0 flex-shrink-0'}
                style={isTabGrouped ? undefined : { height: isOutputHeaderOnly ? undefined : '100%' }}>

              {/* Folded, the console shrinks to its header: its tabs unmount and
                  the terminal (which holds its buffer) is only hidden. */}
              <div className={consoleSlot !== null ? groupedBox(consoleSlot).className : 'flex flex-col overflow-hidden min-h-0 flex-shrink-0'}
                style={consoleSlot !== null ? groupedBox(consoleSlot).style
                  : { height: isConsoleCollapsed ? undefined : showDisplayPane ? `calc(${effectiveDisplaySplit}% - 3px)` : '100%' }}>
                <div className="bg-slate-900 py-2 px-3 border-b border-slate-700 flex-shrink-0 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                  {consoleSlot === 'tab' && tabStrip}
                  {hasConsoleTabs ? (
                    <div className="flex rounded overflow-hidden border border-slate-700 text-[11px]" role="tablist" aria-label="Console views" onKeyDown={handleConsoleTabKeyDown}>
                      <button id="console-tab-console" type="button" role="tab" aria-selected={consoleTab === 'console'} aria-controls="console-panel-console" tabIndex={consoleTab === 'console' ? 0 : -1} onClick={() => setConsoleTab('console')}
                        className={`px-2.5 py-1 font-bold uppercase tracking-wider ${consoleTab === 'console' ? 'bg-teal-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                        Console
                      </button>
                      {appSettings.useFixedInputs && (
                        <button id="console-tab-inputs" type="button" role="tab" aria-selected={consoleTab === 'inputs'} aria-controls="console-panel-inputs" tabIndex={consoleTab === 'inputs' ? 0 : -1} onClick={() => setConsoleTab('inputs')}
                          className={`px-2.5 py-1 font-bold uppercase tracking-wider ${consoleTab === 'inputs' ? 'bg-teal-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                          Inputs
                        </button>
                      )}
                      {isBookEditMode && activeBookChallenge && (
                        <button id="console-tab-tests" type="button" role="tab" aria-selected={consoleTab === 'tests'} aria-controls="console-panel-tests" tabIndex={consoleTab === 'tests' ? 0 : -1} onClick={() => setConsoleTab('tests')}
                          className={`px-2.5 py-1 font-bold uppercase tracking-wider ${consoleTab === 'tests' ? 'bg-amber-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                          Tests
                        </button>
                      )}
                      {traceSession && (
                        <button id="console-tab-trace-table" type="button" role="tab" aria-selected={consoleTab === 'trace-table'} aria-controls="console-panel-trace-table" tabIndex={consoleTab === 'trace-table' ? 0 : -1} onClick={() => setConsoleTab('trace-table')}
                          className={`px-2.5 py-1 font-bold uppercase tracking-wider ${consoleTab === 'trace-table' ? 'bg-sky-700/60 text-sky-100' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                          Trace Table
                        </button>
                      )}
                    </div>
                  ) : consoleSlot !== 'tab' && (
                    <div className="font-bold uppercase tracking-wider text-xs text-teal-400">Console Output</div>
                  )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(consoleTab === 'console') && (
                      <>
                        <button type="button" onClick={() => void copyConsoleOutput()}
                          title={consoleCopied ? 'Copied' : 'Copy the console output to the clipboard (or Ctrl+C with text selected)'}
                          aria-label={consoleCopied ? 'Copied' : 'Copy console output'}
                          className={`rounded border border-slate-600 p-1 transition-colors hover:border-teal-500 hover:text-teal-300 ${consoleCopied ? 'text-teal-300' : 'text-slate-400'}`}>
                          {consoleCopied ? (
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          )}
                        </button>
                        <label className="text-[10px] text-slate-500 uppercase tracking-wider">Size</label>
                        <select
                          value={consoleFontSize}
                          onChange={e => setConsoleFontSize(Number(e.target.value))}
                          title="Console font size"
                          className="bg-slate-800 border border-slate-600 rounded text-[11px] text-slate-300 px-1 py-0.5 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-500"
                        >
                          {[9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24].map(s => (
                            <option key={s} value={s}>{s}px</option>
                          ))}
                        </select>
                      </>
                    )}
                    {canCollapseConsole && (
                      // With a Display pane below, the console folds up to its
                      // header; without one the panel folds down to the bottom.
                      <FoldButton collapsed={isConsoleCollapsed} towards={showDisplayPane ? 'up' : 'down'} label="console" onToggle={toggleConsoleCollapsed} />
                    )}
                  </div>
                </div>
                {/* Inputs tab (fixed inputs) */}
                {appSettings.useFixedInputs && consoleTab === 'inputs' && !isConsoleCollapsed && (
                  <div id="console-panel-inputs" role="tabpanel" aria-labelledby="console-tab-inputs" className="flex flex-col flex-1 min-h-0 overflow-hidden bg-slate-900/40 p-3 gap-2">
                    <p className="text-xs text-slate-400 leading-relaxed flex-shrink-0">
                      One input value per line. Fed automatically to <code className="rounded bg-slate-700 px-1 text-emerald-300">input()</code> calls in order.
                    </p>
                    <textarea
                      value={fixedInputsText}
                      onChange={e => {
                        setFixedInputsText(e.target.value)
                        persistFixedInputs(activeFilesystemId, e.target.value)
                      }}
                      className="flex-1 min-h-0 bg-slate-900 border border-slate-700 rounded p-2 font-mono text-xs text-slate-200 resize-none focus:outline-none focus:ring-1 focus:ring-emerald-500 leading-relaxed"
                      placeholder="Enter inputs, one per line..."
                      spellCheck={false}
                    />
                  </div>
                )}
                {/* Tests tab (book edit mode) */}
                {isBookEditMode && activeBookChallenge && consoleTab === 'tests' && !isConsoleCollapsed && (
                  <div id="console-panel-tests" role="tabpanel" aria-labelledby="console-tab-tests" className="flex flex-col flex-1 min-h-0 overflow-hidden bg-slate-900/30">
                    {activeBookChallenge.typ === 'parsons' ? (
                      <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center">
                        <p className="text-slate-400 text-xs leading-relaxed max-w-sm">
                          A <span className="text-slate-200 font-semibold">Parsons puzzle</span> needs no tests: Submit checks the order
                          of the student's lines against the answer in the editor. Mark lines Fixed, Movable or Distractor above the
                          code, then try it with <span className="text-slate-200 font-semibold">Preview as student</span>.
                        </p>
                      </div>
                    ) : (activeBookChallenge.isExample === true || activeBookChallenge.isExample === 'True') ? (
                      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
                        <p className="text-slate-400 text-xs leading-relaxed max-w-xs">
                          Tests are disabled because this exercise is marked as an <span className="text-slate-200 font-semibold">example</span>.
                          Examples are just demonstrated, not tested.
                        </p>
                        <button type="button" onClick={() => void handleSetExerciseType(activeBookChallenge!.id, 'task')}
                          className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors">
                          Convert to task
                        </button>
                      </div>
                    ) : (
                      <TestEditor
                        tests={activeBookChallenge.tests ?? []}
                        onChange={handleTestsChange}
                        onRunTests={() => void handleSubmit()}
                        isRunning={isTestRunning}
                      />
                    )}
                  </div>
                )}
                {traceSession && consoleTab === 'trace-table' && !isConsoleCollapsed && (
                  <div id="console-panel-trace-table" role="tabpanel" aria-labelledby="console-tab-trace-table" className="flex-1 min-h-0 overflow-hidden bg-slate-900/30 p-2">
                    <TraceTable session={traceSession} />
                  </div>
                )}
                {/* Console content — kept mounted (preserves terminal buffer); hidden when Inputs/Tests tab is active */}
                <div id="console-panel-console" role={hasConsoleTabs ? 'tabpanel' : undefined} aria-labelledby={hasConsoleTabs ? 'console-tab-console' : undefined} className={consoleTab !== 'console' || isConsoleCollapsed ? 'hidden' : 'flex flex-col flex-1 min-h-0 overflow-hidden'}>
                  {appSettings.inputMode === 'inline-console' ? (
                    <div className="flex-1 min-h-0 overflow-hidden">
                      <ConsoleTerminal
                        ref={consoleTermRef}
                        inputRequest={inputRequest}
                        onInput={handleInputSubmit}
                        onStop={forceStop}
                        fontSize={consoleFontSize}
                        theme={theme}
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col flex-1 overflow-hidden bg-slate-900/40 min-h-0">
                      <div ref={outputRef} className="flex-1 overflow-y-auto font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap break-words p-3">
                        {outputLog || <span className="text-slate-500 italic">Console output will appear here.</span>}
                      </div>
                      {/* Inline input for input-bar mode */}
                      {inputRequest !== null && appSettings.inputMode === 'input-bar' && !(appSettings.useFixedInputs && fixedInputsQueueRef.current.length > 0) && (
                        <div className="flex-shrink-0 border-t border-amber-500/40 bg-slate-900/60 px-3 py-2 flex items-center gap-2">
                          <span className="flex-shrink-0 font-mono text-xs text-amber-300 truncate max-w-[200px]">
                            {inputRequest.prompt || '>>>'}
                          </span>
                          <input
                            key={inputRequest.id}
                            ref={inlineInputRef}
                            type="text"
                            value={inputValue}
                            className="flex-1 min-w-0 bg-transparent border-none outline-none font-mono text-xs text-white caret-amber-400"
                            placeholder="type here and press Enter…"
                            onChange={e => setInputValue(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handleInputSubmit() }}
                          />
                          <button type="button" onClick={forceStop}
                            className="flex-shrink-0 text-[10px] font-semibold text-red-400 hover:text-red-300 border border-slate-600 rounded px-1.5 py-0.5 transition-colors">
                            Stop
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Resize handle: console ↔ display */}
              {showDisplayPane && !isConsoleCollapsed && !isTabGrouped && (
                <div className="resize-handle-row flex-shrink-0"
                  onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-display', startX: e.clientX, startY: e.clientY, startVal: effectiveDisplaySplit }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
                  <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
                </div>
              )}

              {/* Display pane — stays mounted even with nothing to show, so a run can
                  start drawing into the canvases before React reveals the pane. */}
              <div className={displaySlot !== null ? groupedBox(displaySlot).className : showDisplayPane ? 'flex flex-1 flex-col min-h-0 overflow-hidden' : 'hidden'}
                style={displaySlot !== null ? groupedBox(displaySlot).style : undefined}>
                <DisplayPane
                  headerTabs={displaySlot === 'tab' ? tabStrip : undefined}
                  availableSurfaces={availableDisplaySurfaces}
                  activeSurface={activeDisplaySurface}
                  plotFigures={plotFigures}
                  onSelectSurface={setDisplaySurface}
                  zoom={displayZoom}
                  onZoomChange={setDisplayZoom}
                  mainThreadCanvasRef={mainThreadCanvasRef}
                  tkinterHostRef={setTkinterHost}
                  canvasPaneRef={canvasPaneRef}
                  onStdctxKeyDown={key => setStdctxKeyState(key, true)}
                  onStdctxKeyUp={key => setStdctxKeyState(key, false)}
                  resolveStdctxImageUri={resolveStdctxImageUri}
                  turtleSvg={displayedTurtleSvg}
                  scrubCount={scrubCount}
                  scrubberSurface={pyTurtleFrames > 0 ? 'tkinter' : 'turtle'}
                  showScrubber={showTurtleScrubber}
                  scrubStep={turtleScrubStep}
                  scrubPlaying={turtleScrubPlaying}
                  scrubSpeed={turtleScrubSpeed}
                  onScrubStepChange={s => { setTurtleScrubStep(s); turtleScrubLockedRef.current = s < scrubCount - 1 }}
                  onScrubTogglePlay={() => { if (turtleScrubPlaying) { setTurtleScrubPlaying(false) } else { turtleScrubLockedRef.current = true; if (turtleScrubStep >= scrubCount - 1) setTurtleScrubStep(0); setTurtleScrubPlaying(true) } }}
                  onScrubSpeedChange={s => setTurtleScrubSpeed(s)}
                  onScrubClose={closeTurtleScrubber}
                />
              </div>
              </div>
            )}

          </div>
        )}

        </div>
        )}
        {/* end center section */}

        {/* Resize handle: center ↔ right sidebar */}
        {hasRightSidebar && !rightSidebarCollapsed && (visiblePanels.code || hasRightCol) && (
          <div className="resize-handle-col"
            onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'col-rightsidebar', startX: e.clientX, startY: e.clientY, startVal: rightSidebarWidth }; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none' }}>
            <div className="resize-bar" style={{ width: '3px', height: '48px' }} />
          </div>
        )}

        {/* RIGHT SIDEBAR (collapsed rail) — mirrors the left sidebar's rail. */}
        {hasRightSidebar && rightSidebarCollapsed && (
          <div className="flex-shrink-0 bg-slate-800 rounded-lg shadow border border-slate-700 flex flex-col overflow-hidden"
            style={{ width: 32 }}>
            <button type="button" title="Expand sidebar"
              onClick={() => setRightSidebarCollapsed(false)}
              className="flex flex-col items-center gap-2 py-2 text-slate-400 hover:text-slate-200 transition-colors">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
              {hasBookPanel && (
                <svg className="h-4 w-4 text-emerald-500/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <title>Learning book</title>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.5A5 5 0 007 5H4v12h3a5 5 0 015 1.5A5 5 0 0117 17h3V5h-3a5 5 0 00-5 1.5zm0 0V19" />
                </svg>
              )}
              {visiblePanels.teacherTools && (
                <svg className="h-4 w-4 text-amber-400/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <title>Teacher Tools</title>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l6.16-3.42A12 12 0 0112 21a12 12 0 01-6.16-10.42L12 14z" />
                </svg>
              )}
              {visiblePanels.diagram && (
                <svg className="h-4 w-4 text-emerald-400/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <title>Structure</title>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h6v4H4zM14 14h6v4h-6zM7 10v4h7" />
                </svg>
              )}
            </button>
          </div>
        )}

        {/* RIGHT SIDEBAR — Learning book (top) · Teacher Tools · Structure.
            One card with one collapse control, exactly like the left sidebar. The
            last visible section fills the leftover height; those above it are
            sized in px and each scrolls its own content. */}
        {hasRightSidebar && !rightSidebarCollapsed && (
          <div className="flex-shrink-0 bg-slate-800 rounded-lg shadow border border-slate-700 flex flex-col overflow-hidden min-h-0"
            style={{ width: rightSidebarWidth }}>

            {/* Sidebar collapse strip — present whenever the sidebar has anything at all */}
            <div className="bg-slate-900 px-2 py-1 border-b border-slate-700 flex items-center justify-start flex-shrink-0">
              <button type="button" title="Collapse sidebar"
                onClick={() => setRightSidebarCollapsed(true)}
                className="text-slate-400 hover:text-slate-200 p-0.5">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <div className="flex-1 min-h-0 flex flex-col">

            {/* Learning book — always the top section, 75% of the stack by default */}
            {hasBookPanel && (
              <>
                <div ref={bookSecRef}
                  className={lastRightSection === 'book' ? 'flex flex-1 flex-col overflow-hidden min-h-0' : 'flex flex-col overflow-hidden flex-shrink-0 min-h-0'}
                  style={lastRightSection === 'book' ? undefined : { height: bookSectionHeight ?? '75%' }}>
                  <BookPanel
                    navState={bookNavState}
                    onNavStateChange={handleBookNavStateChange}
                    onEnterChallenge={(bookUrl, rootBookUrl, challenge, forceReset) => void handleEnterChallenge(bookUrl, rootBookUrl, challenge, forceReset)}
                    onClose={handleCloseBook}
                    testResult={testResult}
                    isTestRunning={isTestRunning}
                    testStatus={testRunnerStatus}
                    onClearTestResult={() => setTestResult(null)}
                    completedChallenges={completedChallenges}
                    editMode={isBookEditMode}
                    editManifest={editManifest}
                    transientTicks={transientTicks}
                    onAddExercise={(afterId, kind) => void handleAddExercise(afterId, kind)}
                    onDeleteExercise={(id) => void handleDeleteExercise(id)}
                    onMoveExercise={(id, dir) => void handleMoveExercise(id, dir)}
                    onRenameExercise={handleRenameExercise}
                    onSetExerciseType={(id, kind) => void handleSetExerciseType(id, kind)}
                    onSaveGuide={handleSaveGuide}
                    onCreateStudentLink={({ id, bookLabel }) => setStudentLinkRequest({
                      source: { rootUrl: bookNavState.rootUrl, label: bookLabel },
                      targetId: id,
                    })}
                    onResetBook={(clearProgress) => void handleResetBook(clearProgress)}
                  />
                </div>
                {lastRightSection !== 'book' && (
                  <div className="resize-handle-row flex-shrink-0"
                    onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-booksec', startX: e.clientX, startY: e.clientY, startVal: bookSecRef.current?.getBoundingClientRect().height ?? 0 }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
                    <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
                  </div>
                )}
              </>
            )}

            {/* Teacher Tools */}
            {visiblePanels.teacherTools && (
              <>
                <div
                  className={lastRightSection === 'teacher' ? 'flex flex-1 flex-col overflow-hidden min-h-0' : 'flex flex-col overflow-hidden flex-shrink-0 min-h-0'}
                  style={lastRightSection === 'teacher' ? undefined : { height: teacherSectionHeight }}>
                  <TeacherToolsPanel
                  isEditing={isBookEditMode}
                  bookName={bookName}
                  folderConnected={!!bookEditSession?.folderHandle}
                  isVerifying={isVerifyingSolutions}
                  onNewBook={() => void handleNewBook()}
                  browserBookCount={authoredBooks.length}
                  onContinueBrowserBook={() => void handleContinueAuthoredBook()}
                  onOpenZip={handleOpenBookZip}
                  onConnectFolder={() => void handleConnectBookFolder()}
                  onExportZip={() => void handleExportBookZip()}
                  onReloadFolder={() => void handleReloadBookFolder()}
                  onCloseBook={handleCloseBook}
                  onOpenJsonEditor={handleOpenBookJsonEditor}
                  onVerifyAll={() => void handleVerifyAllSolutions()}
                  onCreateStudentLink={() => setStudentLinkRequest({ source: null, targetId: null })}
                  onShareBook={() => void openShareDialog()}
                  />
                </div>
                {lastRightSection !== 'teacher' && (
                  <div className="resize-handle-row flex-shrink-0"
                    onMouseDown={e => { e.preventDefault(); resizeDragRef.current = { type: 'row-teachersec', startX: e.clientX, startY: e.clientY, startVal: teacherSectionHeight }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none' }}>
                    <div className="resize-bar" style={{ height: '3px', width: '48px' }} />
                  </div>
                )}
              </>
            )}

            {/* Structure — always last, so it takes the leftover height */}
            {visiblePanels.diagram && (
              <div className="flex flex-1 flex-col overflow-hidden min-h-0">
                {structurePanelInner}
              </div>
            )}

            </div>
          </div>
        )}
      </div>

      <TabGroupDialog isOpen={isTabGroupDialogOpen} onClose={closeTabGroupDialog}
        tabGroup={tabGroup} onChange={setTabGroup} viewMode={viewMode} />
      <SettingsDialog isOpen={isSettingsOpen} settings={appSettings} onClose={() => setIsSettingsOpen(false)} onSettingsChange={setAppSettings} />
      <ExecutionModeDialog isOpen={isExecutionDialogOpen} onClose={closeExecutionDialog}
        runtimePreference={runtimePreference} selectedRuntime={selectedRuntime}
        onSelectRuntime={key => { setRuntimePreference(key); closeExecutionDialog() }}
        isPygameLocked={isPygameLocked || isTurtleLocked || isTkinterLocked}
        lockedLibrary={isPygameLocked ? 'pygame' : isTkinterLocked ? 'tkinter' : 'turtle'}
        traceWorkerAvailable={canUseTraceWorker} />

      {showBookJsonEditor && editManifest && (
        <BookJsonEditor
          manifest={editManifest}
          theme={theme}
          onSave={handleBookJsonSave}
          onClose={() => setShowBookJsonEditor(false)}
        />
      )}

      {shareSource && (
        <ShareCodeDialog
          source={shareSource}
          bookEditMode={isBookEditMode}
          onOpenStudentLinks={() => setStudentLinkRequest({ source: null, targetId: null })}
          onContinueToStudentLink={found => setStudentLinkRequest({
            source: null, targetId: null, pending: { type: 'book', url: found.url, label: found.label },
          })}
          onClose={() => setShareSource(null)}
        />
      )}
      {studentLinkRequest && (
        <StudentLinkDialog
          initialSource={studentLinkRequest.source}
          initialTargetId={studentLinkRequest.targetId}
          pending={studentLinkRequest.pending}
          onExportZip={bookEditSession ? () => void handleExportBookZip() : null}
          onClose={() => setStudentLinkRequest(null)}
        />
      )}

      {htmlPreview && (
        <HtmlPreviewDialog
          name={htmlPreview.name}
          path={htmlPreview.path}
          url={htmlPreview.url}
          onRefresh={refreshHtmlPreview}
          onClose={() => setHtmlPreview(null)}
        />
      )}

      {/* Code file save dialog */}
      {showCodeSaveDialog && pendingCodeLoad && (
        <SaveFileDialog
          fsId={activeFilesystemId}
          initialPath={openFilePath ? openFilePath.substring(0, openFilePath.lastIndexOf('/')) || '/' : currentWorkingDir}
          initialName={pendingCodeLoad.name}
          title={pendingCodeLoad.name ? `Save "${pendingCodeLoad.name}"` : 'Save File'}
          onSave={(p, n) => void handleCodeSaveDialogSave(p, n)}
          onCancel={() => { setShowCodeSaveDialog(false); setPendingCodeLoad(null) }}
        />
      )}

      {/* Save as: a new name or folder for the editor's code */}
      {showSaveAsDialog && (
        <SaveFileDialog
          fsId={activeFilesystemId}
          initialPath={openFilePath ? openFilePath.substring(0, openFilePath.lastIndexOf('/')) || '/' : currentWorkingDir}
          initialName={codeFileName || DEFAULT_CODE_FILENAME}
          title="Save as"
          onSave={(p, n) => void handleSaveAsDialogSave(p, n)}
          onCancel={() => setShowSaveAsDialog(false)}
        />
      )}

      {/* Right-click breakpoint context menu */}
      {bpMenu && (() => {
        const line = bpMenu.line
        const bp = breakpointsRef.current.get(line)
        const itemClass = 'w-full px-3 py-2 text-left text-slate-200 hover:bg-slate-700 transition-colors'
        return (
          <div
            ref={bpMenuRef}
            className="fixed z-[70] w-56 rounded-lg border border-slate-600 bg-slate-800 shadow-2xl py-1 text-sm"
            style={{ left: bpMenu.x, top: bpMenu.y }}
          >
            <div className="px-3 py-1.5 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-700">Line {line}</div>
            {bp ? (
              <>
                <button type="button" className={itemClass}
                  onClick={() => { setBreakpointAt(line, { ...bp, enabled: !bp.enabled }); setBpMenu(null) }}>
                  {bp.enabled ? 'Disable breakpoint' : 'Enable breakpoint'}
                </button>
                <button type="button" className={itemClass}
                  onClick={() => { setBpMenu(null); void editBreakpointConditionAt(line) }}>
                  {bp.condition.trim() ? 'Edit condition…' : 'Add condition…'}
                </button>
                <button type="button" className="w-full px-3 py-2 text-left text-red-300 hover:bg-slate-700 transition-colors"
                  onClick={() => { removeBreakpointAt(line); setBpMenu(null) }}>
                  Delete breakpoint
                </button>
              </>
            ) : (
              <>
                <button type="button" className={itemClass}
                  onClick={() => { setBreakpointAt(line, { enabled: true, condition: '' }); setBpMenu(null) }}>
                  Add breakpoint
                </button>
                <button type="button" className={itemClass}
                  onClick={() => { setBpMenu(null); void editBreakpointConditionAt(line) }}>
                  Add conditional breakpoint…
                </button>
              </>
            )}
          </div>
        )
      })()}
    </div>
  )
}
