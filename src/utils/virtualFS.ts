import type { VFSEntry, VFSFile, VFSFilesystem } from '../types'
import { fetchResourceBuffer, MIN_PLAUSIBLE_ZIP_BYTES } from './bookSource'
import { PYODIDE_SYSTEM_DIRS, pyodideSkipDirs } from './pyodideFs'
import { clearDraft } from './editorDraft'

const DB_NAME = 'pythoncoder-vfs'

const DEFAULT_MAIN_PY_CONTENT = `# main.py\n# Write your Python code here, then click Debug or Run.\n\nprint("Hello, World!")\n`
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null

function openVFSDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains('filesystems')) {
        db.createObjectStore('filesystems', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('entries')) {
        const store = db.createObjectStore('entries', { keyPath: 'id' })
        store.createIndex('byFsAndParent', ['fsId', 'parentPath'], { unique: false })
        store.createIndex('byFsAndPath', ['fsId', 'path'], { unique: true })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

export function getParentPath(path: string): string {
  const idx = path.lastIndexOf('/')
  if (idx <= 0) return '/'
  return path.substring(0, idx)
}

function idbGet<T>(store: IDBObjectStore | IDBIndex, key: IDBValidKey | IDBKeyRange): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const req = store.get(key)
    req.onsuccess = () => resolve((req.result as T) ?? null)
    req.onerror = () => reject(req.error)
  })
}

function idbGetAll<T>(store: IDBObjectStore | IDBIndex, query?: IDBValidKey | IDBKeyRange): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const req = query !== undefined ? store.getAll(query) : store.getAll()
    req.onsuccess = () => resolve(req.result as T[])
    req.onerror = () => reject(req.error)
  })
}

