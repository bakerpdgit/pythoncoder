import { THEME_STORAGE_KEY, NOTES_STORAGE_KEY, SETTINGS_STORAGE_KEY } from '../constants'
import { NO_TAB_GROUP, sanitiseTabGroup } from './tabGroup'
import type { Theme, AppSettings, BookNavState, DisplayZoom, InputMode, NamedLayout, LayoutPrefs, PanelVisibility, TurtleMode, ViewMode } from '../types'
import type { ParsonsArrangement } from './parsons'

const EDITOR_FONT_SIZE_KEY = 'coder_editor_font_size'
const CONSOLE_FONT_SIZE_KEY = 'coder_console_font_size'

export const getStoredEditorFontSize = (): number => {
  try {
    const v = localStorage.getItem(EDITOR_FONT_SIZE_KEY)
    const n = v ? parseInt(v, 10) : 14
    return isNaN(n) ? 14 : Math.max(8, Math.min(40, n))
  } catch { return 14 }
}

export const persistEditorFontSize = (size: number): void => {
  try { localStorage.setItem(EDITOR_FONT_SIZE_KEY, String(size)) } catch { /* ignore */ }
}

export const getStoredConsoleFontSize = (): number => {
  try {
    const v = localStorage.getItem(CONSOLE_FONT_SIZE_KEY)
    const n = v ? parseInt(v, 10) : 13
    return isNaN(n) ? 13 : Math.max(8, Math.min(32, n))
  } catch { return 13 }
}

export const persistConsoleFontSize = (size: number): void => {
  try { localStorage.setItem(CONSOLE_FONT_SIZE_KEY, String(size)) } catch { /* ignore */ }
}

const DISPLAY_ZOOM_KEY = 'coder_display_zoom'

/** Zoom levels the Display pane offers besides Fit, as percentages of actual size. */
export const DISPLAY_ZOOM_LEVELS = [25, 50, 75, 100, 125, 150, 200, 300, 400]

export const getStoredDisplayZoom = (): DisplayZoom => {
  try {
    const n = Number(localStorage.getItem(DISPLAY_ZOOM_KEY))
    return DISPLAY_ZOOM_LEVELS.includes(n) ? n : 'fit'
  } catch { return 'fit' }
}

export const persistDisplayZoom = (zoom: DisplayZoom): void => {
  try { localStorage.setItem(DISPLAY_ZOOM_KEY, String(zoom)) } catch { /* ignore */ }
}

const FIXED_INPUTS_KEY_PREFIX = 'pythoncoder-fixed-inputs-'

export const getStoredFixedInputs = (fsId: string): string => {
  try {
    return localStorage.getItem(FIXED_INPUTS_KEY_PREFIX + fsId) ?? ''
  } catch {
    return ''
  }
}

export const persistFixedInputs = (fsId: string, text: string): void => {
  try {
    if (text) localStorage.setItem(FIXED_INPUTS_KEY_PREFIX + fsId, text)
    else localStorage.removeItem(FIXED_INPUTS_KEY_PREFIX + fsId)
  } catch { /* ignore */ }
}

const GITHUB_TOKEN_KEY = 'pythoncoder-github-token'

