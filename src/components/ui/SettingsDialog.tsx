import type { AppSettings, TurtleMode, InputMode } from '../../types'
import { browserSupportsJspi } from '../../utils/mainThreadInput'

interface Props {
  isOpen: boolean
  settings: AppSettings
  onClose: () => void
  onSettingsChange: (settings: AppSettings) => void
}

const TURTLE_OPTIONS: { value: TurtleMode; label: string; desc: string }[] = [
  {
    value: 'cpython',
    label: 'Python turtle (default)',
    desc: 'CPython\'s own turtle module, exactly as in IDLE: the turtle moves at the speed set by speed(), and onkey(), onclick(), ontimer(), textinput() and the rest all work. Works in Debug, Trace and Run — the drawing is on screen as you step — with a slider to replay it.',
  },
  {
    value: 'pyo-js-turtle',
    label: 'Canvas (legacy)',
    desc: 'The earlier canvas turtle. Runs on the main thread; animates once per loop rather than per move, and draws no turtle. Kept for programs written for it.',
  },
  {
    value: 'basthon-svg',
    label: 'SVG (legacy, debuggable)',
    desc: 'Records drawing commands as SVG. Works in Debug, Trace and Run, with a slider to step back through the drawing, but does not animate (speed() has no effect) and has no keyboard or mouse events. A program that uses key handlers runs with the Python turtle instead.',
  },
]

const INPUT_MODE_OPTIONS: { value: InputMode; label: string; desc: string }[] = [
  {
    value: 'inline-console',
    label: 'Terminal console (default)',
    desc: 'Full xterm.js terminal in the console panel. Supports ANSI colours, multi-line paste, and right-click paste. Input is typed directly into the terminal.',
  },
  {
    value: 'input-bar',
    label: 'Inline input field',
    desc: 'Console shows plain text output. When input() is called, a text field appears at the bottom of the console panel.',
  },
  {
    value: 'popup-dialog',
    label: 'Pop-up dialog',
    desc: 'A modal dialog appears with a text field, OK, and Stop buttons. Auto-focused when input is needed.',
  },
]

export const SettingsDialog = ({ isOpen, settings, onClose, onSettingsChange }: Props) => {
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-600 bg-slate-800 shadow-2xl overflow-y-auto max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-400 hover:border-slate-400 hover:text-slate-200"
          >
            Close
          </button>
        </div>

        <div className="p-5 flex flex-col gap-6">
          {/* Input mode */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Input Mode
            </div>
            <p className="mb-3 text-xs text-slate-400 leading-relaxed">
              How the program asks the user for input when <code className="rounded bg-slate-700 px-1 text-emerald-300">input()</code> is called. {browserSupportsJspi()
                ? 'Applies to both the trace worker and the main thread.'
                : 'Applies to the trace worker. In this browser the main thread uses a pop-up instead.'}
            </p>
            <div className="flex flex-col gap-2">
              {INPUT_MODE_OPTIONS.map(opt => {
                const active = settings.inputMode === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSettingsChange({ ...settings, inputMode: opt.value })}
                    className={`rounded-lg border px-4 py-3 text-left transition-colors ${
                      active
                        ? 'border-sky-500 bg-sky-900/20'
                        : 'border-slate-600 bg-slate-900/40 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-3 w-3 rounded-full border-2 flex-shrink-0 ${
                        active ? 'border-sky-400 bg-sky-400' : 'border-slate-500 bg-transparent'
                      }`} />
                      <span className={`text-sm font-semibold ${active ? 'text-sky-300' : 'text-slate-200'}`}>
                        {opt.label}
                      </span>
                    </div>
                    <p className="mt-1.5 pl-5 text-xs text-slate-400 leading-relaxed">{opt.desc}</p>
                  </button>
                )
              })}
            </div>
          </div>

            {/* Inline trace values */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Inline Trace Values
            </div>
            <p className="mb-3 text-xs text-slate-400 leading-relaxed">
              While tracing, show the current values of variables used on each highlighted line as a subtle annotation to the right of the code.
            </p>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-600 bg-slate-900/40 px-4 py-3 hover:border-slate-500 transition-colors">
              <input
                type="checkbox"
                checked={settings.inlineTraceValues}
                onChange={() => onSettingsChange({ ...settings, inlineTraceValues: !settings.inlineTraceValues })}
                className="mt-0.5 h-4 w-4 rounded border-slate-500 bg-slate-900 accent-emerald"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-200">Show inline variable values</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">Displays up to 4 variable values per line while stepping through code. Annotations are removed automatically when the trace ends.</span>
              </span>
            </label>
          </div>

          {/* Autocomplete */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Autocomplete
            </div>
            <p className="mb-3 text-xs text-slate-400 leading-relaxed">
              Suggest names as you type: after <code className="rounded bg-slate-700 px-1 text-emerald-300">z.</code> a list offers <code className="rounded bg-slate-700 px-1 text-emerald-300">append</code>, a module its functions, and a call shows its parameters.
            </p>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-600 bg-slate-900/40 px-4 py-3 hover:border-slate-500 transition-colors">
              <input
                type="checkbox"
                checked={settings.autocomplete}
                onChange={() => onSettingsChange({ ...settings, autocomplete: !settings.autocomplete })}
                className="mt-0.5 h-4 w-4 rounded border-slate-500 bg-slate-900 accent-emerald"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-200">Python suggestions</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">Turn off for assessments. Words already in the file are still suggested.</span>
              </span>
            </label>
          </div>

          {/* Turtle graphics */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Turtle Graphics Mode
            </div>
            <p className="mb-3 text-xs text-slate-400 leading-relaxed">
              When your code contains <code className="rounded bg-slate-700 px-1 text-emerald-300">import turtle</code>, choose how it is executed.
            </p>
            <select
              value={settings.turtleMode}
              onChange={e => onSettingsChange({ ...settings, turtleMode: e.target.value as TurtleMode })}
              aria-label="Turtle graphics"
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              {TURTLE_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              {TURTLE_OPTIONS.find(opt => opt.value === settings.turtleMode)?.desc}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
