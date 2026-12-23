# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development

**Dev server (with HMR):**
```
npm run dev
```
Serves on `http://localhost:3000` with hot module replacement. Requires no build step.

**Production build:**
```
npm run build
```
Compiles TypeScript and bundles with Vite into `dist/`. TypeScript errors will fail the build.

**Serve production build locally:**
```
npm start
```
Runs `server.mjs` serving `dist/` on `http://localhost:3000`.

**Preview production build (Vite):**
```
npm run preview
```
Vite's own preview server serving `dist/` on `http://localhost:3000`.

## Testing / verifying changes

Three layers, all of which should pass before a change is called done:

- **`npm test`** — vitest, ~29 files. Pure logic, plus
  `tracer.worker.integration.test.ts`, which executes the tracer's *actual*
  embedded Python under native `python` and asserts the JSON protocol. That
  harness needs Python **3.11+** and skips itself (with a stated reason) below
  that — `co_qualname` and instruction `positions` arrived in 3.11, and without
  them closures cannot be tied to their defining activation.
- **`npm run test:e2e`** — Playwright (`e2e/`, Chromium), a real browser driving the real
  dev server and the real Pyodide. `smoke.spec.ts`: the app loads, a program runs
  and prints, a syntax error is reported against `simulation.py`, matplotlib draws
  a figure. `book.spec.ts`: the student's path — open a numbered book, read the
  instructions, run an exercise, see it tick — with the book served by the test
  itself through `page.route`, so it needs no fixture in `public/` (which would be
  deployed) and no repository staying where it is. `bookfiles.spec.ts` does the
  same for a `book.json` activity whose files sit in subfolders and whose program
  ends with `quit()`. `input.spec.ts` covers `input()` in every runtime (worker,
  main thread with JSPI, the `window.prompt` fallback, turtle, pygame, stdctx,
  fixed inputs, every input mode, Stop while waiting); `isolation.spec.ts` checks
  that everyone is sent `credentialless` (so WebKit is *not* isolated), that the
  runner is offered either way, and that `?isolation=on` / `off` switch
  `require-corp` on and off. `tkinter.spec.ts` drives tkinter
  programs (a form and message box, canvas keys, ttk, an `update()` game loop,
  `tkraise` pages, two `Tk()`s in a row) both in the trace worker and on the
  main thread (`?tk=main`), plus a GUI in an imported module under Debug, a
  breakpoint in a button callback, and the no-JSPI fallback; and runs every
  page of the shipped Tkinter book in the worker on shared memory, in the
  worker on the service worker, and on the main thread. `p5.spec.ts` drives
  p5 sketches (the canvas follows the mouse, read back pixel by pixel) in the
  worker on shared memory, on the service worker and on the main thread (and
  without JSPI there), plus keys, an error in `draw()`, a sketch finishing by
  itself, a Debug breakpoint inside `draw()` and Trace; then runs every page of
  the shipped Python p5 book, and Submits every task twice — its starter code
  must fail with the three pictures shown, its solution must pass — which is
  the pixel marking run for real in the tester worker.
  `datascience.spec.ts` runs every example of the shipped Data Science book
  (its charts must appear) and Submits every task twice — starter fails, with
  the differences in words and the expected chart; solution passes — which is
  the `chart` marking and the tester's seaborn/plotly installs run for real.
  (`dataScienceBook.test.ts` does the same under native Python in vitest, and
  `gcseExamPracticeBook.test.ts` for the GCSE Exam Practice book.)
  `turtle.spec.ts` drives the Python turtle (CPython's turtle.py on that
  tkinter) in the trace worker — animation visible mid-move, Trace stepping
  a drawing, keys and clicks, `textinput`, Stop in an endless loop, the replay
  slider, the service-worker rung — and on the main thread (with and without
  JSPI), and checks each Settings choice lands on its own surface. `files.spec.ts` covers
  the editor's Save / Save as split button and a file's Copy to… (into a folder
  of another filesystem, a taken name refused and renamed), selecting several
  files with Ctrl/Shift+click (copied, refused, deleted and shared together),
  and the New file menu staying inside a narrow sidebar. `workflow.spec.ts` covers the keyboard shortcuts (font size, F5 / Ctrl+F5 /
  Ctrl+Shift+F5, F11), Stay on run view, a reload mid-Run or on a held run
  view coming back to the editor, New file opening in the editor, and
  the tab group. `display.spec.ts` covers the Display pane across runs: emptied
  at every run's start, the console folding for a drawing and opening on the
  first print, and input() borrowing the Console tab until the next drawing.
  `autocomplete.spec.ts` covers Jedi's suggestions (`append` after a list,
  `sqrt` after `math.`, a call's parameters) and the setting switching it off.
  `parsons.spec.ts` covers Parsons puzzles: a given-indentation puzzle with two
  blocks arranged by Alt+↑ and by drag, its distractor hidden, Submit and
  Run; student indentation with ←/→; the arrangement surviving a reload, and a
  saved two-panel one migrating; the traced line highlighted; and a teacher
  adding a puzzle, marking a line Movable and previewing it.
  `bookdrafts.spec.ts` covers a book built in the browser surviving Close
  and a reload, reopening to edit or as a student, and a second book refused
  its name.
  `indent.spec.ts` covers per-file indentation (a four-space exercise after a
  two-space one, Enter after a colon, re-indenting from the cog menu).
  `recovery.spec.ts` covers the unsaved-changes backup (offered after a reload,
  restored or discarded) and a crashed Pyodide being reset and re-run once.
  `transport.spec.ts` covers the trace worker's second way of waiting and the
  step down between them: a page stripped of its isolation headers still
  debugging, Trace stepping / Stop / `time.sleep` over the service worker,
  shared memory that silently does not work falling back to the service
  worker, no service worker either falling back to the main thread, and a
  browser that refuses to start workers by address still getting both the
  debugger and Submit from copies (the only e2e coverage Submit has). A
  program that only draws leaves its console folded, so specs read its
  transcript through the Copy button rather than the rows. `share.spec.ts`
  covers Share my code: a link with the code inside asking a second person
  (a separate browser context) what to do — a new filesystem with a taken
  name refused, a temporary one with its bar and Keep — a too-long program
  greying that option out, a gist checked before its link is offered, a Drive
  sign-in page caught, a Drive ZIP through `/api/proxy`, an online copy
  resumed or reset (and its refresh icon), an exercise opened back inside its
  book with *Replace your work?*, a book being edited shared in a link and on
  Drive, and stray Pyodide files cleared — every host served through `route`.
  `open.spec.ts` covers opening by what is there (a ZIP book, a ZIP simple
  book, plain files staying connected, a GitHub repository browsed, a local
  ZIP) and the teacher's student-link types refusing the wrong kind. `tkinter.spec.ts` sets the
  editor through Monaco's API rather than `insertText`, which re-indents every
  line after a colon, and reads the console through its copy button, because a
  finished run shrinks the console below what the program printed. Shared helpers live in
  `e2e/helpers.ts`; `watchForErrors` takes `ignoreRequestsTo` because a numbered
  book finds its end by asking for a file that is not there, and the browser logs
  that 404 as a console error. Needs network (Pyodide comes from a CDN), ~50s.