export const getStoredGitHubToken = (): string => {
  try {
    return localStorage.getItem(GITHUB_TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export const persistGitHubToken = (token: string): void => {
  try {
    if (token.trim()) localStorage.setItem(GITHUB_TOKEN_KEY, token.trim())
    else localStorage.removeItem(GITHUB_TOKEN_KEY)
  } catch { /* ignore */ }
}

const BOOK_NAV_KEY = 'pythoncoder-book-nav'

export const getStoredBookNavState = (): BookNavState | null => {
  try {
    const raw = localStorage.getItem(BOOK_NAV_KEY)
    return raw ? (JSON.parse(raw) as BookNavState) : null
  } catch {
    return null
  }
}

export const persistBookNavState = (state: BookNavState | null): void => {
  try {
    if (state) localStorage.setItem(BOOK_NAV_KEY, JSON.stringify(state))
    else localStorage.removeItem(BOOK_NAV_KEY)
  } catch {
    // ignore
  }
}

export const getStoredTheme = (): Theme => {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export const getStoredNoteOverrides = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export const persistNoteOverrides = (overrides: Record<string, string>): void => {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(overrides))
  } catch {
    // ignore storage errors
  }
}

const VALID_INPUT_MODES: InputMode[] = ['inline-console', 'input-bar', 'popup-dialog']
const VALID_TURTLE_MODES: TurtleMode[] = ['cpython', 'pyo-js-turtle', 'basthon-svg']

/**
 * The turtle setting is stored as `turtleEngine`. Settings saved before there
 * were three choices hold `turtleMode` instead, and since every setting is saved
 * together, the old default ('pyo-js-turtle') was saved by anyone who changed
 * anything else — it cannot be told apart from a deliberate choice, so it
 * becomes the new default. Choosing SVG was always deliberate, so it stays.
 */
export const storedTurtleMode = (parsed: { turtleEngine?: unknown; turtleMode?: unknown }): TurtleMode => {
  if (VALID_TURTLE_MODES.includes(parsed.turtleEngine as TurtleMode)) return parsed.turtleEngine as TurtleMode
  return parsed.turtleMode === 'basthon-svg' ? 'basthon-svg' : 'cpython'
}

export const getStoredSettings = (): AppSettings => {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return {
      turtleMode: storedTurtleMode(parsed),
      inputMode: VALID_INPUT_MODES.includes(parsed.inputMode) ? (parsed.inputMode as InputMode) : 'inline-console',
      useFixedInputs: parsed.useFixedInputs === true,
      inlineTraceValues: parsed.inlineTraceValues !== false,
      stayOnRunView: parsed.stayOnRunView === true,
      autocomplete: parsed.autocomplete !== false,
    }
  } catch {
    return { turtleMode: 'cpython', inputMode: 'inline-console', useFixedInputs: false, inlineTraceValues: true, stayOnRunView: false, autocomplete: true }
  }
}

const WATCHES_KEY = 'pythoncoder-watches'
const NAMED_LAYOUTS_KEY = 'pythoncoder-named-layouts'

export const getStoredWatches = (): string[] => {
  try {
    const raw = localStorage.getItem(WATCHES_KEY)
    return Array.isArray(JSON.parse(raw ?? 'null')) ? JSON.parse(raw!) : []
  } catch { return [] }
}

export const persistWatches = (watches: string[]): void => {
  try { localStorage.setItem(WATCHES_KEY, JSON.stringify(watches)) } catch { /* ignore */ }
}

export const getStoredNamedLayouts = (): NamedLayout[] => {
  try {
    const raw = localStorage.getItem(NAMED_LAYOUTS_KEY)
    return Array.isArray(JSON.parse(raw ?? 'null')) ? JSON.parse(raw!) : []
  } catch { return [] }
}

export const persistNamedLayouts = (layouts: NamedLayout[]): void => {
  try { localStorage.setItem(NAMED_LAYOUTS_KEY, JSON.stringify(layouts)) } catch { /* ignore */ }
}

const BOOK_COMPLETIONS_KEY = 'pythoncoder-book-completions'

export const getStoredCompletions = (): Record<string, boolean> => {
  try {
    const raw = localStorage.getItem(BOOK_COMPLETIONS_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch { return {} }
}

export const persistCompletion = (bookRootUrl: string, challengeId: string): void => {
  try {
    const completions = getStoredCompletions()
    completions[`${bookRootUrl}::${challengeId}`] = true
    localStorage.setItem(BOOK_COMPLETIONS_KEY, JSON.stringify(completions))
  } catch { /* ignore */ }
}

/** Forget every completion tick for one book (keys are `${rootUrl}::${id}`). */
export const clearCompletionsForBook = (bookRootUrl: string): void => {
  try {
    const completions = getStoredCompletions()
    const prefix = `${bookRootUrl}::`
    for (const key of Object.keys(completions)) {
      if (key.startsWith(prefix)) delete completions[key]
    }
    localStorage.setItem(BOOK_COMPLETIONS_KEY, JSON.stringify(completions))
  } catch { /* ignore */ }
}

/**
 * A student's in-progress Parsons arrangement, keyed exactly like completions
 * (`${rootUrl}::${challengeId}`) so ids with odd characters — tutorial 4 has
 * two with a trailing space — behave identically in both stores.
 */
const PARSONS_STATE_KEY = 'pythoncoder-parsons-state'

// Values are whatever shape was saved — Coder's first two-panel arrangement
// included; migrateArrangement (utils/parsons.ts) decides what still fits.
const readParsonsStore = (): Record<string, unknown> => {
  try {
    const raw = localStorage.getItem(PARSONS_STATE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch { return {} }
}

const writeParsonsStore = (store: Record<string, unknown>): void => {
  try { localStorage.setItem(PARSONS_STATE_KEY, JSON.stringify(store)) } catch { /* ignore */ }
}

export const getStoredParsonsState = (bookRootUrl: string, challengeId: string): unknown =>
  readParsonsStore()[`${bookRootUrl}::${challengeId}`] ?? null

export const persistParsonsState = (bookRootUrl: string, challengeId: string, arrangement: ParsonsArrangement): void => {
  const store = readParsonsStore()
  store[`${bookRootUrl}::${challengeId}`] = arrangement
  writeParsonsStore(store)
}

export const clearParsonsState = (bookRootUrl: string, challengeId: string): void => {
  const store = readParsonsStore()
  delete store[`${bookRootUrl}::${challengeId}`]
  writeParsonsStore(store)
}

/** Forget every saved arrangement in one book (used by Reset book). */
export const clearParsonsStateForBook = (bookRootUrl: string): void => {
  const store = readParsonsStore()
  const prefix = `${bookRootUrl}::`
  for (const key of Object.keys(store)) {
    if (key.startsWith(prefix)) delete store[key]
  }
  writeParsonsStore(store)
}

export const persistSettings = (settings: AppSettings): void => {
  try {
    const { turtleMode, ...rest } = settings
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...rest, turtleEngine: turtleMode }))
  } catch {
    // ignore storage errors
  }
}

const LAYOUT_PREFS_KEY = 'pythoncoder-layout-prefs'

export const MINIMAL_VISIBLE_PANELS: PanelVisibility = {
  code: true, output: true, diagram: false, filesystem: true, visualizer: true, notes: true, teacherTools: false,
}

export const DEVELOPER_VISIBLE_PANELS: PanelVisibility = {
  code: true, output: true, diagram: true, filesystem: true, visualizer: true, notes: true, teacherTools: false,
}

export const defaultPanelsForView = (mode: ViewMode): PanelVisibility =>
  mode === 'minimal' ? { ...MINIMAL_VISIBLE_PANELS } : { ...DEVELOPER_VISIBLE_PANELS }

/** Console/Display splits are percentages of the output region given to the Console. */
export const DISPLAY_SPLIT_MIN = 15
export const DISPLAY_SPLIT_MAX = 85
export const DEFAULT_DISPLAY_SPLIT = 55            // editing: console-leaning
export const DEFAULT_PRESENTATION_DISPLAY_SPLIT = 30 // full run: visual-leaning

export const DEFAULT_LAYOUT_PREFS: LayoutPrefs = {
  viewMode: 'minimal',
  visiblePanels: { ...MINIMAL_VISIBLE_PANELS },
  leftSidebarCollapsed: true,
  rightSidebarCollapsed: false,
  displaySplit: DEFAULT_DISPLAY_SPLIT,
  presentationDisplaySplit: DEFAULT_PRESENTATION_DISPLAY_SPLIT,
  editorCollapsed: false,
  consoleCollapsed: false,
  tabGroup: { ...NO_TAB_GROUP },
}

const sanitiseSplit = (raw: unknown, fallback: number): number => {
  const n = typeof raw === 'number' ? raw : Number.NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(DISPLAY_SPLIT_MIN, Math.min(DISPLAY_SPLIT_MAX, n))
}

const sanitisePanels = (raw: unknown): PanelVisibility | null => {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.code !== 'boolean' || typeof r.output !== 'boolean') return null
  return {
    code: !!r.code,
    output: !!r.output,
    diagram: !!r.diagram,
    filesystem: !!r.filesystem,
    visualizer: !!r.visualizer,
    notes: r.notes === false ? false : true,
    teacherTools: r.teacherTools === true,
  }
}

export const getStoredLayoutPrefs = (): LayoutPrefs => {
  try {
    const raw = localStorage.getItem(LAYOUT_PREFS_KEY)
    if (!raw) return { ...DEFAULT_LAYOUT_PREFS, visiblePanels: { ...DEFAULT_LAYOUT_PREFS.visiblePanels }, tabGroup: { ...NO_TAB_GROUP } }
    const parsed = JSON.parse(raw)
    const viewMode: ViewMode = parsed?.viewMode === 'developer' ? 'developer' : 'minimal'
    const panels = sanitisePanels(parsed?.visiblePanels) ?? defaultPanelsForView(viewMode)
    const leftSidebarCollapsed = parsed?.leftSidebarCollapsed === true || (parsed?.leftSidebarCollapsed === undefined && viewMode === 'minimal')
    return {
      viewMode,
      visiblePanels: panels,
      leftSidebarCollapsed,
      rightSidebarCollapsed: parsed?.rightSidebarCollapsed === true,
      displaySplit: sanitiseSplit(parsed?.displaySplit, DEFAULT_DISPLAY_SPLIT),
      presentationDisplaySplit: sanitiseSplit(parsed?.presentationDisplaySplit, DEFAULT_PRESENTATION_DISPLAY_SPLIT),
      editorCollapsed: parsed?.editorCollapsed === true,
      consoleCollapsed: parsed?.consoleCollapsed === true,
      tabGroup: sanitiseTabGroup(parsed?.tabGroup),
    }
  } catch {
    return { ...DEFAULT_LAYOUT_PREFS, visiblePanels: { ...DEFAULT_LAYOUT_PREFS.visiblePanels }, tabGroup: { ...NO_TAB_GROUP } }
  }
}

/**
 * The panels a reload should come back to. While a Run has the screen — or a
 * finished one is held there by Stay on run view — `visiblePanels` is the run's
 * output-only layout, and the student's own is the snapshot the run will give
 * back, so that is what is saved, exactly as `restoreRunPresentationMode` puts
 * it back. Saving the run's layout opened the next visit with no editor.
 */
export const layoutPanelsToPersist = (visiblePanels: PanelVisibility, runSnapshot: PanelVisibility | null): PanelVisibility =>
  runSnapshot ? { ...runSnapshot, output: true } : visiblePanels

export const persistLayoutPrefs = (prefs: LayoutPrefs): void => {
  try { localStorage.setItem(LAYOUT_PREFS_KEY, JSON.stringify(prefs)) } catch { /* ignore */ }
}