function idbPut(store: IDBObjectStore, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = store.put(value)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

function idbAdd(store: IDBObjectStore, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = store.add(value)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

function idbDelete(store: IDBObjectStore, key: IDBValidKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = store.delete(key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function ensureDefaultFilesystem(): Promise<void> {
  const db = await openVFSDb()
  const t = db.transaction('filesystems', 'readwrite')
  const store = t.objectStore('filesystems')
  const existing = await idbGet<VFSFilesystem>(store, 'default')
  if (!existing) {
    await idbAdd(store, { id: 'default', name: 'Default', createdAt: Date.now() })
  }
  // Ensure main.py always exists in the default filesystem
  const existingMain = await getEntryByPath('default', '/main.py')
  if (!existingMain) {
    const content = new TextEncoder().encode(DEFAULT_MAIN_PY_CONTENT).buffer as ArrayBuffer
    await createEntry('default', '/', 'main.py', 'file', content, 'text/x-python')
  }
}

export async function listFilesystems(): Promise<VFSFilesystem[]> {
  const db = await openVFSDb()
  const store = db.transaction('filesystems', 'readonly').objectStore('filesystems')
  return idbGetAll<VFSFilesystem>(store)
}

export async function createFilesystem(name: string, opts?: { seedMainPy?: boolean }): Promise<VFSFilesystem> {
  const db = await openVFSDb()
  const fs: VFSFilesystem = { id: crypto.randomUUID(), name, createdAt: Date.now() }
  const store = db.transaction('filesystems', 'readwrite').objectStore('filesystems')
  await idbAdd(store, fs)
  if (opts?.seedMainPy) {
    const content = new TextEncoder().encode(DEFAULT_MAIN_PY_CONTENT).buffer as ArrayBuffer
    await createEntry(fs.id, '/', 'main.py', 'file', content, 'text/x-python')
  }
  return fs
}

export function renameFilesystem(id: string, newName: string): Promise<void> {
  if (id === 'default') return Promise.reject(new Error('Cannot rename the default filesystem.'))
  return updateFilesystemMeta(id, { name: newName })
}

/**
 * Change a filesystem's record: its name, its online source, whether it is
 * temporary. A field given as `undefined` is removed.
 */
export function updateFilesystemMeta(
  id: string, patch: Partial<Pick<VFSFilesystem, 'name' | 'source' | 'temporary' | 'authoredBook'>>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    openVFSDb().then(db => {
      const store = db.transaction('filesystems', 'readwrite').objectStore('filesystems')
      const getReq = store.get(id)
      getReq.onsuccess = () => {
        if (!getReq.result) { reject(new Error('Filesystem not found.')); return }
        const next: Record<string, unknown> = { ...(getReq.result as VFSFilesystem), ...patch }
        for (const key of Object.keys(patch)) if (next[key] === undefined) delete next[key]
        const putReq = store.put(next)
        putReq.onsuccess = () => resolve()
        putReq.onerror = () => reject(putReq.error)
      }
      getReq.onerror = () => reject(getReq.error)
    }).catch(reject)
  })
}

export async function getFilesystem(id: string): Promise<VFSFilesystem | null> {
  const db = await openVFSDb()
  return idbGet<VFSFilesystem>(db.transaction('filesystems', 'readonly').objectStore('filesystems'), id)
}

export async function deleteFilesystem(id: string): Promise<void> {
  if (id === 'default') throw new Error('Cannot delete the default filesystem.')
  const db = await openVFSDb()
  const allEntries = await _getAllEntriesForFs(db, id)
  const t = db.transaction(['filesystems', 'entries'], 'readwrite')
  const fsStore = t.objectStore('filesystems')
  const entryStore = t.objectStore('entries')
  await Promise.all([
    idbDelete(fsStore, id),
    ...allEntries.map(e => idbDelete(entryStore, e.id)),
  ])
  // Reset challenge / Reset book / reopening a book delete filesystems: an
  // unsaved-changes backup must not outlive the files it was a change to.
  clearDraft(id)
}

export async function listChildren(fsId: string, parentPath: string): Promise<VFSEntry[]> {
  const db = await openVFSDb()
  const index = db.transaction('entries', 'readonly').objectStore('entries').index('byFsAndParent')
  return idbGetAll<VFSEntry>(index, [fsId, parentPath])
}

export async function getEntryByPath(fsId: string, path: string): Promise<VFSEntry | null> {
  const db = await openVFSDb()
  const index = db.transaction('entries', 'readonly').objectStore('entries').index('byFsAndPath')
  return idbGet<VFSEntry>(index, [fsId, path])
}

export async function createEntry(
  fsId: string,
  parentPath: string,
  name: string,
  type: 'file' | 'folder',
  content?: ArrayBuffer,
  mimeType?: string
): Promise<VFSEntry> {
  const path = parentPath === '/' ? `/${name}` : `${parentPath}/${name}`
  const entry: VFSEntry = {
    id: crypto.randomUUID(), fsId, parentPath, path, name, type,
    content, mimeType, size: content?.byteLength, modifiedAt: Date.now(),
  }
  const db = await openVFSDb()
  await idbAdd(db.transaction('entries', 'readwrite').objectStore('entries'), entry)
  return entry
}

/**
 * Every folder above `path`, outermost first: `/a/b/c.txt` → `['/a', '/a/b']`.
 * A file at the root has none.
 */
export function ancestorFolderPaths(path: string): string[] {
  const parts = path.split('/').filter(Boolean).slice(0, -1)
  return parts.map((_, i) => '/' + parts.slice(0, i + 1).join('/'))
}

/**
 * Make sure every folder above `path` exists as a folder entry.
 *
 * The file browser lists a folder's children by `parentPath`, starting from
 * `/`, so a file whose parent folder has no entry of its own is unreachable:
 * it is stored, mounted and readable by the program, but never shown. A book's
 * `additionalFiles` (`data/stations.csv`) and a program that writes into a
 * subfolder both arrive here with nothing but a path.
 */
async function ensureAncestorFolders(fsId: string, path: string): Promise<void> {
  for (const folder of ancestorFolderPaths(path)) {
    if (await getEntryByPath(fsId, folder)) continue
    const name = folder.substring(folder.lastIndexOf('/') + 1)
    try {
      await createEntry(fsId, getParentPath(folder), name, 'folder')
    } catch (error) {
      // Another write for a sibling file created it first: `byFsAndPath` is a
      // unique index, so the loser of that race is refused, which is fine.
      if ((error as DOMException | null)?.name !== 'ConstraintError') throw error
    }
  }
}

export async function writeFile(fsId: string, path: string, content: ArrayBuffer, mimeType?: string): Promise<void> {
  await ensureAncestorFolders(fsId, path)
  const parentPath = getParentPath(path)
  const name = path.substring(path.lastIndexOf('/') + 1)
  const db = await openVFSDb()
  return new Promise((resolve, reject) => {
    const store = db.transaction('entries', 'readwrite').objectStore('entries')
    const getReq = store.index('byFsAndPath').get([fsId, path])
    getReq.onsuccess = () => {
      const existing = getReq.result as VFSEntry | undefined
      let req: IDBRequest
      if (existing) {
        req = store.put({ ...existing, content, mimeType: mimeType ?? existing.mimeType, size: content.byteLength, modifiedAt: Date.now() })
      } else {
        req = store.add({ id: crypto.randomUUID(), fsId, parentPath, path, name, type: 'file', content, mimeType: mimeType ?? guessMimeType(name), size: content.byteLength, modifiedAt: Date.now() })
      }
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    }
    getReq.onerror = () => reject(getReq.error)
  })
}

async function _getAllEntriesForFs(db: IDBDatabase, fsId: string): Promise<VFSEntry[]> {
  return new Promise((resolve, reject) => {
    const store = db.transaction('entries', 'readonly').objectStore('entries')
    const cursor = store.openCursor()
    const results: VFSEntry[] = []
    cursor.onsuccess = () => {
      const c = cursor.result
      if (c) {
        if ((c.value as VFSEntry).fsId === fsId) results.push(c.value as VFSEntry)
        c.continue()
      } else {
        resolve(results)
      }
    }
    cursor.onerror = () => reject(cursor.error)
  })
}

export async function renameEntry(fsId: string, path: string, newName: string): Promise<void> {
  const db = await openVFSDb()
  const allEntries = await _getAllEntriesForFs(db, fsId)
  const entry = allEntries.find(e => e.path === path)
  if (!entry) throw new Error('Entry not found')
  const parentPath = getParentPath(path)
  const newPath = parentPath === '/' ? `/${newName}` : `${parentPath}/${newName}`
  const t = db.transaction('entries', 'readwrite')
  const store = t.objectStore('entries')
  const updates: VFSEntry[] = [{ ...entry, path: newPath, name: newName, modifiedAt: Date.now() }]
  if (entry.type === 'folder') {
    for (const desc of allEntries.filter(e => e.path.startsWith(path + '/'))) {
      const newDescPath = newPath + desc.path.substring(path.length)
      const newDescParent = desc.parentPath === path ? newPath : desc.parentPath.startsWith(path + '/') ? newPath + desc.parentPath.substring(path.length) : desc.parentPath
      updates.push({ ...desc, path: newDescPath, parentPath: newDescParent, modifiedAt: Date.now() })
    }
  }
  await Promise.all(updates.map(u => idbPut(store, u)))
}

/** `/` + `a.py` → `/a.py`; `/data` + `a.py` → `/data/a.py`. */
export function joinVfsPath(parentPath: string, name: string): string {
  return parentPath === '/' ? `/${name}` : `${parentPath}/${name}`
}

/** One entry of a copy, already at the path it is copied to. */
export interface PlannedCopy {
  path: string
  type: 'file' | 'folder'
  content?: ArrayBuffer
  mimeType?: string
}

/**
 * What copying `srcPath` (a file, or a folder and everything in it) to
 * `dstPath` writes, outermost first so every folder exists before its files.
 * `entries` is the source filesystem; anything outside `srcPath` is ignored.
 */
export function planEntryCopy(entries: VFSEntry[], srcPath: string, dstPath: string): PlannedCopy[] {
  return entries
    .filter(e => e.path === srcPath || e.path.startsWith(srcPath + '/'))
    .map(e => ({
      path: dstPath + e.path.substring(srcPath.length),
      type: e.type,
      content: e.type === 'file' ? (e.content ?? new ArrayBuffer(0)) : undefined,
      mimeType: e.type === 'file' ? e.mimeType : undefined,
    }))
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length || a.path.localeCompare(b.path))
}

/** Would copying `srcPath` to `dstPath` within one filesystem put a folder inside itself? */
export function copiesIntoItself(srcPath: string, dstPath: string): boolean {
  return dstPath.startsWith(srcPath + '/')
}

/**
 * Copy a file, or a folder and everything in it, to `dstPath` in `dstFsId`
 * (which may be the same filesystem). The caller has already checked that
 * nothing is at `dstPath`. Returns what was written, for mirroring to a
 * connected local folder.
 */
export async function copyEntry(srcFsId: string, srcPath: string, dstFsId: string, dstPath: string): Promise<PlannedCopy[]> {
  if (srcFsId === dstFsId && copiesIntoItself(srcPath, dstPath)) throw new Error('A folder cannot be copied into itself.')
  const db = await openVFSDb()
  const plan = planEntryCopy(await _getAllEntriesForFs(db, srcFsId), srcPath, dstPath)
  if (plan.length === 0) throw new Error('Nothing to copy: the source no longer exists.')
  for (const item of plan) {
    if (item.type === 'file') {
      // A copy of an untyped file stays untyped, as the original was.
      await writeFile(dstFsId, item.path, item.content ?? new ArrayBuffer(0), item.mimeType)
    } else if (!(await getEntryByPath(dstFsId, item.path))) {
      await ensureAncestorFolders(dstFsId, item.path)
      await createEntry(dstFsId, getParentPath(item.path), item.path.substring(item.path.lastIndexOf('/') + 1), 'folder')
    }
  }
  return plan
}

export async function deleteEntry(fsId: string, path: string): Promise<void> {
  const db = await openVFSDb()
  const allEntries = await _getAllEntriesForFs(db, fsId)
  const toDelete = allEntries.filter(e => e.path === path || e.path.startsWith(path + '/'))
  const store = db.transaction('entries', 'readwrite').objectStore('entries')
  await Promise.all(toDelete.map(e => idbDelete(store, e.id)))
}

/**
 * What to do about files the file browser cannot reach.
 *
 * The browser lists a folder's children by `parentPath`, so a file whose
 * folder has no entry is invisible — but it is still mounted into every run,
 * zipped, shared and counted. Two kinds exist:
 *   * Pyodide's own files, under its system directories, swept in by the old
 *     post-run walk (a 2 MB `/lib/python313.zip` in the Default filesystem).
 *     They are nobody's work, and while one sits under `/lib` that directory
 *     counts as the user's and is swept again after every run. Deleted.
 *   * Anything else was the user's, written before folders were created for
 *     every write. Given its folders, so it shows up.
 */
export function planOrphanRepair(entries: VFSEntry[]): { remove: VFSEntry[]; reveal: VFSEntry[] } {
  const folders = new Set(entries.filter(e => e.type === 'folder').map(e => `${e.fsId}\0${e.path}`))
  const remove: VFSEntry[] = []
  const reveal: VFSEntry[] = []
  for (const entry of entries) {
    const missing = ancestorFolderPaths(entry.path).some(folder => !folders.has(`${entry.fsId}\0${folder}`))
    if (!missing) continue
    const top = `/${entry.path.split('/').filter(Boolean)[0] ?? ''}`
    if ((PYODIDE_SYSTEM_DIRS as readonly string[]).includes(top)) remove.push(entry)
    else if (entry.type === 'file') reveal.push(entry)
  }
  return { remove, reveal }
}

/** Apply `planOrphanRepair` to every filesystem. Run once per page load. */
export async function repairOrphanedFiles(): Promise<number> {
  const db = await openVFSDb()
  const entries = await idbGetAll<VFSEntry>(db.transaction('entries', 'readonly').objectStore('entries'))
  const { remove, reveal } = planOrphanRepair(entries)
  if (remove.length) {
    const store = db.transaction('entries', 'readwrite').objectStore('entries')
    await Promise.all(remove.map(e => idbDelete(store, e.id)))
  }
  for (const entry of reveal) await ensureAncestorFolders(entry.fsId, entry.path)
  return remove.length + reveal.length
}

export async function getAllFiles(fsId: string): Promise<VFSFile[]> {
  const db = await openVFSDb()
  const entries = await _getAllEntriesForFs(db, fsId)
  return entries
    .filter(e => e.type === 'file' && e.content !== undefined)
    .map(e => ({ path: e.path, content: e.content!, mimeType: e.mimeType ?? 'text/plain' }))
}

/** `readOnlyPaths`: an activity's read-only files, which a run must leave as they were. */
export async function syncFilesFromPyodide(fsId: string, updatedFiles: VFSFile[], readOnlyPaths: string[] = []): Promise<void> {
  for (const file of updatedFiles) {
    if (readOnlyPaths.includes(file.path)) continue
    // A blank or catch-all type means "no opinion" — writeFile then keeps the
    // type the entry already had rather than downgrading a .wav to text.
    const mimeType = file.mimeType && file.mimeType !== 'application/octet-stream'
      ? file.mimeType
      : undefined
    await writeFile(fsId, file.path, file.content, mimeType)
  }
}

export function guessMimeType(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop() ?? ''
  const map: Record<string, string> = {
    py: 'text/x-python', txt: 'text/plain', js: 'text/javascript', mjs: 'text/javascript',
    ts: 'text/typescript', html: 'text/html', htm: 'text/html', css: 'text/css',
    json: 'application/json', csv: 'text/csv', md: 'text/markdown',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp',
    mp3: 'audio/mpeg', wav: 'audio/wav', pdf: 'application/pdf',
  }
  return map[ext] ?? 'application/octet-stream'
}

export function isTextMime(mimeType: string): boolean {
  return mimeType.startsWith('text/') || mimeType === 'application/json'
}

export function isImageMime(mimeType: string): boolean {
  return mimeType.startsWith('image/')
}

/**
 * A ZIP of a filesystem, or of one folder in it. `exclude` names paths to
 * leave out — a book activity's hidden files must not travel with it.
 */
export async function buildZipBlob(fsId: string, entryPath: string, opts: { exclude?: string[] } = {}): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const allFiles = await getAllFiles(fsId)
  const zip = new JSZip()
  const prefix = entryPath === '/' ? '' : entryPath
  const excluded = new Set(opts.exclude ?? [])
  const files = (entryPath === '/' ? allFiles : allFiles.filter(f => f.path.startsWith(prefix + '/') || f.path === entryPath))
    .filter(f => !excluded.has(f.path))
  for (const file of files) {
    const rel = prefix ? file.path.substring(prefix.length + 1) : file.path.substring(1)
    if (rel) zip.file(rel, file.content)
  }
  return zip.generateAsync({ type: 'blob' })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

export async function downloadEntryAsZip(fsId: string, entryPath: string, zipName: string): Promise<void> {
  downloadBlob(await buildZipBlob(fsId, entryPath), `${zipName}.zip`)
}

export function downloadSingleFile(content: ArrayBuffer, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function cleanFilesFromPyodide(pyodide: any, paths: string[]): void {
  for (const path of paths) {
    try { pyodide.FS.unlink(path) } catch { /* ignore */ }
  }
}

export function mountFilesToPyodide(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pyodide: any,
  files: VFSFile[],
  cwd: string
): void {
  for (const file of files) {
    const dir = getParentPath(file.path)
    if (dir !== '/') {
      try { pyodide.FS.mkdirTree(dir) } catch { /* exists */ }
    }
    try { pyodide.FS.writeFile(file.path, new Uint8Array(file.content)) } catch { /* ignore */ }
  }
  try { pyodide.FS.chdir(cwd) } catch { /* ignore */ }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function readFilesFromPyodide(pyodide: any, mountedPaths: string[], cwd: string): VFSFile[] {
  const results: VFSFile[] = []
  const visited = new Set<string>()
  const skipDirs = pyodideSkipDirs(mountedPaths)

  function walk(dirPath: string) {
    let entries: string[]
    try { entries = pyodide.FS.readdir(dirPath) as string[] } catch { return }
    for (const name of entries) {
      if (name === '.' || name === '..') continue
      const fullPath = dirPath === '/' ? `/${name}` : `${dirPath}/${name}`
      if (skipDirs.has(fullPath)) continue
      if (visited.has(fullPath)) continue
      visited.add(fullPath)
      try {
        const stat = pyodide.FS.stat(fullPath)
        if (pyodide.FS.isDir(stat.mode)) {
          walk(fullPath)
        } else if (pyodide.FS.isFile(stat.mode)) {
          const content = pyodide.FS.readFile(fullPath) as Uint8Array
          results.push({ path: fullPath, content: content.buffer.slice(0) as ArrayBuffer, mimeType: guessMimeType(name) })
        }
      } catch { /* skip */ }
    }
  }

  const dirsToScan = new Set<string>([cwd])
  for (const p of mountedPaths) dirsToScan.add(getParentPath(p))
  for (const dir of dirsToScan) walk(dir)

  return results
}

// ── URL filesystem loader ────────────────────────────────────────────────────

function detectCommonPrefix(filenames: string[]): string {
  if (filenames.length === 0) return ''
  if (filenames.some(f => !f.includes('/'))) return ''
  const firstSlash = filenames[0].indexOf('/')
  if (firstSlash < 0) return ''
  const candidate = filenames[0].substring(0, firstSlash + 1)
  return filenames.every(f => f.startsWith(candidate)) ? candidate : ''
}

async function fetchZip(url: string): Promise<ArrayBuffer> {
  // Routing (GitHub-direct → proxy → jsDelivr) lives in bookSource.fetchResourceBuffer.
  return fetchResourceBuffer(url, { minBytes: MIN_PLAUSIBLE_ZIP_BYTES })
}

export async function loadFilesystemFromUrl(url: string): Promise<string> {
  const { default: JSZip } = await import('jszip')
  const buffer = await fetchZip(url)
  const zip = await JSZip.loadAsync(buffer)
  const allNames = Object.keys(zip.files).filter(n => !zip.files[n].dir && !n.startsWith('__MACOSX'))
  const prefix = detectCommonPrefix(allNames)
  const newFs = await createFilesystem(url)
  for (const [filename, zipFile] of Object.entries(zip.files)) {
    if (zipFile.dir || filename.startsWith('__MACOSX')) continue
    const stripped = prefix ? filename.slice(prefix.length) : filename
    if (!stripped) continue
    const cleanPath = '/' + stripped.replace(/^\//, '')
    const parentPath = getParentPath(cleanPath)
    const name = cleanPath.substring(cleanPath.lastIndexOf('/') + 1)
    if (!name) continue
    await ensureAncestorFolders(newFs.id, cleanPath)
    const content = await zipFile.async('arraybuffer')
    await createEntry(newFs.id, parentPath, name, 'file', content, guessMimeType(name))
  }
  return newFs.id
}

/**
 * A new filesystem holding exactly `files`. Code shared by link opens into one
 * of these, so it never lands on top of anything the recipient already has.
 */
export async function createFilesystemFromFiles(
  name: string, files: Map<string, ArrayBuffer>,
  meta: Partial<Pick<VFSFilesystem, 'source' | 'temporary'>> = {},
): Promise<string> {
  const fs = await createFilesystem(name)
  if (meta.source || meta.temporary) await updateFilesystemMeta(fs.id, meta)
  await importFileMapToFs(fs.id, files, true)
  return fs.id
}

/**
 * Make a filesystem hold exactly `files`: everything else in it is deleted.
 * Resetting a copy to its online version has to drop files the source no
 * longer has, which `importFileMapToFs` never does.
 */
export async function replaceFilesystemContents(fsId: string, files: Map<string, ArrayBuffer>): Promise<void> {
  const db = await openVFSDb()
  const existing = await _getAllEntriesForFs(db, fsId)
  const store = db.transaction('entries', 'readwrite').objectStore('entries')
  await Promise.all(existing.map(e => idbDelete(store, e.id)))
  clearDraft(fsId)
  await importFileMapToFs(fsId, files, true)
}

export async function importFileMapToFs(
  fsId: string,
  fileMap: Map<string, ArrayBuffer>,
  overwrite = true
): Promise<void> {
  for (const [rawPath, content] of fileMap) {
    const cleanPath = '/' + rawPath.replace(/^\//, '')
    const parentPath = getParentPath(cleanPath)
    const name = cleanPath.substring(cleanPath.lastIndexOf('/') + 1)
    if (!name) continue
    await ensureAncestorFolders(fsId, cleanPath)
    const mime = guessMimeType(name)
    if (overwrite) {
      await writeFile(fsId, cleanPath, content, mime)
    } else {
      const existing = await getEntryByPath(fsId, cleanPath)
      if (!existing) await createEntry(fsId, parentPath, name, 'file', content, mime)
    }
  }
}