- **`npm run test:e2e:webkit`** — the Safari engine (after `npx playwright install
  webkit`): `isolation.spec.ts`, `input.spec.ts`, `transport.spec.ts`, `turtle.spec.ts`,
  `share.spec.ts` and `open.spec.ts` only (the last two open everything with `?transport=none`, and
  reopens a link in a new tab rather than reloading: a WebKit page reloaded
  mid-download reports every cancelled load). Playwright's WebKit build
  ships SharedArrayBuffer switched off (microsoft/playwright#28513), so the config
  passes `JSC_useSharedArrayBuffer=true`, and every test that needs SAB or JSPI
  skips itself with the reason when the build lacks it. WebKit is not isolated
  by default, so nearly everything here runs the worker over the service worker
  — which is what Safari students get. The one test that wants shared memory
  sets the `coder_isolation` cookie first. CI runs this as its own job.
- `E2E_BASE_URL=http://localhost:3100 npx playwright test …` points the suite
  at another server — the production build under `npm start`, whose workers
  are classic scripts where the dev server's are modules. Worth doing for
  anything that touches how a worker starts.
- **`npm run test:all`** — typecheck, then vitest and the Chromium e2e run.

`.github/workflows/ci.yml` runs the typecheck, vitest, the build, the Chromium
e2e run and the WebKit e2e run on every push and PR.

- When driving the app with Playwright to verify a change, **also capture the browser
  console** (`page.on('console', …)` for `error`/`warning` and `page.on('pageerror', …)`)
  and confirm no new errors appear. Don't rely on screenshots alone.
- **Never set editor text with `page.keyboard.type`.** Monaco closes brackets and
  quotes as you type, so `print("hi")` becomes `print("hi")")` and the test then
  asserts against a program nobody wrote. Use `page.keyboard.insertText`.
- **The console is an xterm terminal, and xterm paints on `requestAnimationFrame`.**
  A browser tab that is hidden or throttled does not paint, so reading
  `.xterm-rows` back from an automated session that is not actually displaying
  the page returns blank rows while `term.buffer.active` holds every line. This
  has been mistaken for "the runtime swallowed the output" more than once — read
  the buffer, or force a paint, before believing output is missing.
- `@monaco-editor/react` throws a harmless `Canceled` rejection when a Monaco editor model
  is disposed mid-operation. It is suppressed in `main.tsx` (unhandledrejection/error
  listeners), and the code editor keeps Monaco mounted (overlaying a placeholder rather than
  unmounting) to avoid churning it. If you see `Canceled` in Playwright's `pageerror`, it is
  this known-benign case (Playwright reports it pre-suppression) — verify it is absent in a
  real browser's console before treating it as a regression.

## Architecture

This is a **Vite 5 + React 18 + TypeScript** application. Source lives in `src/`, production output goes to `dist/`.

### Source layout

`App.tsx` is the large root component that owns essentially all state, effects, and
layout. Most features are wired there; the files below are the supporting pieces.

```
src/
  main.tsx                    # Entry point — wraps <App/> in <DialogProvider>
  App.tsx                     # Root component — all state, effects, layout
  types/index.ts              # Shared TypeScript types
  constants.ts                # App-wide constants
  fsa.d.ts                    # File System Access API type augmentations
  styles/index.css            # Global CSS + Tailwind directives + light-theme overrides
  data/
    explanations.ts           # Function explanation copy
  python/
    tkinter/                  # Coder's own tkinter package (real .py files, ?raw-imported)
    turtle.py                 # CPython 3.13's turtle.py, unmodified, run on that package
    p5/                       # Coder's p5: sketches drawn on a canvas in a tkinter window
    pyp5js.py                 # `from pyp5js import *` as `from p5 import *`
    coder_charts.py           # marks a chart: describes figures as facts, compares two programs'
    coder_complete.py         # autocomplete: Jedi's completions, docs and signatures as JSON
  workers/
    tracer.worker.ts          # Pyodide trace worker (imported via ?worker)
    workerSync.ts             # how that worker blocks on the page: shared memory, or a held request
    tester.worker.ts          # Pyodide worker for running challenge tests
    completion.worker.ts      # Jedi in a Pyodide of its own: autocomplete
  utils/
    codeAnalysis.ts           # Python source parsing (classes, functions, outline)
    importGraph.ts            # which .py files a run can reach through its imports
    virtualFS.ts              # IndexedDB-backed virtual filesystem (multiple named FSes)
    bookLoader.ts             # Learning "book" manifest/challenge loading
    simpleBook.ts             # Books with no book.json — a flat folder of .py exercises
    githubRepo.ts             # Parse/browse a public GitHub repo (directory listings)
    gist.ts                   # GitHub Gists: parse addresses, list a user's, raw addresses
    codeShare.ts              # Share my code: #share= payloads, the links, length limits
    sharedResource.ts         # what files a shared address holds (ZIP / GitHub folder / one file)
    resourceKind.ts           # book.json → book, 01.py → simple book, else files
    filesystemNames.ts        # naming rules and labels for filesystems
    tempFilesystem.ts         # temporary filesystems: tab session, heartbeat, purge rule
    clipboard.ts              # copyTextToClipboard, with the execCommand fallback
    htmlPreview.ts            # HTML file preview helpers
    stdctx.ts                 # sys.stdctx / sys.stdaud (Python bootstrap + renderers)
    matplotlib.ts             # Agg backend bootstrap; plt.show() → a PNG in the Display pane
    plotly.ts                 # plotly bootstrap (fig.show() → HTML) + micropip installs
    tkinter.ts                # tkinter/turtle detection + bootstraps for the main thread and the worker
    tkinterSources.ts         # the package and turtle.py as text: a lazy chunk
    tkinterHeadless.ts        # the package in the tester worker: headless turtle for marking and previews
    tkinterRenderer.ts        # draws tkinter windows as DOM in the Display pane
    p5Draw.ts                 # paints a p5 sketch's operations onto a 2D canvas (page and tester)
    p5Compare.ts              # marks a p5 sketch: the student's picture against the solution's
    chartCheck.ts             # the `chart` test requirement's key (the comparing is coder_charts.py)
    vfsMediaUrl.ts            # deduped blob URLs for VFS-backed media (stdaud, drawImage)
    pyodideFs.ts              # which Pyodide MEMFS dirs are off-limits when syncing back
    pyodideReset.ts           # Python-side reset that makes a reused Pyodide look fresh
    pyodideCrash.ts           # telling a dead Pyodide from a failed program
    traceSyncProtocol.ts      # what the page and the trace worker say to each other, either way
    traceChannel.ts           # the page's end of that, and the service worker's registration
    tkWorkerBridge.ts         # the page's side of tkinter/turtle drawing from the trace worker
    runtimeFallback.ts        # shared memory → service worker → main thread: when to step down
    workerBoot.ts             # starting a worker from a blob copy when its address is refused
    isolationSwitch.ts        # ?isolation=on|off: the cookie that asks the server for require-corp
    editorDraft.ts            # per-filesystem backup of the editor's unsaved changes
    fileSelection.ts          # Ctrl/Shift+click selection in the file browser; keeping a menu on screen
    testMatcher.ts            # Challenge test evaluation
    download.ts               # File download helpers
    export.ts                 # Note/docstring export formatting
    mainThread.ts             # Main-thread Pyodide loader + Pygame bootstrap
    mainThreadInput.ts        # input() on the main thread: JSPI, pop-up fallback
    isolationStatus.ts        # Why a tab is not cross-origin isolated, in words
    storage.ts                # localStorage helpers (theme, notes, fixed inputs, layout)
    shortcuts.ts              # F5 / Ctrl+F5 / Ctrl+Shift+F5 / F10 / F11 → an action
    completion.ts             # autocomplete: the completion worker's client, Monaco providers
    tabGroup.ts               # the central column's tab group (pure layout rules)
    versionCheck.ts           # Background poll for new deployed versions
  components/
    InspectorPane.tsx         # Variable inspector with breadcrumb navigation
    FileSystemPanel.tsx       # Virtual filesystem browser + local-folder connect/sync
    BookPanel.tsx             # Learning book navigation + challenge runner
    ConsoleTerminal.tsx       # xterm-based interactive console (inline-console input mode)
    DisplayPane.tsx           # All visual output, directly below the Console
                              #   surfaces: canvas | tkinter | turtle | stdctx | plot
    CanvasPane.tsx            # stdctx canvas (a surface of the Display pane)
    TurtleScrubber.tsx        # Turtle SVG history scrubber (Display pane header)
    HtmlPreviewDialog.tsx     # Sandboxed HTML preview
    TestResultsBar.tsx        # Challenge test results
    dialogs/
      DialogProvider.tsx      # Promise-based styled confirm/choose/prompt/alert (useDialogs)
      ConfirmDialog.tsx       # Styled confirm dialog (with optional warning + checkbox)
      SaveFileDialog.tsx      # Save-to-VFS path/name picker (also the editor's Save as)
      CopyToDialog.tsx        # Copy to…: pick a filesystem, a folder in it, a name
      GitHubRepoBrowser.tsx   # Pick a book.json / ZIP / folder inside a repository
      ShareCodeDialog.tsx     # The Share my code wizard (share/: the Gist and repo steps)
      SimpleBookOption.tsx    # The (i) that explains a simple learning book
      ResourceFinder.tsx      # Find something online: GitHub / Google Drive / any address
    ui/
      IconButton.tsx  SaveSplitButton.tsx  FoldButton.tsx  ThemeToggleButton.tsx  ExecutionModeDialog.tsx
      PanelVisibilityMenu.tsx  DiagramFontControls.tsx  SettingsDialog.tsx
      TabGroupDialog.tsx  PanelTabStrip.tsx
    diagrams/
      diagramLayout.ts        # Layout algorithms for SVG diagrams
      HierarchyChart.tsx      # Function call hierarchy SVG
      UmlDiagram.tsx          # UML class/composition SVG
      OutlinePanel.tsx        # Code outline tree
```

### Tech stack

- **Vite 5** — dev server with HMR, production bundler
- **React 18 + TypeScript** — component framework
- **Tailwind CSS v3** — utility styles via PostCSS (not CDN)
- **`@monaco-editor/react`** — Monaco Editor React wrapper
- **Pyodide v0.29.3** — Python runtime in the browser via WebAssembly (loaded from CDN in the worker)

### Cross-origin isolation: Chromium and Firefox have it, WebKit deliberately does not

`SharedArrayBuffer` (the trace worker's first choice for waiting on the page;
see *Two ways for the worker to wait* for what happens without it) requires the
page to be cross-origin isolated. Every response carries:

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: credentialless`
- `Origin-Agent-Cluster: ?1`

Chromium and Firefox honour `credentialless` and are isolated. **WebKit — Safari
on Mac, and *every* browser on an iPad or iPhone (Chrome, Edge and Firefox on
iOS are WebKit underneath) — has never implemented it, reads it as no policy,
and so is not isolated. That is now on purpose.**

**What happened when WebKit was isolated.** For a week WebKit was sent
`require-corp` instead, chosen by User-Agent, which it does honour. On every
real Safari it met (two Macs and an iPad) the page then *was* isolated and could
not start a single worker: `new Worker(...)` fired a bare `error` event with no
message, for the trace worker and — presumably — the test runner alike, so
students lost Debug and were left on the main thread with pop-up input. The
worker script was arriving with a matching `require-corp` (checked against the
live site as Safari: plain, compressed, revalidated, from an iPad UA), which is
the one thing WebKit is known to demand of it. **The cause is still unknown.**
It does not reproduce in WebKitGTK or in Playwright's WebKit, on the dev server
or the production build; both of those need SharedArrayBuffer forced on by a
JavaScriptCore option, so neither arrives at isolation the way Safari does.

So the arrangement that is known to work is the one in use: a WebKit page that
is not isolated starts workers like any other site, and the trace worker waits
on a service worker there, which needs no isolation and is how Python Sponge
ran on Safari.

**`?isolation=on`** is how the isolated arrangement is still reached, on one
device and on purpose: `utils/isolationSwitch.ts` (called from `main.tsx`,
before anything renders) sets the `coder_isolation` cookie and reloads without
the parameter; from then on that browser is sent `require-corp`, page and
worker scripts alike. **`?isolation=off`** clears it. It exists so the Safari
failure can be investigated — with the diagnostics below — without putting any
student back in it. A cookie rather than the query string because the worker
scripts have to be served to match the page, and they are requested without it.

`scripts/isolationPolicy.mjs` (`embedderPolicyFor`, `isolationHeadersFor`,
`applyIsolationHeaders`) reads the cookie, adds `Vary: Cookie`, and is the only
place the choice is made. `isWebKitUserAgent` survives there for the page's own
explanations (`utils/isolationStatus.ts`); the headers no longer depend on it.

Where it is applied:
- `vite.config.ts` — `isolationHeadersPlugin`, a middleware on every dev/preview
  response (it cannot go in the static `server.headers`).
- `server.mjs` — production Node server, every response.
- **Cloudflare Pages** — `public/_headers` is static and says `credentialless`,
  which is right for everything unless the cookie is present. It cannot read a
  cookie, so `functions/_middleware.ts` sets the headers on the two kinds of
  response that decide isolation, and `public/_routes.json` routes only those
  through the Function, so it runs once per page load and once per worker
  rather than per asset:
  - `/` and `/index.html` — the page's COEP decides whether it is isolated;
  - `/assets/workers/*` — a `require-corp` page cannot start a dedicated worker
    whose script's COEP does not match its own (verified in WebKitGTK). That is
    why `vite.config.ts` sends worker bundles to `assets/workers/`
    (`worker.rollupOptions.output`), and why those responses vary on the
    cookie: they are cached for a year.
  Cloudflare does not apply `_headers` to a response that passed through a
  Function, so the middleware repeats the cache headers for those routes.
  `pagesMiddleware.test.ts` runs the function itself; `wrangler pages dev dist`
  runs it locally. The live site is `pythoncoder.pages.dev` — `curl -A` with a
  Safari user agent against it is how the headers were checked.

What `require-corp` costs, where it is switched on: a cross-origin resource
loaded *without* CORS must send `Cross-Origin-Resource-Policy`. jsDelivr
(Pyodide and its packages, Monaco) and raw.githubusercontent.com send
`cross-origin-resource-policy: cross-origin` and `access-control-allow-origin: *`
(checked September 2026). Checked in WebKitGTK:
- **plotly figures are unaffected**: plotly's own `<script>` tag carries
  `crossorigin="anonymous"` and an SRI hash, so it is a CORS load. Do not rewrite
  its URL — the SRI hash is for cdn.plot.ly's exact bytes.
- **The HTML preview keeps `credentialless` whatever the page has**
  (`public/vfs-preview-sw.js`), so a student's page can use images from any
  server. Giving the frame `require-corp` blocked every image whose server sends
  no CORP.
- A guide or page `<img>` straight from a site that sends neither CORP nor CORS
  is blocked under `require-corp` (it loads under `credentialless`).

The banner shown when the trace worker cannot run at all says *why* in plain
words. A tab that tried and failed quotes what went wrong
(`workerUnavailableMessage`); one that never could — no shared memory *and* no
service worker — gets `utils/isolationStatus.ts`: framed by another page, not
https, isolated but no SharedArrayBuffer, a WebKit tab with no service worker
(a private window, usually), or headers missing generally.

### How the tracer works

1. The user pastes Python code into the Monaco editor.
2. On "Run", the main thread creates a **Web Worker** from `src/workers/tracer.worker.ts` (bundled by Vite as an IIFE so it can call `importScripts`).
3. The worker calls `importScripts` to load Pyodide from CDN, then injects a Python `sys.settrace` hook that calls back into JS (`js_trace_callback`) on every line.
4. The worker **blocks** after each trace event until the user clicks Step/Continue. Normally that is `Atomics.wait` on a **SharedArrayBuffer** (8 KB) the main thread writes to and notifies; where that is unavailable or does not work, it is a synchronous request a service worker holds open (next section).
5. Trace state (current line, variables, object graph) is posted back as structured messages and rendered by the React UI.

### Two ways for the worker to wait, and stepping down when one fails

- A tab used to be judged once, at load, by `crossOriginIsolated`: isolated
  meant the trace worker was offered, not isolated meant a banner and the main
  thread. That check says the worker *should* work. Safari, isolated by the
  `require-corp` experiment (previous section), passed it and then failed
  **every** run, leaving students to find the Execution setting.
- **The first version of this fallback did not help Safari**, and it is worth
  knowing why: both transports live *inside* the worker, and Safari's failure
  was that the worker would not start at all. The tab went shared memory →
  service worker → main thread and reported `Worker failed to start: unknown
  worker error`. What fixed Safari was no longer isolating it; what this
  section adds on top is a worker that can be started a second way (*A worker
  the browser will not start*, below).
- So there are now three rungs (`utils/runtimeFallback.ts`), and **a run
  proves its rung**:
  1. **`sab`** — the trace worker, waiting on shared memory;
  2. **`xhr`** — the trace worker, waiting on a **synchronous XMLHttpRequest
     to an address that does not exist**, which `public/trace-sync-sw.js`
     holds open until the page posts the answer. This is what Python Sponge
     did (`oldpythongsponge/public/pysw.js`). It needs no isolation at all;
  3. **`none`** — the main thread, without stepping or the inspector.
- **A tab that is not isolated starts on `xhr`, not on a banner.** That is
  every WebKit tab, and also a school filter stripping the headers or an
  embedding page: none of them costs the student the debugger.
- **The handshake.** The first thing a run's worker does, before Pyodide or
  any Python, is `sync.probe`: announce (`sync-probe`), block, and expect the
  page's answer within `PROBE_TIMEOUT_MS`. It has to be then — a program that
  is already executing cannot be moved to another transport.
- **What counts as the runtime's failure** rather than the program's — the
  worker marks it on its `error` message as `failure`:
  `transport` (the handshake failed, or a wait threw mid-run — `watchSync`
  notes it where it happens, because it reaches the catch block wrapped in a
  Python exception), `load` (Pyodide would not load in the worker), `start`
  (the worker's own code threw, or `worker.onerror`). A fourth, `crash`, is
  decided by the page: Pyodide dead again straight after the automatic reset,
  in a tab where no worker run has ever reached the program
  (`workerProvenRef`, set by the worker's `started` message).
- **What happens then** (`decideFallback`, carried out by
  `scheduleWorkerFallback` in `App.tsx`): any failure on shared memory except
  `load` moves the tab to the service worker and runs the program again there
  — a crash as much as a failed handshake, because on a browser nobody can
  debug, "it might be the shared memory" cannot be ruled out by reasoning. A
  `load` failure is the same download on either transport, and a worker that
  fails on the service worker too has nothing left to change, so those run the
  program on the main thread at once, and the worker is given one more run
  before the tab settles on `none` (a dropped connection while Pyodide loads
  looks identical). Either way the re-run opens with a note saying what happened
  and `What went wrong: …`, which is the worker's own account plus
  `[while <stage>; waiting by …; isolated: …; SharedArrayBuffer: …]`
  (`withContext`). On a browser nobody can attach a debugger to, the Copy
  button on that note is the diagnosis.
- The rung is remembered per tab (`sessionStorage`) **and per build**, so a
  tab does not fail the same way on every run — but a tab reloaded onto a newer
  version starts from the top again. Without the version, a tab that had
  settled on the main thread stayed there through the very release that fixed
  what sent it there (the "new version, reload" prompt reloads in place, and
  sessionStorage survives a reload). The banner for `none` quotes the reason
  and offers **Try again**. With `none`, `selectedRuntime` is the main thread by
  itself — nobody has to find the setting.
- **`?transport=sab|xhr|none`** puts a tab on one rung, which is how one is
  tried on a particular browser (and how the e2e spec reaches `xhr` in a
  browser that has shared memory).
- `App.tsx` never touches a SharedArrayBuffer or the service worker. It holds
  one `TraceChannel` per run (`utils/traceChannel.ts`); the worker holds the
  matching `WorkerSync` (`workers/workerSync.ts`); `utils/traceSyncProtocol.ts`
  is what both agree on, including the buffer layout. `workerSync.test.ts`
  joins the two halves of each transport directly.
- **The service worker is a relay, never a source of truth**, because the
  browser may kill it at any moment. A held request is released with `204`
  after 20s and the worker asks again; a request for a session the service
  worker has never heard of makes it post `coder-sync-resync`, and the page
  sends its state and any unanswered reply again. It answers only under
  `/__coder_sync__/`; every other request returns from its fetch handler
  untouched.
- It is registered **only when the `xhr` rung is used**, at scope `/` — it
  has to control the page, because in Chromium a worker inherits its
  controller from the page that made it. A worker created before the service
  worker took control never hears from it, which is why changing rung discards
  the parked worker and `prepareTraceWorker` waits for the controller.
- An answer is recognised by its `X-Coder-Sync` header. Plenty of servers —
  this app's dev server included — answer any unknown address with their index
  page and a `200`, and a worker that believed that would parse HTML as its
  debugger command.
- Things the worker *polls* rather than waits for cannot cost a request per
  traced line: the stop flag is asked for at most every 200ms and held keys
  every 25ms, and a `time.sleep()` response carries the key state, so a game
  loop that sleeps each frame never polls at all.
- **The page often answers before the worker has begun to wait** — the
  message is handled faster than the worker gets from `postMessage` to
  `Atomics.wait` (measured in Chromium). Shared memory copes because the wait
  compares a value the answer has already changed, so every answer, a stop
  request included, must *change the state word*, not merely notify. The
  service worker copes by keeping an early reply for the turn it answers.
- A stepping round trip over the service worker measured ~4ms in Chromium and
  ~70ms in Playwright's WebKit. A plain Run or Debug with no breakpoints makes
  no round trips at all.
- **`page.route` cannot see a request once a service worker controls the
  page** (Playwright, WebKit at least), and a WebKit page registers one as it
  loads. A WebKit test that serves a book through `page.route` therefore has to
  keep the page off the `xhr` rung (`?transport=none`); the real site is
  unaffected, since the service worker passes every other request straight on.

### A worker the browser will not start

- `new Worker(<address>)` asks the browser to fetch the script *as a worker*,
  and a browser can refuse that fetch — the script's embedder policy against
  the page's, its MIME type, a filter in between — and says only that it
  failed: a bare `error` event, no message. That is what Safari did.
- `utils/workerBoot.ts` starts the worker a second way: the page fetches the
  same script as ordinary data and the worker is made from a `blob:` copy. A
  blob has no response headers to object to, and a blob worker takes its
  policies and its service worker from the page that made it. In the dev
  server, whose workers are modules importing other modules by address, the
  blob is a one-line `import` of the real script instead.
- It applies to **both** workers — the trace worker and the tester behind
  Submit (`startAppWorker` in `App.tsx`). Submit had no fallback of any kind.
- A worker counts as "would not start" only if it failed **before saying
  anything** and was started the ordinary way (`failedToBoot`): each worker's
  boot is recorded, and each is noted as heard from on its first message. Every
  other `onerror` is a `start` failure and goes down the ladder as before.
- The warm-up worker usually finds out first, at page load, so the switch has
  happened before the student presses anything and nothing is printed. A run
  that finds out itself gets the failure kind `boot`: same rung, started from a
  copy, with a note — and `What went wrong` carries what the page's own fetch
  of the script saw (`describeWorkerScript`: status, type, embedder policy)
  and whether the page is isolated. That is the diagnosis the bare event
  withheld. Submit retries itself the same way without the student pressing it
  again.
- A worker started from a copy lives at a `blob:` address, so the page sends
  its own origin in `init` (`syncOrigin`) rather than the worker reading
  `self.location`.
- The worker also listens for `messageerror`: an `init` carrying a
  SharedArrayBuffer to a worker that may not have one is delivered as that and
  nothing else, which would be a run that never started and never said why.

### One Pyodide per session, not per run

- Compiling Pyodide dwarfs everything else about starting a run, so **neither
  runtime reloads it**: the main thread caches its instance
  (`loadMainThreadPyodide`) and the trace worker is *recycled* after a run
  instead of terminated. `holdIdleTraceWorker` (`App.tsx`) parks the idle worker
  — a freshly warmed one and a recycled one land in the same place — and the next
  Debug/Trace/Run claims it.
- A reused runtime has to be made to look freshly started, which is
  `PYODIDE_RUNTIME_RESET_CODE` (`utils/pyodideReset.ts`), run by both runtimes
  before mounting the next run's files: drop a live `sys.settrace` hook, restore
  the `time.sleep` the stdctx bootstrap patched, and evict every module whose
  `__file__` is outside `/lib` — Pyodide's own stdlib and site-packages live
  there, so anything else came from the working directory and would otherwise be
  served stale after the student edits it. It also sets `dont_write_bytecode`,
  since a `__pycache__` beside a student's module would be swept into their
  filesystem by the post-run walk.
- The worker additionally unlinks every path it has mounted *or written*
  (`touchedPaths` in `tracer.worker.ts`), so a file the last activity created
  cannot appear in the next one.
- `releaseWorker(recycle)` only recycles after a terminal `done`/`error`, which
  proves the worker's Python has unwound and it is back in its own event loop.
  A forced stop, a failed worker, and a trace that hit the event limit (it parks
  itself in `Atomics.wait` on purpose) all terminate instead.
- A pygame run ends with `pygame.quit()`, which tears down SDL and resizes the
  shared canvas to 0x0 — wiping the drawing the instant the program that made it
  ends. Skipping quit() is not an option (this Pyodide is reused and the next run
  needs a clean SDL), so `js_pygame_snapshot_canvas` lifts the finished frame off
  the canvas and `js_pygame_restore_canvas` paints it back, either side of the
  quit. A pygame drawing then outlives its program exactly as a turtle drawing
  does.
- **Reset Pyodide is the only full teardown** — and therefore drops a worker
  mid-run as well as the parked one, or the next Debug would pick the same
  runtime straight back up.
- The main thread's equivalent of `touchedPaths` is
  `mainThreadMountedPathsRef`, unlinked by `cleanFilesFromPyodide` before the
  next run mounts. It must **not** be cleared when the editor switches
  filesystem: it records what is in the cached Pyodide's own filesystem, which a
  UI-level switch does not change, and forgetting it left the last activity's
  files in place for the post-run walk to sweep into the next activity's
  filesystem.

### A crashed Pyodide is reset and the run tried again, once

- A Python exception leaves Pyodide usable; a *fatal* error (a wasm trap, an
  internal failure) does not. Pyodide then marks the error
  `pyodide_fatal_error` and makes every public property of the instance throw
  "Pyodide already fatally failed". Both runtimes keep their Pyodide between
  runs, and the trace worker was recycled after *any* reported error — so one
  crash broke every later run until the student found Reset Pyodide. The next
  `init` even threw from `pyodide.globals.set`, outside any try, and the run sat
  on "Debug runtime starting..." for good.
- **A fatal error inside `runPythonAsync` can leave that promise unsettled
  forever**, so no catch block ever hears of it. Pyodide calls
  `pyodide._api.on_fatal` as it dies; the worker (`reportFatal`) and the
  main-thread run both hook it, and the run is ended from there.
- `utils/pyodideCrash.ts`: `isPyodideFatalError` reads the error,
  `isPyodideUsable` runs `None` — the error text alone is not enough, because
  what the program reports is often the trap, not Pyodide's message. The worker
  also checks a recycled Pyodide is usable before its first `globals.set`.
- A fatal worker `error` carries `fatal: true` and the worker is terminated,
  never recycled. `scheduleCrashRecovery` (`App.tsx`) then waits for React to
  commit the run's end, does what Reset Pyodide does (`resetPyodideRuntimes`),
  and starts the same run again with a note saying why. `crashRetryRunRef`
  marks that run as the retry, so a second crash is reset but *not* retried —
  a program that crashes Pyodide by itself cannot loop. Any run the student
  starts meanwhile cancels a pending recovery (`crashRecoveryTokenRef`).
- The e2e spec crashes it on purpose with `pyodide_js._api.fatal_error(...)`.

### Unsaved changes survive the page closing

- One file is open at a time and every file or filesystem switch already asks
  about unsaved changes, so the only way to lose them was the page itself going
  — the browser closed, the tab crashed. `utils/editorDraft.ts` keeps what the
  editor holds whenever it differs from the saved file: **one backup per
  filesystem**, so per book activity as well as the student's own.
- It is **localStorage, not a hidden file in the virtual filesystem.** A file
  there would be mounted into every run, swept into ZIP downloads, mirrored to
  a connected folder's disk, and need hiding everywhere. localStorage is also
  synchronous, which is what lets `pagehide` / `visibilitychange` write the
  last keystrokes as the tab goes; the rest is written 500ms after typing stops.
- Cleared by every save — `saveCurrentToVFS`, so every run too — by an explicit
  "Don't save", and by `deleteFilesystem` (Reset challenge, Reset book).
- Offered when a filesystem becomes active, but only after startup routing has
  settled (`startupSettled`), so a `?book=` link offers the activity the student
  lands in rather than `default`. Nor while a book is open and `default` is
  only where the editor is parked (the contents page, and the moment between
  entering an activity and its filesystem loading): `default`'s backup waits
  for Close book, rather than being asked about on every walk back to the
  contents. Nothing is offered unless the backup differs
  from the saved file. **Restore** puts the changes back *unsaved*, exactly as
  left; **Use last saved version** discards it. While the question is open
  `draftGateFsRef` stops the auto-opened file's clean state from clearing it,
  and a dismissed dialog keeps it until the student types.
- Off in book edit mode: its Solution tab saves into the book's source
  filesystem, not the one on screen.

### UI conventions

- **No native browser dialogs.** Never use `window.confirm`, `window.alert`, or
  `window.prompt`. Use the promise-based styled dialogs from `DialogProvider`
  via the `useDialogs()` hook: `confirm`, `choose` (arbitrary buttons), `prompt`,
  `alert`. They are theme-aware and match the app's look. The one deliberate
  exception is `js_input_prompt` in `App.tsx` — the fallback for Pyodide
  `input()` on the main thread in a browser without JSPI, which must stay
  synchronous (see *input() on the main thread* below). It is commented as such;
  leave it.
- The app is **theme-aware** via `html[data-theme="light"]` overrides in
  `styles/index.css` (default is dark). Components use dark-oriented Tailwind
  `slate-*` classes; the light theme remaps them. If you introduce a color that
  must read in both themes and isn't already overridden (e.g. a translucent
  `bg-*/10` tint or an amber warning), verify it in light mode or add an override.
- Prefer translucent tints (e.g. `bg-slate-500/20`, `bg-emerald-500/10`) for
  subtle selection/highlight states so they work in both themes without overrides.
- A scroller nested in the left sidebar's scrolling column takes
  `section-scroll` (`styles/index.css`): thinner and trackless, so when both
  scroll it reads as the card's own bar rather than a second copy of the
  column's. Inside a flex-column scroller, a child with `overflow-hidden` (for
  rounded corners) needs `flex-shrink-0` — `overflow-hidden` drops a flex
  item's minimum height to zero, so it shrinks to fit and clips instead of
  letting the scroller scroll. That is why the variable inspector never showed
  a scroll bar.

### Student links (URL parameters)

- The app reads these query parameters at startup (`App.tsx`, `utils/urlRunMode.ts`):
  `?book=<url>` (a `book.json` or a book ZIP), `?challenge=<id>`, `?showFirst`,
  `?simple` (read `?book=` as a *simple learning book*), `?mode=trace|run|debug`,
  `?filesystem=<url>` (with `&name=`), and the `#share=` fragment.
  `buildShareLink` (`utils/bookSource.ts`) is the only place that composes the
  book links, and `buildHostedShareLink` / `buildEmbeddedShareLink`
  (`utils/codeShare.ts`) the code links (see *Sharing code*). (`?transport=` and `?isolation=` are diagnostics,
  not student links: see *Two ways for the worker to wait* and the isolation
  section.)
- `?challenge=` resolves through `findBookTargetById` (`utils/bookLoader.ts`),
  which walks the whole tree depth-first: an **activity** id enters that
  activity, a **sub-book** id opens that section's contents. Ids are not
  guaranteed unique across a tree — one shipped template reuses one — so it
  takes the first match, and the link dialog warns when the chosen id is
  ambiguous.
- A link always names the **root** book plus an id, never a sub-book as the
  root. Completion ticks are keyed `${rootUrl}::${challengeId}`, so promoting a
  sub-book to root would silently give the student a separate tick history.
- A target that no longer exists must not strand the student: `handleOpenBookTarget`
  leaves the book open at its contents with a status message.
- Teachers reach link building three ways, all opening `dialogs/StudentLinkDialog.tsx`:
  right-clicking a row or breadcrumb in the Book panel, the **Student links**
  box in Teacher Tools, and Share for a book being edited (which hands over the
  address it was put at as `pending`). The Teacher Tools route first asks what
  the link is to — **a tutorial on this site** (a dropdown of
  `public/learning-tutorials.json`, via `utils/tutorialCatalog.ts`), **my
  learning book** or **my simple learning book** — then finds a custom book
  with the `ResourceFinder` and checks it with `detectResourceKind`, refusing
  one that is not that kind and saying why. All **without opening the book** —
  deliberately, because `openResourceUrl` calls `hideTeacherToolsPanel()` and
  would pull the panel out from under them.
- `resolveBookShareSource` decides whether a book can be linked at all. A book
  unzipped from a URL still can: `loadFilesystemFromUrl` names the filesystem
  after its source URL. A locally authored or locally imported book cannot, and
  the dialog shows publishing instructions instead of a useless `vfs://` link.
- **A link is never built from an address that does not hold a book.** The
  dialog loads the manifest to fill its target picker anyway, so a failure there
  replaces the link with an explanation. Pasting a bare repository address used
  to produce a link that opened to "Cannot parse book.json" for every student.

### What an address holds decides how it opens

- Nothing asks whether something is a learning book. `detectResourceKind`
  (`utils/resourceKind.ts`) applies one rule everywhere — opening from the
  web, a local ZIP or folder, a `?book=` link without `&simple`, and the
  teacher's student-link check:
  - a `book.json` → a learning book;
  - otherwise a `01.py` → a simple learning book;
  - otherwise → plain files.
- A **GitHub folder** is probed for its two marker files by raw address, so
  no API request is spent. A **ZIP** (Drive's included) is fetched once and
  looked inside; a ZIP book is unpacked into a filesystem named by its address,
  and a ZIP simple book stays `simplebook:<zip url>` so ticks survive. A
  **book.json address** is a book as it stands. Anything else is one file.
- A local ZIP or folder follows the same rule in `importLocalFiles` /
  `holdsSimpleBook`. The *simple learning book* checkbox is gone; its (i)
  explainer survives as `SimpleBookInfoButton`, used where a teacher says which
  kind of book a link is to.
- `?book=…&simple=1` still works for links already handed out.
- **`dialogs/ResourceFinder.tsx`** is the one way to find something online:
  GitHub (browse a username's repositories, or paste a repository, folder or
  file address), Google Drive (a share link, through `driveDirectUrl`), or
  any other `https` address. `GitHubRepoBrowser` lists every file and folder
  but lets only a **folder** ("Use this folder / repository") or a **ZIP** be
  chosen — what the folder is gets worked out afterwards. It is used by the
  Open dialog, the share wizard's repository step and the student-link dialog.

### Sharing code

- **Share** opens `dialogs/ShareCodeDialog.tsx`. The editor's Share icon and a
  file's right-click start at that file (Back reaches the choice); the File
  System toolbar's icon starts at the choice: this file, as the editor holds
  it, unsaved changes included — or all the filesystem's files. *What* and
  *how* are independent: a small filesystem fits in a link as well as one
  file does.
- **In the link** (`#share=`): base64url of deflated UTF-8 JSON
  `{v:1, files:[[path, text]], open, book?, isBook?}` (`utils/codeShare.ts`).
  It is the *fragment*, so no server ever sees a student's program and no
  server's URL limit applies. `deflate`, not `deflate-raw`, because every
  runtime with CompressionStream has it. The finished link's length decides:
  up to 2,000 characters fine, up to 8,000 with a warning, beyond that — or
  with any file that is not UTF-8 text — the option is greyed out with the
  reason.
- **Hosted** (`?filesystem=<url>[&name=<file>]`): a **Gist** for one file, a
  public **repository** (a ZIP, or the folder unzipped) for a filesystem, or
  **Google Drive** for either. `name` names a single file whose address has
  none (Drive's `uc?export=download&id=`). A gist link uses the unpinned
  `/raw/<file>`, so fixing the gist updates the same link.
- **A hosted link is checked before it is offered.** The last step runs
  `fetchSharedFiles` — the very function the recipient's load uses — and says
  what it found and whether it matches the code on screen. A web page where
  code was expected is reported as not shared publicly: that is Drive's
  sign-in page, and school Google accounts often forbid "Anyone with the link".
- `fetchSharedFiles` (`utils/sharedResource.ts`) tells a **ZIP** by its bytes,
  a **GitHub folder** by its address (one git-trees request, jsDelivr's flat
  listing when rate limited, then fetched raw), and anything else is **one
  file**. All fetching goes through `fetchResourceBufferOptional`, so Drive and
  hosts without CORS go through `/api/proxy` as books do.

#### Opening a link with the code inside: nothing is remembered

- `#share=` creates nothing by itself. A choice (`openEmbeddedShare`) asks:
  **Save as a new filesystem** (named through `dialogs.prompt({ validate })`,
  which refuses an empty, taken or reserved name — `validateFilesystemName`
  in `utils/filesystemNames.ts`), **Use a temporary filesystem**, or — when
  the link carries a book — **Open it in the learning book**. Opening the same
  link again asks again; nothing tracks it.
- **A temporary filesystem** is a real IndexedDB filesystem (everything in
  Coder reads IndexedDB) whose record carries `temporary: { session }`
  (`utils/tempFilesystem.ts`). The session id lives in `sessionStorage`, so it
  survives a reload of its tab and dies with it; the tab renews a heartbeat in
  `localStorage` every 30s, and at startup any temporary filesystem whose
  session has been quiet for 2 minutes is deleted (`staleTemporaryFilesystems`,
  tested as a rule). One per tab: choosing temporary again replaces it. While
  one is active an amber bar says so, with **Keep as a new filesystem**, and
  the dropdown marks it *(temporary)*.
- A `#share=` link pasted into an open tab changes only the fragment, so
  `hashchange` is listened for (asking about unsaved changes first).

#### Online code stays connected

- A filesystem opened from an online address — a `?filesystem=` link, or
  plain files opened from the web — records `source: { url, name?, digest }`
  on its record (`VFSFilesystem`; no schema change, records are whole
  objects). Its name is readable (`addressLabel`, made unique); old
  filesystems named by their URL are still found, and shown readably by
  `filesystemLabel`.
- **A revisit** fetches first, then asks *You have opened this before*:
  **Resume my copy** or **Reset to the online version** — saying so when the
  online version's digest has changed. Reset confirms first (it is lost work),
  then `replaceFilesystemContents`, which also deletes files the source no
  longer has. Unreachable, the copy is resumed with a note.
- **The File System toolbar's refresh icon** (`onResetToSource`) does the same
  reset at any time. Inside a book activity it is *Reset this activity* — the
  activity's online version is the book's.

#### A file from a book carries the book

- Sharing an activity's own file from a book that is online
  (`resolveBookShareSource`) adds `{ url, simple, activity, title }`: in the
  payload as `book`, on a hosted link as `&inbook=…&activity=…[&inbooksimple=1]`
  (`buildHostedShareLink` / `readHostedBookContext`).
- The recipient can then **open it in the learning book**
  (`openSharedCodeInBook`): the book opens, the code is written into the
  activity's own file, and the activity is entered. If they already have work
  in that activity they are asked first (*Replace your work?* → Keep mine).
- Only the file travels — never the activity's hidden files, instructions or
  tests. A Parsons puzzle cannot be shared at all (its pieces come from the
  answer).

#### A book being edited is shared whole

- In book edit mode there is no file-level Share. Teacher Tools' **Share this
  book with students…** (and the File System toolbar's icon inside an
  activity) opens the wizard in book mode over the `__booksrc__:` filesystem:
  a **GitHub repository** (files or ZIP), **Google Drive** (a ZIP — a Drive
  folder cannot be read), or a **link with the whole book inside**, marked
  *not recommended* (a link is a snapshot: changing the book means a new link,
  and ticks belong to each copy).
- A hosted book goes straight on to `StudentLinkDialog` with the address as
  `pending`: it is checked like any teacher's book and its activities offered.
- A link-held book (`isBook` in the payload) opens for the recipient as a
  book (`openEmbeddedBook`), from a temporary filesystem or a saved copy.

#### Stray files

- Files the browser cannot reach — a file whose folder has no entry — are
  repaired at startup (`repairOrphanedFiles`, rule `planOrphanRepair`): under
  Pyodide's system directories they are sweep debris from the old post-run
  walk (a 2 MB `/lib/python313.zip` in Default) and are deleted; anywhere else
  they were the user's, and get their folders so they show. Before this one
  such file made Default "2 files", blocked sharing by link as "not text",
  went into every ZIP download, and kept `/lib` from being skipped by the
  post-run walk.
- Shared code never runs by itself.

### A repository address is somewhere to look, not something to fetch

- Teachers paste `https://github.com/them/their-repo`, not the address of a file
  inside it. `utils/githubRepo.ts` parses github.com and raw.githubusercontent.com
  addresses (`parseGitHubLocation`) and lists directories, and
  `dialogs/GitHubRepoBrowser.tsx` is the picker built on it: click into folders,
  choose a folder or a ZIP (see *What an address holds decides how it opens*).
- Directory listings go through GitHub's API; **file contents never do**, they
  come from raw.githubusercontent.com through `bookSource` as before.
- The API allows ~60 unauthenticated requests an hour **per IP**, and a school
  NATs a whole cohort behind one, so `listDirectory` falls back to jsDelivr's
  data API on a rate-limit. jsDelivr is the fallback and not the default because
  its cache can lag a teacher's push by hours.
- Opening a **book** never reaches any of this: a `book.json` or ZIP is fetched
  by address, a folder is told apart by probing its `book.json` / `01.py` raw,
  and a simple learning book finds its exercises by number (see below). A class
  of thirty opening a student link therefore spends no API requests at all. Only
  someone browsing, and a GitHub folder of *plain files* being opened (one
  git-trees request, with jsDelivr behind it), use the API.

### Simple learning books (no book.json)

- A folder, repo, sub-folder of a repo or ZIP of numbered `.py` files is a
  learning book with no manifest: `01.py` is an activity titled *01*, `01.txt`
  is its instructions, and `#! data.txt` lines at the top of that `.txt` name
  files to mount beside the exercise. Subfolders are ignored. Nothing can
  declare a test, so every activity is an example.
- **The folder is never listed.** The book is found by asking for `01.py`, then
  `02.py`, up to `99.py`, and it ends at the first number that is not there.
  Listing a GitHub folder means the GitHub API, which allows ~60 unauthenticated
  requests an hour *per IP* — and a school NATs a whole cohort behind one, so a
  class opening two books in a lesson could exhaust it and be told the book does
  not exist. Numbered files come from raw.githubusercontent.com instead, which
  has no such limit, and `HEAD` as the ref means not even the default branch is
  looked up. (`GitHubRepoBrowser` still uses the API, but only a teacher
  building a link ever opens it.)
- Because a missing file is now *data*, it has to be told apart from an
  unreachable one: `fetchResourceBufferOptional` (`utils/bookSource.ts`) returns
  null only on a 404 and throws when no mirror could be reached, so a dropped
  connection reports a problem instead of quietly shortening the book.
- A probe answered with a **web page** counts as missing (`looksLikeWebPage`).
  Plenty of hosts — this app's own dev server included — answer anything they do
  not have with their index page and a cheerful 200, and believing that publishes
  99 exercises, 97 of them holding somebody's HTML.
- Numbers are probed `PROBE_BATCH` at a time, so a lesson's worth of exercises
  costs one round trip. Everything a batch asks for past the gap is wasted, which
  is the trade for not listing.
- `utils/simpleBook.ts` owns it. The pure half (`parseSimpleBookGuide`,
  `buildSimpleBookManifest`, `simpleBookExerciseNumber`) is tested directly; the
  rest turns a source address into something with a `read(name)` on it.
- **It is addressed as a URL, not special-cased.** A root is
  `simplebook:<source>` and a file `simplebook:<source>#<name>`, which
  `fetchBookManifest` and `resolveBookUrl` recognise. Everything downstream —
  challenge filesystems, guides, student links, completion ticks, Reset book —
  then works with no branch of its own.
- The root URL is the **source address**, never a freshly-minted filesystem id,
  so completion ticks (`${rootUrl}::${challengeId}`) survive closing and
  reopening the book. Activity ids carry an FNV-1a digest of that address
  (`simpleBookIdPrefix`) because every simple book holds an `01.py` and the
  challenge filesystem is named `__book__:<id>`.
- **`#!` lines are directives, not prose.** `parseSimpleBookGuide` takes them off
  the top of the `.txt` (blank lines between them are still the top) and mounts
  each named file under its own name. A `.txt` with nothing else in it leaves the
  exercise with no instructions at all, exactly as if the file were absent — the
  panel then shows `SIMPLE_BOOK_NO_INSTRUCTIONS`.
- The guide is headed `NN Instructions` by `BookPanel.tsx`, not by anything
  embedded in the text: a simple book's `.txt` renders as plain text
  (`isPlainTextGuide`), so a markdown heading would show as literal `#` — and
  plain text is the point, since these are typed in Notepad and the markdown
  renderer would eat the asterisks and underscores a teacher writing about
  Python is very likely to use.
- Probing has to read every `NN.py` to know it exists, so opening a book reads
  the book; only the `#!` files are left until an activity is entered. Reads are
  memoised per source, so re-entering an activity costs nothing.
- The opened book is cached per source. Opening the book, **Reset challenge** and
  **Reset book** all call `invalidateSimpleBook`, because each of those means
  "give me the teacher's files again".

### Shared files live anywhere up the book tree

- A challenge's `py`, `guide` and `additionalFiles` are looked up in the
  sub-book holding the activity **and then in each enclosing book up to the
  root** (`bookFileBaseUrls` in `utils/bookLoader.ts`), nearest first.
- Books keep one helper module at the top and `import` it from activities
  sections down — tutorial 4 declares a bare `"fp_utils.py"` in `lists/`,
  `standard_functions/` and `practice_exercises_a/` while the file sits beside
  the root `book.json`. Resolving only against the sub-book 404s, and because a
  missing additional file aborts the whole load, the student got
  "Failed to load challenge" and an empty editor for every activity in those
  sections.
- The walk is a list of candidate *directories*, not a `../` prefix, because
  `resolveBookUrl` concatenates strings for a `vfs://` book (one unzipped into
  the virtual filesystem), where `../` would mean nothing. A declared `../` is
  therefore stripped by `challengeFilePath` and answered by the same walk.
- It never climbs above the root book: a sub-book hosted on a different origin
  gets no fallback at all.
- Whatever directory a file is found in, it is written to the challenge
  filesystem at its declared name (`/fp_utils.py`), because the exercise does a
  plain `import fp_utils`.

### Read-only data files

- `"readOnly": true` on an `additionalFiles` entry marks a file the activity
  depends on. A student who edited one (a CSV a test reads) was marked wrong
  for a correct program. It is opt-in, so a book can still hand out a file to edit.
- `readOnlyPathsOf` (`utils/bookLoader.ts`) lists them; `readOnlyPaths` in
  `App.tsx` is empty in book edit mode and once the activity is left.
- Clicking one shows it over the editor (`readOnlyFileView`, the view a Parsons
  puzzle uses for every file) with *Back to your program*. It is never loaded
  into the editor, so `openFilePath`, Run and Submit stay with the program.
  Debug and Trace close it, because they show themselves in the code.
- It has a padlock in the file browser, and rename, delete, upload over it and
  Save as over it are refused. Copy to… and download still work.
- **A run's changes to it are not kept** (`syncFilesFromPyodide`): opening the
  file with `"w"` by mistake must not break the exercise either. So never mark a
  file that the program is meant to change.
- Re-entering an activity fetches its read-only files again, which repairs a
  copy changed before the file was marked. Offline, the copy stays.
- In book edit mode a padlock beside the eye switches it on and off.
- Tests: `bookLoader.test.ts`, `e2e/readonly.spec.ts`.

### Files in subfolders get real folders

- The file browser lists a folder's children by `parentPath`, starting from
  `/`. A file stored at `/data/stations.csv` with no `/data` folder entry was
  therefore unreachable: mounted into Pyodide and readable by the program, but
  never shown. Book `additionalFiles` in subfolders (a multi-file project with a
  `data/` or package folder) and programs that write into a subfolder both
  produced exactly that.
- `writeFile` (`utils/virtualFS.ts`) now creates any missing ancestor folders
  first (`ensureAncestorFolders`, pure half `ancestorFolderPaths`), so every
  caller gets them — book loading, the post-run sync and book editing. The ZIP
  and file-map importers, which had their own copies of the loop, now share
  it. A folder created by a racing sibling write is refused by the unique
  `byFsAndPath` index, and that refusal is ignored.
- A folder whose files are **all** hidden is hidden with them
  (`foldersHoldingOnlyHidden` in `utils/bookLoader.ts`), otherwise a hidden
  `instance/database.db` leaves an empty `instance` folder on show. A folder
  with anything visible beneath it stays.

### Books written in this browser are kept

- A book being edited lives in a `__booksrc__:<name>` filesystem
  (`utils/bookEditStore.ts`), hidden from the filesystem list. Closing a book
  only ended the session, and nothing listed those filesystems, so a book built
  in the browser looked lost the moment it was closed or the page reloaded (the
  stored book position is never restored at start-up). Worse, creating another
  book of the same name — or a student opening a book ZIP of that name, which
  `importLocalFiles` stages in the same namespace — deleted it.
- **New learning book** asks for a name (refusing one a browser book already
  has, case-insensitively), then where to build it:
  - **in a local folder** (recommended, and offered only where
    `showDirectoryPicker` exists). It must be an **empty** folder: a folder
    holding a book is edited with *Edit a local folder learning book*, not
    created over. Every change is mirrored to disk, as before.
  - **in this browser**. The filesystem record gets `authoredBook: { title }`
    (`claimBookSourceFs(name, true)`), as does a book opened for editing from a
    ZIP, since its edits exist nowhere else until exported. Folder-connected
    books are not marked: the folder is the book.
- A marked book is **never deleted to make room**: `bookSourceFsName` (tested)
  numbers a clashing name instead, for new books, ZIP edits and a student's
  ZIP staging alike. Unmarked `__booksrc__:` filesystems (a book opened from a
  ZIP or folder) may still be replaced, as they always were.
- Marked books are listed in the File System panel's filesystem menu under
  *Learning books you are writing* (with ZIP download and delete), and Teacher
  Tools offers *Continue a book in this browser* while any exist. Choosing one
  from the menu asks **Edit the book** or **Open as a student**
  (`handleOpenAuthoredBook`): the first is `openBookSession` +
  `enterBookEditSession`, the second opens `vfs://fs:<id>/book.json` like any
  book. Filesystems made before the marker existed are not listed: an edit
  draft and a student's staged ZIP cannot be told apart.

### Parsons puzzles

- A challenge with `"typ": "parsons"` is a **Parsons puzzle**: its `py` file is
  the *answer*, and the student puts its shuffled lines back in order. Parsons
  activities carry **no `tests`**. The file format is Python Sponge's, widened:
  - a line ending `#distractor` is a wrong line;
  - `# start` … `# end` fences a **block** of movable lines and everything
    outside every block is fixed. There can be **any number of blocks**, and a
    line moves only within its own: fixed lines are walls. A `# start` with no
    `# end` runs to the end of the file, and a file with no markers is one block.
    Markers match `^\s*#\s*(start|end)\b`, so `# starting values` is code, not a
    marker (Sponge's prefix match took it);
  - a two-character backslash-n inside a line makes one multi-line fragment —
    outside a string literal only (`splitAtLineBreaks`), so
    `file.write(line + "\n")` stays one line;
  - blank lines inside a block are dropped.
- **Indentation is the teacher's choice**: `"parsons": { "indent": "given" | "student" }`.
  When it is absent it is `"student"`, as in Sponge, so old puzzles are not made
  easier; a new puzzle starts as `"given"`. An answer with nothing indented
  within its blocks is always given (`canIndent`). Tutorial 4's proofs indent
  with U+2800, which is not `\s`, so they land here.
- **One view, no bank** (`components/ParsonsView.tsx`). The puzzle shows as the
  program it is: fixed lines in place, movable lines with a `⠿` handle on a
  tinted band per block, and every fragment — distractors included — in its
  block from the start. Each movable row's controls are on its **left**: the
  handle, an **eye** that hides the line (Delete does too), and under student
  indentation ‹ ›; then a separator, then the code. A **hidden** line is left
  out of the program and waits, struck out, in a section after a blank line
  below the program, where it can be neither dragged nor indented; shown again
  it returns to the end of its own block. A block's order is kept as shown
  lines then hidden ones (`moveShown` / `setHidden`), which is how they are
  laid out. The
  line numbers are the assembled program's, so a traceback's line 7 is row 7.
  The row the debugger is on is highlighted (`activeLine` through `rowAt`),
  which is what lets Debug and Trace step through a puzzle. Drag works only
  within a row's block; Alt+↑/↓ move a line, ↑/↓ move focus, ←/→ and ‹ ›
  indent under student indentation (at most one level deeper than the kept
  line above, `maxIndentAt`). Focus follows a moved line through a layout
  effect, not `requestAnimationFrame`, which a hidden tab never runs.
- **Highlighting is Monaco's tokenizer with our colours** (`.parsons-tok-*`,
  copied from `MONACO_*_THEME`), not `colorize()`. colorize's `mtk` classes are
  styled by whichever Monaco theme stylesheet loaded last. In the dev server a
  second Monaco instance appears (App.tsx's `loader.config` switches to the
  local package after start-up, so a later `loader.init` returns another
  instance), and its default light theme turned a puzzle black — and, through
  `useMonaco()`, the real editor white. So the view is handed the editor's own
  instance (`monaco={monacoRef.current}`) and never makes one.
- `utils/parsons.ts` is the pure half, tested in `parsons.test.ts`:
  `parseParsonsSource` → segments of fixed lines and blocks. A block's levels
  count from its **base indent**, so a block inside a `def` assembles inside the
  `def` (the old port wrote it at column 0), and in the answer's own indent
  unit (`detectIndentUnit`, not a hard-coded two spaces). `parsonsRows` /
  `assembleCode` give the rows and the program; `gradeParsons` runs the
  js-parsons LIS grader per block (messages say "Block 2:" when there are
  several). In given mode a line's identity is indent + code, so identical
  lines at different depths are graded by order, never by an indentation
  message the student could not act on.
- **The arrangement** (`{ v: 2, blocks: { b0: { order, removed, indents } } }`)
  persists in `pythoncoder-parsons-state` under `${rootUrl}::${challengeId}`,
  like completions. `migrateArrangement` keeps a saved one only while its ids
  still fit the parsed problem; the old two-panel shape becomes "what was left
  in the bank is hidden". A fresh shuffle is never already solved.
  **Reset challenge** and **Reset book** clear it, and opening a different book
  clears the active challenge, so its puzzle does not linger.
- **`codeText` stays the source of truth.** Every arrangement change reassembles
  the program and pushes it through `replaceProgrammaticEditorCode`, so Run,
  Debug, Trace and the runtime switches work on a puzzle without a branch of
  their own.
- **`openFilePath` deliberately stays null.** `handleEnterChallenge` skips
  `loadCodeText` for a Parsons activity, which makes `saveCurrentToVFS` a no-op,
  so an arrangement can never overwrite the answer. The `py` file is also in the
  challenge filesystem's `hiddenPaths` (`parsonsHiddenPaths` in
  `utils/bookLoader.ts`): it stays *in* the filesystem, just out of the file
  browser, or the student would be looking at the answer in order.
- **A file clicked in a Parsons activity is only looked at.** It shows
  read-only over the puzzle (`parsonsFileView`, *Back to the puzzle*), and is
  read again whenever the filesystem changes, so a run's output file can be
  watched. Loading it into the editor set `openFilePath`, and the next run's
  save wrote the assembled program over the data file — a stock-taking puzzle
  then failed on its own `stock.csv`.
- Submit has no tester worker: `submitParsons` grades in-process and writes one
  synthetic `TestCaseResult` with `reveal: false`, plus the grader's messages as
  `reasons`, so `TestResultsBar` shows ✗ *Not correct:* and the first reason.
  The full feedback (every message, per-line tints and ✗s) is in the view.
  Ticks go through `persistCompletion`, which is why `isTaskChallenge` accepts a
  challenge with no `tests`.
- `isParsonsChallenge` is gated on the *parsed problem*, not just
  `activeBookChallenge.typ`: `activeBookChallenge` outlives a walk back to the
  contents.

#### The Parsons GCSE books

- `ParsonsGCSE1/` to `ParsonsGCSE4/` (plan and contents in
  `ParsonsGCSE1/PLAN.md`) are shipped Parsons books kept inside the Edexcel
  GCSE Programming Language Subset: no f-strings, `break`, `+=`, `in` as a
  test, negative indexes, `global`, or `print` of more than one item. Each is
  generated by `scripts/build_parsons_gcseN.py`, which share
  `scripts/parsons_gcse_common.py` (sections, puzzles, guides with example
  runs from the answer, `checks.json`).
- `parsonsGcseBooks.test.ts` checks every `ParsonsGCSE*` book. It enforces
  those PLS rules, and under native Python it proves each puzzle has one
  answer: no single-line move, re-indent, or distractor swap may print the
  same as the answer on the inputs in the book's `checks.json`. Each run is
  seeded (`random`), records `time.sleep()` as a pause, works in a fresh
  folder holding the puzzle's data files (and compares every file there
  afterwards), and draws with `scripts/parsons_gcse_turtle.py`, a stand-in
  turtle that reduces a drawing to its lines and fills — so two arrangements
  that draw the same picture count as the same answer. The seeding cannot
  see two independent `randint()` lines being swapped, so those are kept
  fixed by hand.
- A turtle puzzle carries a `t` test naming a hidden `cNN_drawing.py` (the
  answer without markers or distractors) purely so `![…](turtlepreview)` in
  its guide shows the drawing; Submit grades a Parsons puzzle itself and never
  runs it. Data files are ordinary visible `additionalFiles`.
- Guides are written one line per paragraph: BookPanel's renderer turns a
  newline inside an ordinary paragraph into `<br>`, and has no lists. Notes are
  `>` quote blocks (`renderQuote`: a segment whose every line starts with
  `>`; its lines join with spaces as markdown wraps them, and a bare `>` line
  starts a new paragraph inside it).
- A kept distractor is flagged `notNeeded`: a red ✗ beside the line, and its
  own message naming how many lines do not belong, instead of js-parsons'
  generic "wrong, or in wrong order". Submit's results bar shows the first
  message (`OverallTestResult.reasons`) beside its ✗.
- The PLS rules live in `utils/pls.harness.ts` (test-only), shared with the
  GCSE Exam Practice book's test.

#### The GCSE Exam Practice book

- `GCSEExamPractice/` is Python Sponge's 36 one-activity "Section 6: Practice
  Activities" books (`activities/` and `apages.html` on the old site) as one
  book: a *Before you start* page, then eight sections in apages.html's order
  (maths library, strings, turtle, lists, records, subprograms, files,
  hardest), each `cNN.md` / `cNN.py` with its data files beside it. Unlike the
  Parsons books its files are the source: there is no build script.
- Every task has a model solution `cNN_sol.py`, named by `sol` (the book
  editor's Solution tab, and its check of all solutions); the old site had
  none. Only the two turtle tasks mount theirs, hidden, because a `t` test
  draws it.
- `gcseExamPracticeBook.test.ts` runs every solution and starter under native
  Python as the tester does (prompts written, inputs from the test, the data
  files in a fresh folder, written files read back, turtle on Coder's own
  tkinter headless with the canonical SVG) and puts the result through the
  real `evaluateAll`: each solution must pass and each starter fail. Every
  `**Example input**` / `**Example output**` pair in a guide must be what the
  solution prints, and solutions and starters must stay inside the PLS and
  be indented in fours (the old site's were two-space; a rearranging puzzle's
  deliberately wrong indents were doubled with everything else).
- Brought over with fixes: patterns ending `\.` under `ignore: "p"` (the
  flag strips the `.` from the pattern too, leaving an invalid regex, so the
  maths task could never pass); `while True`, `+=`, negative indexes and a
  two-item `print` in starters; guides with lists (the renderer has none) or
  examples that disagreed with the program; a comment count the starter
  already met; a file test that did not check the file's start or end.

#### Authoring a puzzle in the book editor

- An exercise has three kinds (`ExerciseKind` in `utils/bookEditStore.ts`):
  **Example · Task · Parsons puzzle**, chosen from the icon on its row (a puzzle
  piece for Parsons, in the student's contents too) and from **Add exercise**.
  `withExerciseKind` does the manifest side; `handleSetExerciseType` (App.tsx)
  confirms before tests are dropped, and offers a task's solution file as the
  new puzzle's answer.
- A Parsons activity in edit mode shows the answer in Monaco with a bar above it
  in place of Starter/Solution:
  - **Answer | Preview as student**;
  - **Fixed / Movable / Distractor** for the selected lines, also on the
    right-click menu (`editor.addAction`, shown only under the
    `coderParsonsAuthoring` context key). They call `setParsonsRole`, which
    rewrites the markers as one undoable edit and keeps the selection on the
    same lines;
  - **Indentation: given / student sets it**, saved to the manifest;
  - the counts and warnings from `parsonsSummary` (no lines to place, a block
    with one line or only distractors, a distractor identical to an answer line,
    a block whose first line is deeper than its others).
- Each line is marked by role (`parsonsLineRoles`): a lock, a handle with a
  blue tint, or a red ✗ in `linesDecorationsClassName` (the glyph margin is
  breakpoints'), with the marker comments faded. So the file stays the marker
  format, round-trips, and can still be typed by hand.
- **Preview as student** saves the answer, empties the editor
  (`clearEditorForSwitch`, so `openFilePath` is null exactly as for a student)
  and shows the puzzle shuffled, unpersisted. Submit grades it with edit mode's
  transient tick. **Answer** reloads the file. Nothing in a preview can be saved
  over the answer.
- The Tests tab of a Parsons activity explains that it needs no tests.

### Turning the page stops the run

- Every book navigation (`handleBookNavStateChange`, `handleEnterChallenge`,
  `handleCloseBook`) first calls `stopRunBeforeNavigating`. Without it the panel
  moved to the next activity but `canSwitchCodeSource()` refused the swap, so the
  student read page 3 with page 2's code and filesystem still loaded.
- Stopping is not instant — a trace worker acknowledges and flushes its final
  events before terminating, and a pygame/turtle main-thread run only unwinds
  when its loop next sees the stop flag — so `stopAndAwaitRuntimeRelease`
  (`utils/runtimeRelease.ts`) polls `isRuntimeSourceLocked` until the runtime
  lets go, with a timeout so a wedged runtime cannot freeze navigation.
- It also restores the layout if the run being left was still presenting,
  otherwise navigating out of a pygame run left the student in the full-canvas
  presentation layout. A run that ended normally has already done this itself.
- Navigation reads `challengeLoadIdRef` before awaiting and bails if it moved:
  the await is long enough for a second click to land.

### Resetting an activity, or a whole book

- Both live in the Book panel's options (⋯) menu, which is rendered at the
  contents level too — **Reset book** belongs there, and only **Reset challenge**
  is challenge-only. Both confirm through `useDialogs()` first; never a native
  dialog.
- Reset is never disabled. It used to be gated on "does this activity have a
  saved filesystem", tested with an exact match on `__book__:<id>` — but
  `getOrCreateChallengeFs` names them `__book__:<id>:<display name>`, so the
  check never matched and the menu item was permanently greyed out. Anything
  matching a challenge filesystem by name must accept both forms
  (`isChallengeFsName`); resetting an activity that has no saved work is
  harmless anyway, it just re-fetches.
- **Reset challenge** re-enters the activity with `forceReset`, which deletes
  its filesystem and re-creates it from the book's files.
- **Reset book** (`handleResetBook` in `App.tsx`) walks the whole tree with
  `collectBookChallengeIds` and deletes every challenge filesystem in it. The
  activity on screen goes through `handleEnterChallenge(…, true)` instead, so
  the editor is never left pointing at a filesystem that has just been deleted;
  the ref holding it outlives a walk back to the contents, so it is only used
  when `bookNavState.activeChallengeId` agrees.
- Completion ticks are a separate button in that dialog rather than a silent
  side effect: starting the exercises again and handing the book to someone else
  are different wishes. Clearing them is `clearCompletionsForBook`, which only
  touches keys prefixed with this book's root URL.

### How far through the book the student is

- A tick on an activity was the only progress a student could see, and it was
  only visible from inside the section holding it: the contents one level up
  showed a row of identical sub-books whether they were untouched or finished.
- `collectBookProgressIds` (`utils/bookLoader.ts`) walks the tree once and
  returns both halves of the answer — every activity id beneath the book being
  browsed, and the same ids split per sub-book child. The split is keyed
  `${index}-${child.id}`, matching the contents row's React key, because ids are
  **not unique across a tree** (one shipped template reuses one) and two
  identically-named sections must not share a count.
- A sub-book that fails to load contributes an empty list rather than aborting
  the walk, exactly as `collectBookChallengeIds` does — one broken section must
  not cost the rest of the book its figures. Cycles are refused against the
  *chain of ancestors*, not a global visited set, so two sections are still
  allowed to point at the same sub-book.
- The ids are fetched once per book being browsed and held in state; the counts
  themselves are derived at render time against `completedChallenges`. Ticking
  an activity changes which ids are complete, never which ids exist, so nothing
  re-walks the tree on a tick.
- A section row shows a **tick** when every activity beneath it is complete, a
  part-filled **`ProgressRing`** and `done/total` when some are, and nothing at
  all when none are — an empty ring on every untouched section is noise. Both
  use the same emerald as an activity's tick, so there is no second colour to
  learn.
- The **percentage bar is the root's only**. Inside a section it would report
  that section alone while looking like the book's, which is why it is gated on
  `breadcrumb.length === 0` rather than on whichever contents are on screen.
- All of it is skipped in **book edit mode**: the live manifest there is owned
  by `bookEditStore`, and a teacher arranging exercises is not a student with
  progress.

### Prev / next works at the contents level too

- The header's arrows move between *activities* while one is open, and between
  *sections* while a sub-book's contents are. `findSiblingSection`
  (`BookPanel.tsx`, exported for its test) asks the **parent** manifest for the
  sub-book before or after this one, stepping past any loose activities between
  them.
- It stops at the parent rather than climbing further, which is the difference
  between it and `findChallengeOutsideCurrentBook`: the activity arrows run the
  whole book end to end, the section arrows move within one level of contents.
- A sibling replaces the **last breadcrumb entry** rather than pushing a new
  one. A crumb records a section's own name against its *parent's* url (that is
  what `navigateInto` pushes), so appending instead would read "Selection ›
  Loops" for two sections that are siblings.
- The arrows render only when a sibling exists in either direction, so the root
  of a book — which has no siblings — is unchanged.

### Virtual filesystem & local folders

- `utils/virtualFS.ts` is an IndexedDB-backed store of multiple named filesystems
  (`default` always exists with `main.py`). `FileSystemPanel` browses them.
- A local OS folder can be connected via the File System Access API. When the
  active filesystem is the connected one, mutations (save, new file/folder,
  rename, delete) are **mirrored to disk** through `syncToLocalFolder` in
  `App.tsx`. There is no inbound file-watching (the API can't); a manual
  "Reload from folder" button re-reads disk. Permissions reset on page reload.

### The right sidebar

- Mirrors the left sidebar: one card, one collapse control at the very top, and a
  divider between sections. It stacks, top to bottom, **Learning book · Teacher
  Tools · Structure** — the book is always the top section because it is what a
  student is working through.
- The **last visible section fills the leftover height**; the ones above it are
  sized in pixels and dragged with a `row-booksec` / `row-teachersec` handle. Each
  section scrolls its own content, so a long Teacher Tools list never pushes the
  Structure panel off screen. A newly opened book resets to **75%** of the stack
  (`bookSectionHeight` back to `null`); a drag pins it to a pixel height.
- The collapse strip is present whenever the sidebar has *anything*, and the whole
  sidebar disappears only when it has nothing — no book, no Teacher Tools, no
  Structure. Collapsed, it becomes a 32px rail with an icon per section.
- A section **arriving** re-opens a collapsed sidebar (`prevRightSectionsRef`).
  Without that, opening a book or ticking Structure looks like nothing happened.
- The Structure panel used to live in two places (bottom of the right column in
  developer view, its own column in minimal view). It now has one home in both
  view modes, which is why `rightColSplit` and `structureColWidth` are gone.

### Folding the editor and console

- The Code Editor and Console headers carry a double chevron (`FoldButton`)
  that folds the panel vertically to its header strip, the up/down counterpart
  of the sidebars' collapse. Both folds persist in `LayoutPrefs` and
  `NamedLayout`, and **Restore defaults** and switching view mode clear them.
- A fold is offered only where a neighbour can take the height it gives up:
  the editor only in minimal view (the output panel is below it), the console
  only when the Display pane is below it or the editor above it. Anywhere else
  it would just leave a gap, so `canCollapseEditor` / `canCollapseConsole` hide
  the control and a remembered fold waits until it can apply.
- Both folded with no Display pane would fold neither, so the editor yields and
  stays open, with the console's header at the bottom of the column
  (`isOutputHeaderOnly`). The console's chevron then points down, because that
  is the way that panel folds.
- Folding hides, never unmounts: Monaco (the dispose churn) and the xterm
  console (its buffer) stay mounted under `hidden`. The other console tabs
  unmount, as they already do when not selected.
- **xterm's fit must be skipped while hidden** (`fitToBox` in
  `ConsoleTerminal.tsx`). FitAddon reads a `display: none` box's computed
  width as `"100%"` — 100px — and refits to ~11 columns; a prompt written then
  stayed broken across lines after the console came back.
- Something arriving opens its panel: an `input()` request opens the console
  (except in popup-dialog input mode), and opening a file or turning to a book
  activity opens the editor.
- **The console folds for a drawing** (`consoleAutoFolded`, never persisted).
  When a run's Display surface appears before the program has written to the
  console (`foldConsoleForDisplay`: pygame/tkinter/stdctx starting, a chart, the
  first turtle frame), the console folds to its header so the drawing gets the
  room. The run's **first program output** — print, stderr, an error, an input
  echo, `input()` itself — opens it again (`appendProgramOutput`), and opens a
  student's own fold too, so an error is never behind a header. Only the first,
  so a student who folds it again mid-run is not overruled on every print. The
  app's own lines (`[INFO]`, `[RUN FINISHED]`) go through plain `appendOutput`
  and open nothing, or the console would pop open at the end of every run. The
  automatic fold lapses whenever there is no Display pane, and each run
  (`resetExecutionState`) decides afresh.

### The Display pane

- **Every** kind of visual output lives in one **Display pane**, rendered directly
  below the Console inside the Console Output panel, with a draggable divider
  between them (`DisplayPane.tsx`, wired in the output region of `App.tsx`).
  Console and drawing are therefore always on screen together — the common case
  is a program whose console input drives what it draws. The Structure panel is
  purely static analysis (Outline / Hierarchy / Class / Notes) and owns no
  program output.
- The surfaces share the pane, chosen by `DisplaySurface`
  (`'canvas' | 'tkinter' | 'turtle' | 'stdctx' | 'plot'`): the shared main-thread
  `<canvas id="canvas">` (pygame and the pyo-js turtle), tkinter windows, the
  Basthon SVG turtle, the stdctx canvas and charts.
  A surface is offered once it has something to show; a tab strip appears in the
  Display header **only** when a program drives more than one.
- **Every Debug/Run/Trace starts with an empty Display pane**
  (`resetExecutionState`): the canvas, tkinter, turtle and plot surfaces are all
  retired, and the ones this run uses come back as it starts or draws. A
  drawing outlives its program only until the next run. tkinter was once missed
  here, and a finished GUI from another book stayed on screen through every
  later run of an unrelated `print("hello")`.
- All three surfaces stay mounted and are hidden with the `hidden` class, never
  unmounted — both canvases are driven imperatively through refs, so a remount
  throws the drawing away. For the same reason `DisplayPane` itself stays mounted
  while it has nothing to show: a run starts drawing into the canvases before
  React has flushed the state that reveals the pane.
- The console/visual divider remembers two percentages, because the same number
  means different things in a corner panel and on a full screen: `displaySplit`
  while editing and `presentationDisplaySplit` during a full-run presentation.
  Both live in `LayoutPrefs` (so they survive a reload — the only sizes that do),
  in `NamedLayout`, and in **Restore defaults**.
- Because the Display pane rides inside the output panel, every presentation mode
  now wants the same panel set — output and nothing else. One
  `enterRunPresentationMode(kind)` / `restoreRunPresentationMode()` pair over one
  snapshot ref covers pygame, turtle canvas, SVG turtle and plain console; `kind`
  only picks which run flag to raise.
- **A run restores the layout the moment it ends** — worker `done`, worker
  `error`, forced stop, and the main-thread `finally` all call
  `restoreRunPresentationMode()`. The old "Return to editor" bar depended on
  every one of those endings remembering to arm a `pendingRestore` callback, and
  pygame and turtle runs (which end in the most places) kept missing one,
  stranding the student in the full-screen layout. The one exception is opt-in:
  see *Stay on run view* below — and it still lives inside that single function,
  so no ending can miss it.
- Restoring always forces `visiblePanels.output` back on, snapshot or not,
  because the Display pane lives in that panel — a pygame window or turtle
  drawing must outlive the program that made it.
- The snapshot is taken from `visiblePanelsRef` / `leftWidthRef`, not the render
  closure: a run can now start before React has re-rendered with the restored
  panels, and a stale closure would snapshot the presentation layout and never
  give the screen back.
- **A run's layout is never saved as the student's.** Layout prefs are written
  on every change, so a reload mid-run (or on a held run view) used to come
  back to the output-only run layout with no editor. While the snapshot
  exists, `layoutPanelsToPersist` (`utils/storage.ts`) saves its panels
  instead — with output on, as the restore gives them back — and the persist
  effect depends on `isRunLayout` so entering or leaving the run re-saves.
- Debug and trace deliberately keep the normal layout, so `showTurtleSvg`,
  `beginStdctxRun` and `beginMainThreadCanvasRun` each force `visiblePanels.output`
  true and select their surface. Without that, a debug run draws into a hidden
  panel and looks as though it did nothing.

### Autocomplete is Jedi, in a worker of its own

- Monaco knows no Python beyond its tokenizer, so on its own it offers only
  words already in the file. **Jedi** (with parso and its bundled typeshed
  stubs) ships with Pyodide; `workers/completion.worker.ts` loads it into a
  Pyodide of its own — never a program's, since a run can hold its worker for
  minutes — and `python/coder_complete.py` asks it: `complete`, `describe`
  (signature and first docstring paragraph, fetched only for the item on
  show, through `resolveCompletionItem`) and `signatures` (parameter hints).
- `utils/completion.ts` is the page's side: `CompletionClient` and
  `registerPythonCompletion`, registered once per Monaco instance
  (`monacoWithCompletion`, since the dev server can make a second). Every
  request carries the editor's live text; the filesystem's `.py` files are
  sent separately (`syncCompletionFiles`: on the editor's focus at most every
  2s, a filesystem switch, a run's end) and written under `/project`, so
  `import helper` completes from the student's own modules.
- It starts on the editor's **first focus**, and then only after the trace
  worker's warm-up says `runtime-ready` (or 10s), so it never competes with
  the first Run. Jedi's first answer costs a second or two of stub reading,
  which the worker pays while warming. Until it is ready — and if it fails,
  for good — the providers answer nothing and Monaco's word-based suggestions
  are what the student sees.
- The worker answers newest first: a request overtaken while it waits gets
  `null`, so fast typing never builds a backlog. Requests time out (8s the
  first, then 2s).
- **Settings → Autocomplete** (`appSettings.autocomplete`, default on) turns
  it off for assessments: the worker is disposed and never started again
  until it is switched back on.
- Tests: `completion.test.ts` (the client against a fake worker, and
  `coder_complete.py` under native Python with `jedi` — CI installs
  `jedi==0.19.2`, the version Pyodide 0.29.3 ships), `e2e/autocomplete.spec.ts`.

### Keyboard shortcuts

- `utils/shortcuts.ts` (`resolveShortcut`, tested as a table) decides every
  function key from the key and two facts: is a program running, and is the
  debugger paused with the step buttons on screen and enabled.
  **F5** Debug · **Ctrl+F5** Run · **Ctrl+Shift+F5** Trace · **Shift+F5** Stop ·
  while paused **F5** Continue, **F10** Step Over, **F11** Step Into,
  **Shift+F11** Step Out · otherwise **F11** toggles the full-screen editor.
  F11 means Step Into only while paused, which is VS Code's convention and what
  the step buttons' tooltips always said.
- A shortcut that starts a run **is a choice in the Debug / Run / Trace menu**:
  it sets `runModeChoice`, so the split button then offers the same mode.
- One listener on `window`, **capture phase**, so the key arrives before Monaco
  or the xterm console act on it. It always `preventDefault`s a key it claims —
  even one with nothing to do right now (`swallow`) — because F5 is the
  browser's reload and a student pressing it to run must never lose unsaved
  code. With a modal open (`[aria-modal="true"]`, `dialog[open]`) the key is
  still claimed but does nothing, which is why `DialogProvider` and
  `SaveFileDialog` now carry `role="dialog" aria-modal="true"`.
- The handler is re-pointed every render through `shortcutHandlerRef`, like
  `saveCodeRef`, because the listener is installed once.
- **Ctrl+Shift+> / <** size the editor font (a Monaco action, so inside the
  editor), as in Python Sponge; the older Ctrl+Alt+Shift chord still works.
  Monaco's own binding for those keys (in-place replace) gives way because an
  action's keybinding is registered after the defaults. The steps are the
  header dropdown's sizes (`EDITOR_FONT_SIZES`), so the dropdown always agrees.

### The full-screen editor (F11)

- `isEditorFullScreen` shows the editor alone. It is a render-time override,
  not a change to `visiblePanels`, so leaving it needs no snapshot: the sidebars
  unmount (they already do when toggled) but the output column is **hidden, not
  unmounted**, so the console transcript and any drawing are still there on the
  way back.
- It gives way to anything that needs the rest of the screen: a run of any mode,
  choosing a view or layout, toggling a panel, opening the Tab Group dialog.
- F11 from a held run view (below) first releases it to the pre-run layout, so
  the second F11 lands there rather than back on the run view.
- A button beside the editor's fold control does the same for the mouse.

### Stay on run view

- The Run entry of the Debug / Run / Trace menu (now Debug · Trace · Run, so the
  setting sits under Run) carries a checkbox, `appSettings.stayOnRunView`.
  Ticking it leaves the menu open: it is a setting of Run's, not a way to start.
- Ticked, `restoreRunPresentationMode()` at a run's ending keeps the run layout
  and its snapshot and sets `runViewHeld`. A bar above the panels then offers
  **Previous** (the snapshot), **Minimal**, **Developer**, and — only when the
  student has any — a dropdown of saved layouts.
- `restoreRunPresentationMode({ release: true })` always restores; the bar's
  Previous, book navigation (`stopRunBeforeNavigating`) and a Debug/Trace start
  use it. A new Run from the held view keeps the old snapshot, so Previous
  still means the layout from before the first of them.
- Choosing a view or layout drops the snapshot instead (`leaveTransientLayouts`).
- While held, `isRunLayout` stays true: the presentation display split is kept
  and the Panels menu stays disabled, as during the run itself.
- The hold needs a snapshot, so it applies to exactly the runs that took over
  the screen — every Run, and every main-thread run — never to Debug or Trace.

### The tab group

- **Tab group…** in the Panels menu (`TabGroupDialog`) ticks any of the central
  column's Code editor, Console and Display into one tabbed panel. The group
  always comes **last** in the column; a panel left out goes first. It is saved
  in `LayoutPrefs` and `NamedLayout`, and **choosing Minimal or Developer**,
  and **Restore defaults**, break it up.
- A group needs **two members on screen** (`visibleTabGroup`). The Display pane
  only exists once a program draws, and a Run's presentation layout hides the
  editor, so with fewer than two the column simply lays out as usual — the tabs
  come back by themselves when the second member does. A strip holding one tab
  would only be a header.
- **It is CSS, never a remount.** Each member keeps its place in the tree; the
  output column's two wrappers become `display: contents`, so the console and
  display boxes sit in the column beside the editor, and `order` places them:
  the left-out panel (`lead`) at the column's usual split, a handle, then the
  chosen tab filling the rest; other tabs are `hidden`. Monaco, the xterm
  buffer and both canvases survive every tab switch and every change of group.
  `groupSlot` (`utils/tabGroup.ts`) is the pure half and is tested.
- Every grouped panel draws the same `PanelTabStrip` in its own header, and only
  the chosen one is on screen, so the group reads as one panel while each
  member keeps its own tools (font size, copy, zoom, sub-tabs).
- Folding is off while grouped, as it is in full screen: the tabs already decide
  who has the room.
- **Something arriving brings its tab forward**, the tab-group form of the
  fold rule above: `input()` → Console; a Run → Console, Debug/Trace → Code; a
  breakpoint hit → Code; pygame/tkinter/stdctx starting, a chart, or a run's
  first turtle frame → Display; opening a file or an activity → Code
  (`revealEditor`). Later turtle frames deliberately do not, or a student
  stepping in the Code tab would be pulled away on every line.
- **input() borrows the Console tab from Display, and only until the next
  drawing** (`displayTabAfterInputRef`, `displayUpdated`). Printed output never
  moves the tab; what the program prints in reply to the answer stays in front
  of the student until it draws again — a changed turtle frame, a stdctx batch,
  a non-empty tkinter flush, a chart. pygame and the canvas turtle paint with
  nothing to hear, so their Display tab returns with the answer itself.

### Save as, and Copy to…

- The editor's save icon is a split button (`ui/SaveSplitButton.tsx`): the main
  half does whichever of **Save** / **Save as…** was chosen last, and choosing
  from its caret both switches it and does it. It starts on Save each session;
  Ctrl+S is always Save. Book edit mode shows plain Save (that tab saves into
  the book's own files).
- **Save as** (`handleSaveAsDialogSave`) writes the editor's text to the new
  path in the same filesystem and makes it the open file, *without* reloading
  the editor — undo, cursor and breakpoints carry on, and the old file keeps its
  last saved version. A taken name asks *Replace file?* first. Save with no file
  open is Save as.
- **Copy to…** on any file or folder's right-click (`dialogs/CopyToDialog.tsx`)
  picks a filesystem (the student's own, plus the one on screen even when it is
  a book activity's), browses its folders, and names the copy. A name already
  taken there is never overwritten: the dialog says so and selects the name for
  changing. `copyEntry` / `planEntryCopy` (`utils/virtualFS.ts`) copy a folder
  with everything beneath it and refuse a folder copied into itself. It copies
  what is saved, not the editor's unsaved changes.

### Selecting several files

- The File System panel selects as a file explorer does (`utils/fileSelection.ts`,
  `clickSelection`, tested as rules): a plain click selects one and opens it as
  before; **Ctrl/Cmd+click** adds or removes one and **Shift+click** selects a
  run from the anchor (the last plain or Ctrl click), neither opening anything;
  Ctrl+Shift adds the run. With the list focused, **Ctrl+A** selects all,
  **Escape** clears, **Delete** deletes. A selection lives in the folder on
  screen — navigating clears it, and a reload drops what is no longer listed.
- Right-clicking inside a selection of several opens a shorter menu for all of
  them: **Copy to…**, **Download as ZIP**, **Share…**, **Delete N items**.
  Right-clicking anything else selects it alone first, as Explorer does.
- **Delete** keeps what a single delete would refuse (Default's `main.py`, the
  file open in the editor) and says so in the confirmation.
- **Copy to…** (`CopyToDialog`, given `entries`) has no name box for several:
  they keep their names, and if any is taken in the folder chosen, nothing is
  copied and the taken names are listed.
- **ZIP** and **Share** take the files under the selection *re-rooted at the
  folder it is in* (`selectionFiles`): a selection in `/project` arrives at the
  top of the ZIP, or of the recipient's filesystem. The Share wizard's `selection`
  scope is cut from the same `loadFilesystem` read (so hidden activity files stay
  out and unsaved editor changes go in), and is offered in a book activity, where
  "all my files" is not — the student chose these files. Not in book edit mode.
- **Menus stay on screen.** The New file / New folder menu hangs right-aligned
  under its button and the panel clips it, so in a narrow sidebar it used to
  start off the left edge; it and the right-click menu are measured as they
  open and moved inside (`nudgeInside`) by a transform.

### New file opens in the editor

- **New file** in the File System panel asks about the editor's unsaved changes
  first (Save / Don't save / Cancel — `handleBeforeNewFile`), then for a name,
  then opens the new file. Only one file is ever open, deliberately: a second,
  unsaved tab is too easily lost in a browser.
- Uploads never do this — only New file, which is marked `isNewFile` on the
  panel's pending entry. The name dialog refuses an existing file's name
  (`refuseExistingFile`), because saving an empty new file over it would wipe
  it, and the new file is typed by its own name rather than always as `.py`.

### Indentation follows the file

- Books arrive indented with two spaces as often as four. One Monaco model
  serves every file and a model only guesses indentation when it is created,
  so `replaceProgrammaticEditorCode` (and `handleEditorMount`) set each file's
  indentation as it arrives: `detectIndentUnit` (`utils/indentation.ts`), or
  **4 spaces** when nothing in the file is indented. The editor's `options`
  prop carries no `tabSize`/`insertSpaces` (and `detectIndentation: false`) so
  a re-render can never put a fixed value back.
- The cog menu's **Indent** dropdown shows what was detected. Choosing another
  re-indents the open file (`reindentEdits`) as one undoable edit, leaving it
  unsaved. Disabled while running and on a Parsons problem.
- Both read the file as Python, not text: only lines that start a statement
  count, block depth is worked out as the tokenizer does, and lines inside
  brackets, after a backslash or inside a multi-line string are not indents.
  A multi-line string is never re-indented — that would change what the
  program prints — except a docstring, whose indentation follows the code.
  `indentation.test.ts` runs a converted program under native `python` and
  checks it prints the same.

### Display zoom

- The Display header's Zoom dropdown (`displayZoom`, persisted as
  `coder_display_zoom`) is **Fit** or a percentage of actual size. Fit is what
  the surfaces always did — shrink to the pane, never enlarge — except that the
  stdctx canvas now fits too, rather than scrolling at full size.
- A percentage is CSS `zoom` on the surface's content, not a transform. `zoom`
  scales the layout box along with the pixels, so the scroll area grows with it
  and scroll bars appear exactly when it stops fitting. The wrapper switches to
  `w-max min-w-full` so wide content scrolls instead of being squeezed.
- No surface needs to know what a program drew: a canvas zooms from whatever
  size pygame, turtle or `stdctx.resize` gave it, an SVG from its attributes, a
  matplotlib PNG from its natural size (`max-w-none`, beating preflight's
  `img { max-width: 100% }`). A plotly iframe fills any frame it is given, so
  zoomed it starts from plotly's default 700x440.
- Input survives zoom, checked at 200% in Chromium: `getBoundingClientRect`
  reports the zoomed box, which is what SDL maps the mouse through, so a click
  on pixel (50, 40) of a pygame window reaches pygame as (50, 40). An iframe's
  content is scaled with its box (the frame still sees a 700px viewport), so
  plotly's hover labels appear under the pointer.
- The stdctx canvas's container is a block, not a flex row: `max-width` /
  `max-height` preserve a block replaced element's aspect ratio when fitting it,
  and a flex item's are not guaranteed to.

### A run loads only what its imports reach

- A run's source decides what gets installed before it starts: matplotlib's
  Agg bootstrap, seaborn and plotly from PyPI, the stdctx bootstrap. Those
  checks used to scan every `.py` in the filesystem, so a sibling file that
  plots made "Hello, World!" load matplotlib, and one importing seaborn sent it
  to PyPI.
- `programPythonFiles` (`utils/importGraph.ts`) follows imports instead, from
  the file being run through every module they reach, and the detectors
  (`detectSpongeLibs`, `detectPlottingLibs`, `detectMatplotlib`) are handed that
  set. Both runtimes and the tester worker use it.
- It errs towards including a file, because a miss breaks the program while an
  extra only costs load time. Imports are matched by pattern (inside `if`,
  `try`, functions, even docstrings); a module is looked for beside the file
  being run, in the working directory (Pyodide's `sys.path[0]` is `''`), at the
  root and beside its importer; a package pulls in every `__init__.py` on the
  way; a star import takes the whole package. Anything no pattern can follow —
  `importlib`, `__import__`, `exec`, `runpy`, touching `sys.path` or `chdir` —
  falls back to every file.
- `loadPackagesFromImports` installs only what it is shown, and it used to be
  shown only the open file: a helper module's own `import numpy` failed with
  `ModuleNotFoundError` — unless a plotting file anywhere in the filesystem
  happened to drag numpy in behind matplotlib, which hid the bug. Every reached
  module is scanned now too: `moduleSources` in the trace worker's `init`
  message, a loop in the main-thread run, `initPyodide(code, modules)` in the
  tester.

### Data science: matplotlib, seaborn, numpy and plotly

- `numpy`, `pandas`, `scipy` and `matplotlib` ship with Pyodide, so they need no
  installing. **seaborn and plotly do not** — they are pure Python wheels fetched
  from PyPI with micropip (`micropipPackagesFor`), which is why a plotting run
  says "Installing seaborn..." the first time.
- The student cannot install them: their code is compiled without
  `PyCF_ALLOW_TOP_LEVEL_AWAIT`, so `await micropip.install(...)` is a SyntaxError
  in user code. `micropipInstallCode` runs through `runPythonAsync`, which allows
  it, before the program starts.
- `pyodidePackagesFor` loads two more from Pyodide's own repository: **matplotlib**
  for seaborn (a seaborn program need never name it) and **pandas** for plotly
  (`plotly.express` refuses plain lists without it — "Pandas installation is
  required if no dataframe is provided").
- `plotly[express]`, not plain `plotly`: without the extra, `plotly.express`
  raises an ImportError telling the student to run pip, which is advice they
  cannot act on in a browser.
- **seaborn needs no rendering support of its own.** It is a styling and
  statistics layer over pyplot, so `detectPlottingLibs` sets `matplotlib` too and
  everything below applies unchanged.
- The shipped **Data Science** book (`DataScience/`, in the tutorial catalog) is
  forty pages: twenty worked examples, each followed by a small marked task
  (fill in the `____`, or add the few lines that draw). Its data is in
  `DataScience/data/`; `DataScience/README.md` has the progression. Output tasks
  check printed lines; chart tasks use the `chart` requirement (below).

### matplotlib has no screen, so it is given a picture frame

- Pyodide ships matplotlib and `loadPackagesFromImports` installs it as soon as
  a student's `import matplotlib.pyplot` is scanned. What it cannot supply is a
  display: matplotlib's default interactive backend is webagg, whose first act is
  `from js import document`. There is no document in a Web Worker, so `plt.show()`
  died with `ImportError: cannot import name 'document' from 'js'`.
- `utils/matplotlib.ts` fixes the backend to **Agg**, which needs no DOM at all,
  and replaces `plt.show()` with one that renders each open figure to a PNG and
  hands the data URI to `js_matplotlib_figure`. The Display pane's `plot`
  surface shows it.
- **The backend must be chosen before pyplot is imported** — it binds at import
  time — so `MATPLOTLIB_BOOTSTRAP` sets `MPLBACKEND` and imports pyplot itself
  *before* the user's code, ahead of every other bootstrap.
- Plotting therefore stays on **whichever runtime the student is using**, rather
  than forcing the main thread. A chart-drawing program can still be stepped
  through in Debug and recorded in Trace, which moving it to the main thread
  would have cost.
- `MATPLOTLIB_FLUSH_CODE` runs after the program and delivers figures that were
  built but never shown — forgetting `plt.show()` is a beginner's mistake, and an
  empty Display pane teaches nothing. On the main thread it runs in the `finally`,
  so a run that failed halfway still shows what it drew.
- The tester worker installs the same bootstrap, then points `plt.show()` at
  `coder_charts.capture_open_figures()`: each figure is *described* and closed,
  never rendered (see *Marking a chart by what it shows*). It installs seaborn
  and plotly with micropip as a run does — before, a seaborn challenge could not
  even import under test.
- Figures are cleared at the start of each run. Unlike the canvases (latched so a
  drawing outlives its program) they are a list, which would otherwise grow
  without bound across runs.

### plotly is shown, not drawn

- plotly does not render a picture: it describes one, and plotly.js draws it in a
  browser. The static renderer (kaleido) is a native binary with no wasm build, so
  there is nothing to turn a figure into a PNG.
- So a plotly figure reaches the Display pane as what it actually is — a small
  HTML document — in an **iframe sandboxed without `allow-same-origin`**. It runs
  on an opaque origin and can touch nothing of ours. Hovering for values, zooming
  a range and toggling a series off the legend all survive, which is most of why
  anyone reaches for plotly.
- `include_plotlyjs='cdn'` keeps a figure a few KB. Inlining the bundle would add
  ~4MB to every single one. The CDN script loads under both COEP values: plotly
  emits it with `crossorigin="anonymous"` and an SRI hash, a CORS load, which
  `require-corp` (WebKit) accepts as readily as `credentialless`.
- `PLOTLY_BOOTSTRAP` patches `plotly.io.show`, not `Figure.show`: `BaseFigure.show()`
  defers to `pio.show`, so the one patch catches `fig.show()`, `pio.show(fig)` and
  anything built on them.
- `PlotFigure` (`types/index.ts`) is the union the Display pane's Plot surface
  renders: `{kind:'image'}` for an Agg PNG, `{kind:'html'}` for plotly.

### Marking a chart by what it shows

- A test requirement `{"typ": "chart", "filename": "sol.py"}` (optionally
  `"colours": true`) passes when the student's program draws the same chart(s)
  as the solution file. Pixels would fail a student for a different default
  font or a title one letter out with no way to say why, so the tester compares
  **facts** instead (`src/python/coder_charts.py`, installed in the tester as
  `_coder_charts`): per figure, its grid of axes and suptitle; per axes, title,
  axis labels, legend entries, text on it, inverted axes, log scales, and every
  series — lines (data, markers yes/no, solid/dashed), bars (categories or
  positions, values, orientation), scatter points, heatmap squares (masked ones
  as None), shaded areas, other patches counted (boxes). Plotly: title, axis
  titles, each trace's type, name, mode and data.
- Text ignores case and spacing; numbers are `isclose` to ~1e-6, so a mean
  computed by hand passes. Series of a kind are matched **by label** when all
  are labelled and the label sets agree (drawing order does not matter),
  otherwise in order. Colours only with `colours: true`.
- The verdict is a `ChartComparison`: up to four differences **in words**
  ("The line 'Monday' should have markers at its points"), and on failure small
  PNGs of the first matplotlib chart of each side. `TestResultsBar` lists them
  with the two pictures (`PictureDifference`, shared with p5).
- In the tester each run (student, then each solution once per test case) is
  `runAndCaptureCharts`: close figures, `reset()`, run, capture what was never
  shown, `take()`. Results travel as `chartResults` keyed by `chartReqKey`.
- `![preview](chartpreview)` in a guide shows the solution's first chart
  (`preview_chart`): a PNG, or plotly's HTML in a sandboxed iframe (no
  `allow-same-origin`, as in the Display pane).
- Tests: `chartCheck.test.ts` (the comparisons and their wording, under native
  Python), `dataScienceBook.test.ts` (every book page; every task's starter
  fails and solution passes through the real `evaluateAll`), both through
  `chartCheck.harness.ts`, which mimics the tester. They need numpy, pandas,
  matplotlib, seaborn and plotly on `python` and skip themselves, saying why,
  without them; CI installs them. Pyodide 0.29.3 has numpy 2.2.5, pandas 2.3.3
  and matplotlib 3.8.4 — a Python 3.12 venv with those versions is the
  faithful local check.

### Getting console output out of the page

- The console is an xterm terminal: it owns its own selection and scrollback, so
  the browser's own Copy and any page text selection cannot reach it. Without
  help there is **no way at all** to get an error message out — which is what a
  student needs when asking for help.
- `Ctrl+C` is two things in a terminal. With text selected it copies; with
  nothing selected it keeps its terminal meaning and stops the running program.
  Right-click copies a selection too, because xterm draws its selection as an
  overlay the native context menu cannot see.
- The copy icon in the console header copies the selection if there is one
  and the whole buffer otherwise, and works in the non-terminal console mode too.
- `copyTextToClipboard` falls back to `execCommand('copy')` when
  `navigator.clipboard` is refused — a school network is exactly where that
  permission gets denied — and returns false rather than pretending, so the
  button never claims a copy that did not happen.

### tkinter is Coder's own, drawn in the page

- Pyodide has no Tcl/Tk. `src/python/tkinter` is a pure-Python `tkinter`
  (plus `ttk`, `messagebox`, `simpledialog`, `filedialog`, `colorchooser`,
  `font`, `scrolledtext`, and a `PIL.ImageTk` stand-in) that keeps every
  widget's state in Python and has `utils/tkinterRenderer.ts` draw it. They talk
  through `_coder_tk_host`: `flush(ops)` (batched, deduplicated per flush),
  `query` (sizes, carets — things only the page knows), `poll` (queued clicks
  and keys), `dialog`/`dialog_sync`, `sleep`.
- **Fidelity is the point**: option names, defaults, `TclError` messages
  (`unknown option "-bg"`, `cannot use geometry manager pack inside . which
  already has slaves managed by grid`, `bad event type or keysym "enter"`),
  auto-names (`.!frame.!button2`, from the Python class), Text's final newline,
  menu tearoff indices, Treeview's int-looking values, ttk having no `bg`. A
  program that errors in IDLE should error here the same way.
- The package is real `.py` files, `?raw`-imported by `utils/tkinterSources.ts`
  — a lazy chunk, fetched by `loadCoderTkFiles` (`utils/tkinter.ts`) the first
  time a run opens a window — and written to `/lib/coder_tk` at run start.
  `/lib` keeps them out of the post-run filesystem sweep, which also means the
  module eviction in `PYODIDE_RUNTIME_RESET_CODE` skips them — so both the
  bootstrap and the reset code pop `tkinter*` (and `turtle`) from `sys.modules`
  by name. `/lib/coder_tk` goes on `sys.path` *after* the program's own
  directory, as the standard library does, so a student's own `turtle.py`
  shadows ours exactly as it would in IDLE.
- **It runs in the trace worker**, like any program, so Debug and Trace work
  — a breakpoint in a button's callback pauses when the button is pressed,
  with the window on screen. The worker draws through the tkinter host and
  `utils/tkWorkerBridge.ts` (see *The tkinter host in the worker*);
  `startTraceWorker` sends the package whenever `detectTkinter` finds tkinter
  in any module the program can import. `TK_IN_WORKER` (App.tsx) is the
  switch: `?tk=main` keeps tkinter on the main thread (then `isTkinterLocked`
  locks the runtime and the worker reroutes, as it always did), which is how
  the two are compared on a particular browser. A tab with no worker runs it
  on the main thread anyway.
- A Debug or Trace run that opens a window gives the output at least half the
  column in minimal view (`beginTkinterRun(…, stepping)`): the strip the
  output usually gets there shrank a window past use. A Run already gives it
  the whole screen.
- **How Python waits for the page** is `_host_mode()`: `'jspi'` (the page's own
  thread, suspended on a promise), `'sync'` (a host that blocks the thread
  itself — the trace worker's host, below), or `None` (no host, or no JSPI). With
  `None` a delay is **skipped**, not slept: the page cannot paint while Python
  waits, so sleeping only froze the tab for as long as the drawing would have
  taken. `_pause(seconds, interruptible)`: only `mainloop` and the `wait_*`
  calls are interruptible (`renderer.sleep(ms, true)` ends when an event
  arrives); `after(ms)`, `time.sleep` and turtle's animation are fixed-length,
  as in Tk, so pressing keys cannot speed a drawing up — Stop still ends them
  (`renderer.wakeAll()`). In `'jspi'`, `_pause(0)` gives the page its thread
  back at most every 16ms, so a program calling `update()` per frame is not
  capped by setTimeout.
- **mainloop() is a real loop** when JSPI is available: pump events and
  timers, then `run_sync` on a timer promise (`renderer.sleep`, which resolves
  early when an event arrives). `time.sleep` is patched the same way for a
  tkinter run (restored by the reset code via `_coder_real_sleep`), so
  `while True: root.update(); time.sleep()` games keep painting. Without JSPI,
  mainloop() returns at once and `_coder_keepalive` pumps from an async loop
  after the program's last line; message boxes then fall back to the browser's
  `alert`/`confirm`/`prompt` — the same deliberate native-dialog exception as
  `js_input_prompt`.
- In the worker, and on the main thread with JSPI, callbacks run inside a
  Python stack that can wait, so `input()` and `messagebox.askyesno()` work
  *inside* callbacks.
- **Layout is CSS**: grid → CSS grid (weights as `fr`); pack → nested flex boxes
  of "parcels" (so `expand` and `fill` stay separate) and "cavities" (what is
  left after each run of same-side slaves); place → absolute. The look is Tk on
  Windows whatever the app theme (`color-scheme: light`, 3-D reliefs drawn by
  `drawRelief`), because tkinter programs pick colours assuming Tk's.
- The renderer applies Display zoom itself (`setZoom`, including a real Fit that
  shrinks big windows) so event coordinates can be divided back through it.
  `attach()` moves its DOM if React remounts the Display pane.
- **Colours are answered in Python**: `tkinter/_colors.py` is Tk 8.6.15's own
  table (665 names, generated from a real Tk's `winfo_rgb`), so `winfo_rgb`,
  numbered shades (`DarkOliveGreen3`) and Tk's errors (`unknown color name`,
  `invalid color name "#12"`) need no page. Tk 8.6 uses web values for `green`,
  `gray`, `maroon` and `purple`, and `gray50` is `#7f7f7f`.
- **A canvas scrolls as Tk's does**: `xview`/`yview`/`canvasx`, the scroll
  region, `confine` and scroll increments follow tkCanvas.c (`_set_origin`,
  `_confine`, `_snap_origin`). Window pixel (x, y) shows canvas point
  (x + xOrigin, y + yOrigin), with the window's corner under its border; the
  page gets `cvview` and translates the items' layer (`placeCanvasView`).
  Turtle centres (0, 0) this way; without it the drawing sat in a corner.
- Canvas traffic is kept to what changed: `tag_raise` / `tag_lower` send
  `cvraise` / `cvlower` with only the items that moved (never the whole
  order); an `itemconfigure` that changes nothing redraws nothing; the canvas's
  own `config` is resent only when its options changed; coordinates go to the
  page rounded to 0.01px. A turtle animation frame is ~400 bytes.
- `update()` delivers `<Configure>` synchronously when something that can
  change a size has gone to the page (`sync_configure`), as Tk's update() does
  — the page's own reports are asynchronous, and a size heard about twice is
  delivered once.
- Coming back to a window returns the keyboard to whatever in it last had it
  (`lastFocus`), as Tk does, so a canvas that called `focus_set()` keeps its
  keys after the student has clicked elsewhere on the page.
- Stop sets the flag, cancels any open dialog and wakes the loop; the run ends as
  `[MAIN-THREAD RUN STOPPED]`. A finished run's windows stay on screen, inert.
- **Under test** the package runs headless in the tester worker (no host →
  nothing drawn, mainloop() returns at once): the page sends it with any
  challenge whose program imports tkinter or turtle (`tkFilesForTesting`), and
  `utils/tkinterHeadless.ts` installs it. (Tested tkinter challenges used to
  fail to import there.)
- Tests: `tkinterShim.test.ts` runs the package under native Python against a
  fake host (including a faked `pyodide.ffi` so mainloop's JSPI loop runs);
  `tkinterRenderer.test.ts` checks the DOM the ops build; `tkinter.test.ts`
  detection and that the generated bootstrap compiles.
- The **Tkinter** book (`Tkinter/`, in the catalog) is twelve worked examples.

### Turtle is CPython's own (by default)

- The default turtle is CPython 3.13's `Lib/turtle.py`, vendored unmodified
  (`src/python/turtle.py`, line endings aside; licence in its header) and run on
  Coder's tkinter. Pyodide removes `turtle.py` with `tkinter`; with ours in
  place the real module does everything itself — its animation (`nhops` from
  `speed()`, a 10ms `delay` per update), `tracer`/`update`,
  `onkey`/`onclick`/`ontimer`, `textinput` (a Tk dialog), `undo`, stamps,
  shapes, `mode("logo")`, `Terminator` when the window is closed, and every
  error message. No turtle code of our own decides what a program does.
- **It runs in the trace worker**, so Run, Debug and Trace all work and the
  drawing is on screen as the student steps. `startTraceWorker` fetches the
  package (`loadCoderTkFiles({ turtle: true })`, its own lazy chunk) while the
  start may still wait, and sends it in `init` with `TKINTER_WORKER_BOOTSTRAP`
  (see *The tkinter host in the worker* below). A program that also uses
  tkinter goes with it. Only the canvas turtle locks a program to the main
  thread now (`isTurtleLocked`).
- **On the main thread** (no worker on this tab, `?transport=none`) it is a
  tkinter run in all but name: `startMainThreadRun` sets
  `shouldRunTurtlePython`, which takes the tkinter path with `turtle.py` added
  and `__coder_turtle__` set. **Run** animates with JSPI; without JSPI delays
  are skipped, the drawing appears at the end and its event loop runs after
  the program's last line.
- **A finished drawing ends its run.** `__coder_turtle__` sets
  `_app.idle_exit`: `done()` / `mainloop()` / the keepalive return as soon as
  `wants_events()` is false — no timers, no input bindings, no widget
  commands (turtle's own `<Configure>` binding and scroll bars do not count).
  So pages 1-9 of the Turtle book finish and tick, while page 10 (`onkey`) and
  `exitonclick()` stay live until Stop or the window is closed. CPython would
  wait for the window to close either way.
- Its window is turtle's own: "Python Turtle Graphics", 683x576 — turtle's
  default of half the width and three quarters of the height of the 1366x768
  screen the package reports — shrunk by Display zoom's Fit.
- **The older turtles are still choices** (Settings → Turtle graphics,
  `AppSettings.turtleMode`, stored as `turtleEngine`): `'cpython'` (default),
  `'pyo-js-turtle'` (the canvas shim, `TURTLE_CANVAS_BOOTSTRAP`) and
  `'basthon-svg'` (the SVG shim, debuggable, `SVG_TURTLE_WORKER_SETUP` /
  `TURTLE_SVG_BOOTSTRAP`). A program with key handlers under SVG runs with
  the Python turtle (`effectiveTurtleMode`). Settings saved before there were
  three choices held the old default, indistinguishable from a choice, so
  `storedTurtleMode` moves it to `'cpython'`; a saved `'basthon-svg'` stays.
  The canvas shim maps Tk key names (`"Up"`, `"space"`) to the browser's, so
  one program's keys work under all three.
- **The replay slider** (`TurtleScrubber`, the SVG turtle's history bar) works
  for the Python turtle too, in any mode, during and after the run:
  - Python marks the steps. `_coder_watch_turtle` (called by the bootstrap,
    outside turtle.py) wraps every public method of a turtle and of the
    screen, and their constructors; when the outermost one returns, the canvas
    it drew on is marked (`_App.history_mark` → a `mark` op, sent after the
    changes it marks, and only if the canvas changed). So making a turtle is
    one step, each command one more — `circle()` is one, the animation's
    in-between frames none, a getter nothing. Under `tracer(0)` only
    `update()` marks, so the steps are what was actually shown. Methods that
    wait for the student (`done`, `mainloop`, `textinput`…) are left alone, so
    a key handler's moves are steps of their own.
  - The renderer keeps the steps (`recordFrame`): the canvas operations since
    the last mark, and the whole state every 50 steps (`HISTORY_KEY_EVERY`),
    capped at 5000 steps. `frameState` rebuilds a step with `applyFrameOp`;
    `showCanvasFrame` swaps it in for the live drawing inside the same window
    and drops the canvas's events while it is there; `null` puts the live
    drawing back. A full copy per step would have grown with the square of
    the drawing.
  - App: `onHistoryFrame` → `notePythonTurtleFrame`, batched to one update per
    animation frame (a fast program finishes hundreds of commands a second).
    `scrubCount` is the Python turtle's steps if it has any, else the SVG
    frames; the slider shows on the `tkinter` surface for the former. Closing
    it stops the run keeping steps (`stopHistory`).
  - Canvas `coords()` with the same coordinates changes nothing, so a command
    that leaves the drawing as it was is not a step.
- **Marking and previews use the same turtle.** The tester worker runs the
  student's program and each solution file with turtle.py on the headless
  package (`TKINTER_TEST_SETUP`, utils/tkinterHeadless.ts): a fresh import for
  every test case and every solution run (`_coder_tk_fresh`), turtle's delays
  skipped, and textinput()/numinput() answered from the test's inputs in
  order, as input() is (`_next_test_input`). The drawing is then written as a
  canonical SVG (`tkinter/_coder_svg.py`, `turtle_svg`):
  - lines become segments, and segments that carry straight on in the same
    style are joined, so `forward(100)` and two `forward(50)`s — or turtle
    starting a new line item every 42 points — are the same lines;
  - a zero-length round-capped segment (what `dot()` draws) is a circle;
  - filled shapes lose repeated and mid-side points; numbers are to 0.1px and
    colours `#rrggbb`; invisible items and turtle's empty bgpic image are left
    out;
  - the turtles themselves are left out for marking and kept for previews.
  `svgEquivalent` (utils/testMatcher.ts) then compares student and solution
  as text with each number allowed a rounding step (0.15), so `left(270)` and
  `right(90)` mark the same. A teacher's `pattern` written against the old SVG
  turtle's markup would no longer match. Without the package (a page that sent
  none) the tester falls back to the SVG shim. Previews (`BookPanel.tsx`,
  `preview_turtle`) show the same canonical SVG, turtles included.

### The tkinter host in the worker

- In the trace worker Python can simply block, so its `_coder_tk_host` is
  `mode = 'sync'` (`TKINTER_WORKER_BOOTSTRAP`, `utils/tkinter.ts`; the shared
  part, `tkSetup`, is what the main-thread bootstrap uses too):
  - `flush(ops)` posts a `tk_ops` message (numbered) and goes on —
    `sync.tkThrottle` holds the worker only while the page is more than
    `TK_MAX_BEHIND` (4) batches behind, so `speed(0)` cannot flood it;
  - `query`, `poll` and `dialog_sync` are `tk_request`s: `sync.request()`
    blocks until the page answers through the run's TraceChannel (a stop
    answers with nothing);
  - `poll()` costs nothing unless the page has queued events
    (`sync.tkEventsPending`) — turtle polls once per animation step;
  - `sleep_sync(ms, interruptible)` is `sync.tkSleep`: an interruptible wait
    (mainloop with nothing to do) ends as soon as an event is queued, any wait
    when a stop is asked for; `_pause(0)` does not call it at all;
  - `should_stop` is the trace's own cooperative stop in Trace mode
    (`trace_table_check_stop`), so a Trace waiting in `done()` stops cleanly.
- The worker runs the program under its debugger as usual, then
  `_coder_keepalive_sync()` — still traced, so a key handler after the
  program's last line can be stepped — then `_coder_shutdown()`, however the
  program ended.
- The page side is `utils/tkWorkerBridge.ts`: it applies `tk_ops` to the same
  `TkRenderer` a main-thread run draws with (holding them until the renderer,
  made asynchronously, exists), reports each batch applied
  (`channel.tkApplied`), answers requests from the renderer, tells the worker
  of every queued event (`TkRendererOptions.onEvent` → `tkEventsQueued`) and,
  through shared memory, hands a long event queue over in parts (`more`).
  `endWorkerTkinter` (App.tsx) ends it on every way a run ends.
- **Transport**, both rungs (`traceSyncProtocol.ts`, `workerSync.ts`,
  `traceChannel.ts`):
  - shared memory grew to 8 KB, the first 4 KB unchanged: int32[1024] the
    page's tally of queued events (Atomics-notified, so an interruptible wait
    can sleep on it), int32[1025] the last batch applied, int32[1026] a reply's
    length and bytes 4112–8191 the reply (`SAB_STATE_REPLY`). A reply written
    as -1 (never) on waking means a stop woke it. `requestStop` also bumps the
    event tally, waking a mainloop;
  - held requests carry the same in the polled state (`tk`, `applied`, pushed
    once per turn of the page's event loop) and replies as `{ reply, stop }`.
    A fixed delay of 30ms or less is spun out in the worker rather than held
    (turtle waits 10ms per step; a held request costs far more in WebKit), and
    an interruptible sleep asks the service worker to let it go early
    (`sleep?wake=1&tk=N`, released when the page's tally moves or a stop
    arrives). An older service worker ignores `wake` and holds it for the
    short time asked.
- **Tracing**: `trace_calls` returns `None` for frames outside
  `simulation.py` (they used to return the trace function and be handed every
  line event for nothing), so turtle.py's animation costs no Python call per
  line; a student's function called back from library code is still traced.
  Before every pause `flush_drawing_before_pause` sends what tkinter has
  batched, so the window shows exactly what the paused line has drawn. The
  inspector shows plain tuple subclasses — turtle's `Vec2D` positions, named
  tuples — as sequences, decided from the type alone so no student hook runs.
- Tests: `workerSync.test.ts` (both rungs: requests, stop instead of a reply,
  events pending, interruptible vs fixed sleeps, throttling),
  `tkWorkerBridge.test.ts`, `turtleShim.test.ts` (`sync` host mode),
  `tracer.worker.integration.test.ts` (tuple subclasses, callbacks traced),
  and `e2e/turtle.spec.ts`, which runs in WebKit too.
- Tests: `turtleShim.test.ts` (the vendored module on the shim under native
  Python: centring, op traffic, pauses, errors, dialogs, the idle rule, replay
  marks, every Turtle book page); `tkinterRenderer.test.ts` (rebuilding steps
  across whole-state blocks); `e2e/turtle.spec.ts`.

### p5 is drawn on Coder's tkinter

- `src/python/p5` is Coder's own p5, pure Python. A sketch defines `setup()`
  and `draw()` and calls `run()` — or does not, and is started after the
  program's last line (`_coder_autorun`, called by the tkinter bootstraps and
  the tester), as pyp5js does. Both spellings work: the Raspberry Pi / p5py
  snake_case (`no_stroke`, `mouse_x`) that the book uses, and p5.js camelCase
  (`noStroke`, `mouseX`). `pyp5js.py` re-exports it.
- **It is a tkinter program to every runtime decision.** The sketch's window
  is a `Tk()` holding one private widget, kind `canvas2d` (`_SketchCanvas`),
  which `tkinterRenderer.ts` makes as a real `<canvas>` painted by
  `utils/p5Draw.ts`. So `codeUsesTkinter` says yes to `from p5 import *`
  (`P5_IMPORT_REGEX`), and a sketch gets everything a tkinter program has: the
  trace worker by default (Run, Debug with breakpoints inside `draw()`, Trace),
  the main thread with or without JSPI, both transports, Stop, the window's ✕
  (which ends `run()`, so a book example ticks), Display zoom. The package is
  small, so it rides in `TKINTER_SHIM_FILES` rather than a chunk of its own;
  it is evicted by name between runs (`p5`, `pyp5js`) with tkinter.
- **The frame loop is tkinter's timers.** `run()` calls `setup()`, books
  `_tick` with `root.after()` and calls `mainloop()`; each tick draws a frame
  and books the next for `1/frame_rate` after the last one started. Without
  JSPI on the main thread mainloop() returns at once and Coder's keepalive
  runs the same timers. `tkinter._app.idle_exit` is set, and the sketch binds
  the mouse and keys only while it loops or defines an event function
  (`_sync_bindings`), so a sketch that calls `no_loop()` and listens for
  nothing ends its run by itself.
- **Everything is worked out in Python.** Colour modes and names (Tk's own
  table, `tkinter/_colors.py`), `rect_mode`, `push`/`pop`, the matrix, arc
  angles measured as p5 does on a squashed ellipse, curve vertices (as
  Béziers), text lines and alignment. What goes to the page is a list of
  final-form operations per frame (documented at the top of `p5Draw.ts`):
  state ops (`tf` matrix, `fs`/`ss` colours…) only when they change since last
  sent, then shapes. The frame goes as one `ctx2d` tkinter op when `draw()`
  returns; the page applies it on top of the last, as a canvas keeps what was
  drawn. Before every debugger pause `flush_drawing_before_pause` sends the
  frame so far (`_coder_flush_partial`), so stepping through `draw()` shows
  each line's shape appear.
- **p5's variables are variables**, so `from p5 import *` gave the program
  copies. `_publish` writes `mouse_x`, `frame_count`, `width`… into the
  module and into the sketch's namespace before `setup()`, every `draw()` and
  every event — but only names whose value is still the one p5 last put there,
  so a program's own `key = ...` is left alone.
- **Names that would hide Python's own**: `map()` is p5's with numbers and
  Python's with a function; `random` is p5's `random()` *and* forwards
  attributes to the random module, so `import random` before the star import
  keeps `random.randint`. `min`, `max`, `abs`, `round`, `pow`, `set`,
  `filter` are not defined at all.
- Errors: an exception in `draw()` or an event function stops the sketch and
  is re-raised from `run()` with p5's own frames taken off the traceback;
  where there is no loop to return through (no JSPI) it is printed instead.
- Images: `load_image()` reads the file in Python (its size from its header)
  and the first `image()` sends it as `imgdef`; the page decodes it once
  (`P5ImageStore`) and holds every later operation of that canvas until it is
  decoded, so a `no_loop()` sketch is never painted with a hole in it.
- Tests: `p5Shim.test.ts` (the package under native Python, headless and with
  a fake 'sync' host: frames, events, errors), `p5Draw.test.ts` (operations to
  canvas calls), `p5Compare.test.ts`, `e2e/p5.spec.ts`.

### Marking a p5 sketch by its picture

- A test requirement `{"typ": "p5", "filename": "sol.py", "frames": 30,
  "mouse": [x, y], "pressed": true}` (all but `filename` optional) passes when
  the student's sketch draws the same picture as the solution file. The Test
  editor offers it; `![preview](p5preview)` in a guide shows the solution's
  picture from the first `p5` test (`preview_p5` in the tester).
- The tester (`runP5AndCapture`) runs each sketch headless, fresh
  (`_coder_p5_prepare`): `setup()`, then `draw()` `frames` times, with the mouse
  where the test says and `random()`, `noise()` and Python's `random` seeded
  alike. p5 keeps the operations instead of sending them, dropping whatever an
  opaque `background()`, `clear()` or `size()` painted over
  (`_cut_capture`), and `_coder_capture()` returns them. A requirement is run
  once per distinct `p5ReqKey` (file + settings), the student's code again too.
- Both captures are painted onto OffscreenCanvases by the same `P5Painter` the
  page uses, over white, and compared (`comparePixels`): a pixel differs only if
  its colour (within 24 per channel) is not found within a pixel of it in the
  other picture, which forgives anti-aliasing and equivalent strokes meeting
  differently. `p5PicturesMatch` then allows slivers — up to
  max(50, 1/2000 of the canvas) — but not a solid patch (more than 8 pixels
  whose eight neighbours all differ). A missing 6×6 shape, a shape moved 2px or
  a wrong colour fails; `rect` for `square`, shapes reordered where they do not
  overlap, a loop for separate calls pass.
- A failed comparison carries PNGs of the expected picture, the student's and
  the differences in red; `TestResultsBar` shows them under the test.
  Comparisons travel as `p5Results` (keyed by `p5ReqKey`) and `evalRequirement`
  only reads the verdict. Without OffscreenCanvas the fallback compares the
  operations themselves, numbers within 0.5 (`sameOperations`).
- The shipped **Python p5** book (`P5/`, in the catalog) alternates example and
  marked task up to page 16 (eight tasks), then four examples whose subject —
  randomness, the keyboard, objects, a game — has no single picture to mark.

### stdctx canvas and stdaud audio

- `sys.stdctx` (canvas) and `sys.stdaud` (audio) are carried over from Python
  Sponge, so older funchallenge books that do `from sys import stdctx` keep
  working. stdctx mirrors the HTML5 Canvas 2D API; every call becomes a JSON
  command replayed against a `<canvas>` in the **Display pane** (see *The Display
  pane* below).
- The Python source and the JS renderers all live in `utils/stdctx.ts`;
  `CanvasPane.tsx` hosts the canvas. One bootstrap installs both objects.
- Detection is `detectSpongeLibs(editorSource, files)` over **every module the
  program can import** (see *A run loads only what its imports reach*), not
  just the open file. Book challenges routinely keep their
  drawing in an imported module (`import UI`), so the file on screen never
  mentions stdctx even though the run needs it — checking only the editor left
  those programs with `ImportError: cannot import name 'stdctx' from 'sys'`.
  The stdctx surface needs stdctx specifically, so an audio-only program does not
  grow one.
- Because that detection happens at run start, the stdctx surface can appear only
  once a run begins. `CanvasPane` therefore sizes its canvas on attach rather
  than relying on `clear()`: a bare `<canvas>` already reports the HTML default
  of 300x150, so a "size it if unset" guard silently never fires.
- The canvas starts at Sponge's fixed 500x400. `stdctx.resize(w, h)` — or
  assigning `stdctx.width` / `stdctx.height` — sends a `resize` command, which
  (like the HTML canvas) clears the bitmap. Every run restarts at the default.
  `CanvasPane` deliberately keeps the canvas dimensions out of React props so a
  later render cannot undo a resize.
- Draw calls are sent one per command until the program calls `present()`, which
  switches it to double buffering (batch until the next `present()`).
- `sys.stdaud.load(source)` then `.play()` drives a hidden `<audio>` element, and
  `stdctx.drawImage(uri, ...)` accepts the same kind of source. Both resolve
  through `utils/vfsMediaUrl.ts`: a real URL passes through untouched, and a
  virtual-filesystem path becomes a blob URL **cached per (filesystem, path)**.
  The cache is the point — without it a `load()` in a loop mints a fresh URL,
  and a copy of the clip, on every iteration. `resetStdaud()` releases the whole
  cache at the start of each run. Autoplay rejections are swallowed.
- A blob URL is a short opaque handle, not an encoded copy — that is `data:`,
  which inflates ~33%. Serving VFS media from `vfs-preview-sw.js` instead would
  not work here anyway: that worker is scoped to `/__vfs_preview__/`, so it only
  sees iframe *navigations* into its scope, never subresources of the app page.
- `drawImage` keys its image cache on the URI the program passed, never the
  resolved URL, and holds in-flight and failed URIs so an animation loop starts
  one load rather than one per frame, and a typo fails once. `CanvasPane.clear()`
  calls `clearStdctxImageCache()` so each run re-reads its images.
- Four JS bridges back the Python side: `js_stdctx_send`, `js_stdctx_check_key`,
  `js_stdctx_sleep` and `js_stdaud_send`, supplied differently per runtime:
  - **trace worker** — draws go over `postMessage`; `check_key` reads a separate
    256-byte `SharedArrayBuffer` written by the canvas' key handlers; and
    `time.sleep` is replaced by an `Atomics.wait` so the worker parks (letting
    the already-queued draws paint) instead of spinning.
  - **main thread** — draws call straight into the canvas. Blocking would freeze
    the tab, so `STDCTX_MAIN_THREAD_BOOTSTRAP` rewrites module-level
    `time.sleep(x)` into `await asyncio.sleep(x)` and appends a yield to every
    module-level loop. A `time.sleep` inside a `def` still blocks.
  - **tester worker** — draws and audio are discarded and sleeps skipped, so a
    canvas challenge's output assertions still run, and run fast.

### File sync boundaries

- After a run, both runtimes walk the working directory to pick up files the
  program created or changed. The working directory is usually `/` — and so is
  the root of Pyodide's own Emscripten filesystem, which holds `/lib`, `/dev`,
  `/home`, `/proc` and `/tmp`. An unguarded walk therefore swept Pyodide's whole
  standard library (a ~2 MB `/lib/python313.zip`) into the user's filesystem on
  every run, where it showed up in the file browser and in every "download as
  zip".
- `utils/pyodideFs.ts` holds the guard. `pyodideSkipDirs(mountedPaths)` returns
  the system directories to skip, minus any the app actually mounted files into
  — a learning book is allowed to contain a folder called `lib`. Both
  `collectUpdatedFiles` (`workers/tracer.worker.ts`) and `readFilesFromPyodide`
  (`utils/virtualFS.ts`) consult it. Programs can still *read* the stdlib; it
  just never syncs back.

### File sync must not retype files

- `syncFilesFromPyodide` writes back everything a run touched. The runtimes have
  no MIME opinion, so they send an empty `mimeType` and the stored type survives;
  only a specific type (not blank, not `application/octet-stream`) overwrites it.
  Before this, every run retyped every file to `text/plain`, which silently broke
  audio playback and image decoding for anything a program merely read.

### stderr is not a failed run

- Pyodide writes warnings to stderr. The trace worker posts those as a
  non-fatal `stderr` message that the console shows as `[stderr] …`; only the
  explicit `error` messages posted from the worker's catch blocks end a run.
  (Treating any stderr byte as fatal used to kill book challenges over a
  harmless `SyntaxWarning`.)
- The user's source is parsed three times per run — Pyodide's import scan, our
  `ast.parse`, and `compile` — so both runtimes silence `SyntaxWarning` during
  the import scan (it reports against an anonymous `<unknown>` file) and then
  set it to `once`, leaving a single warning naming `simulation.py`.

### quit() is not a failed run

- `quit()`, `exit()` and `sys.exit()` end a program by raising `SystemExit`.
  CPython treats that as a normal ending; Pyodide does not, so a menu-driven
  program that finished with `quit()` ended on a red traceback.
- `runProgramPython` (`utils/programExit.ts`) wraps the statement that executes
  the student's code in the trace worker and the plain main-thread run: an
  integer or empty exit ends quietly, `sys.exit("message")` prints the message
  to stderr as CPython does, and every other exception still propagates. The
  pygame, turtle and stdctx main-thread paths and the tester worker already
  caught `SystemExit` themselves.
- It catches `SystemExit` only. The trace worker's own stop signals subclass
  `BaseException` directly, so a Stop or a trace-limit halt is never mistaken
  for the program choosing to end. `programExit.test.ts` runs the generated
  Python under native `python` to pin all of this down.

### Fixed inputs

- When "Use Fixed Inputs" is on, the Console panel becomes a two-tab panel
  (Console / Inputs); the Inputs tab hosts the fixed-input textarea. Every run
  rebuilds the input queue from the top of the textarea (`fixedInputsQueueRef` in
  `startTraceWorker` and `startMainThreadRun`), so runs always re-consume inputs
  from the start. Both runtimes echo a fixed input into the console as if typed.

### input() on the main thread

- pygame and the canvas turtle always run on the main thread, and any program
  does when the trace worker is unavailable. `input()` there used to be a
  blocking `window.prompt`: the page could not paint while Python waited, so the
  student answered a pop-up without seeing anything the program had printed, and
  the whole transcript arrived at the end.
- **JSPI** (WebAssembly JavaScript Promise Integration — Chrome 137+, Firefox,
  Safari 27+) lets Pyodide suspend the whole interpreter on a promise:
  `pyodide.ffi.run_sync`. `MAIN_THREAD_INPUT_BOOTSTRAP`
  (`utils/mainThreadInput.ts`) runs before every main-thread mode and defines
  `__coder_read_line`, which every mode's `input()`/`textinput`/`numinput` calls:
  if `can_run_sync()` it awaits `js_input_async`, which raises the same
  `inputRequest` the worker uses, so every input mode (terminal, inline field,
  pop-up dialog) and fixed inputs work unchanged; `handleInputSubmit` resolves it
  through `mainThreadInputResolveRef`. The console paints and Stop works while
  Python waits.
- `can_run_sync()` needs every frame since the run began to be Python. The runs
  start through `runPythonAsync`, so plain code, the pygame/stdctx/turtle async
  rewrites and turtle key callbacks polled from Python all qualify. Python called
  synchronously back from a JS event handler would not, and falls back.
- **Stop while waiting** resolves the promise with the stop flag up;
  `__coder_read_line` raises `SystemExit`, which every main-thread path already
  treats as a normal ending, so the run finishes as `[MAIN-THREAD RUN STOPPED]`.
  Reset Pyodide drops a suspended program with its runtime and never resumes it.
- **Without JSPI** it falls back to `js_input_prompt` → `window.prompt`, which now
  shows the last lines the program printed above the question
  (`promptWithRecentOutput`, fed by `mainThreadRecentOutputRef`), and echoes
  `prompt + answer` into the console so the transcript reads as typed.
- JSPI does not un-freeze a tight loop that never calls `input()` or `sleep` —
  nothing yields — which is why the worker stays the default.

### Diagram panels

- **UML diagram** (`UmlDiagram.tsx`): Parses class definitions from the editor source using `analyzePythonClasses` and renders a live SVG UML class + composition diagram.
- **Hierarchy chart** (`HierarchyChart.tsx`): Parses `def` statements via `analyzePythonFunctions` and renders a live SVG function call hierarchy chart.
- **Outline panel** (`OutlinePanel.tsx`): Renders an expandable symbol tree from `analyzePythonOutline`.
