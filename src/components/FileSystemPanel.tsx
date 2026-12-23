import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import {
  listChildren, listFilesystems, createFilesystem, deleteFilesystem, renameFilesystem,
  createEntry, deleteEntry, renameEntry, getEntryByPath, guessMimeType,
  isTextMime, isImageMime, downloadEntryAsZip, downloadSingleFile, writeFile,
  getParentPath, getAllFiles, downloadBlob,
} from '../utils/virtualFS'
import {
  EMPTY_SELECTION, clickSelection, nudgeInside, pruneSelection, selectionFiles, type FileSelection,
} from '../utils/fileSelection'
import { zipFileMap } from '../utils/sharedResource'
import { BOOK_FS_PREFIX, BOOK_SRC_PREFIX, getBookFsDisplayName, isReadOnlyEntry } from '../utils/bookLoader'
import { isHtmlFile } from '../utils/htmlPreview'
import { filesystemLabel } from '../utils/filesystemNames'
import { ConfirmDialog } from './dialogs/ConfirmDialog'
import { SaveFileDialog } from './dialogs/SaveFileDialog'
import { CopyToDialog } from './dialogs/CopyToDialog'
import { OpenResourceDialog } from './dialogs/OpenResourceDialog'
import type { VFSEntry, VFSFilesystem, LocalFolderSyncOp } from '../types'
import type { PlannedCopy } from '../utils/virtualFS'

interface Props {
  activeFilesystemId: string
  currentWorkingDir: string
  openFilePath: string | null
  hiddenPaths?: string[]
  isChallengeMode?: boolean
  isBookOpen?: boolean
  onCloseBook?: () => void
  onOpenResourceUrl?: (url: string) => void
  onFilesystemChange: (id: string) => void
  onFilesystemForcedChange: (id: string) => void
  onFilesystemCreated: (id: string) => void
  onCwdChange: (path: string) => void
  onOpenFile: (entry: VFSEntry) => void
  /**
   * New file only (never an upload): asked before the name is chosen, so the
   * student can save or drop the editor's changes first. False cancels.
   */
  onBeforeNewFile?: () => Promise<boolean>
  /** A file just made with New file, to open in the editor as VS Code does. */
  onOpenNewFile?: (entry: VFSEntry) => void
  onPreviewHtml: (entry: VFSEntry) => void
  /**
   * Open the Share wizard: for all files, (with `path`) for that one file, or
   * (with `selection`) for several files and folders selected together.
   */
  onShare?: (scope: 'file' | 'filesystem' | 'selection', path?: string,
    selection?: { paths: string[]; base: string }) => void
  /** Book edit mode: Share shares the whole book, and no single file. */
  shareBook?: boolean
  /**
   * Reset the active filesystem to the online address it came from — or, in a
   * book activity, the activity to the book's version. Absent when neither applies.
   */
  onResetToSource?: () => void
  onError: (msg: string) => void
  /** A plain report of something done (a copy made), for the status line. */
  onNotice?: (msg: string) => void
  onBookOpen?: (url: string) => void
  /** Open a learning book written in this browser (asks: edit, or as a student). */
  onOpenAuthoredBook?: (fsId: string) => void
  onLocalFileImport?: (fileMap: Map<string, ArrayBuffer>, sourceName: string) => Promise<void>
  onFolderConnect?: (handle: FileSystemDirectoryHandle) => Promise<void>
  isLocalFolderConnected?: boolean
  onLocalFolderSync?: (op: LocalFolderSyncOp) => Promise<void>
  onReloadFolder?: () => void
  onDisconnectFolder?: () => void
  onCloseFolder?: () => void
  diskDeleteWarnDismissed?: boolean
  onDismissDiskDeleteWarn?: () => void
  reloadTrigger: number
  // ── Teacher edit mode ──
  editMode?: boolean
  challengePyName?: string
  fileVisibility?: Record<string, boolean>
  onToggleFileVisibility?: (name: string) => void
  /** Files the activity depends on: shown with a padlock, never changed (edit mode can). */
  readOnlyPaths?: string[]
  onToggleFileReadOnly?: (name: string) => void
}

interface ContextMenu {
  x: number; y: number; entry: VFSEntry
  /** Right-clicked inside a selection of several: the menu acts on all of them. */
  many?: VFSEntry[]
}

interface ConfirmConfig {
  message: string
  warning?: string
  checkboxLabel?: string
  onConfirm: (checked: boolean) => void
}

interface ImagePreview {
  url: string; name: string
}

/** Learning books written in this browser, oldest first. */
const authoredBooksIn = (fsList: VFSFilesystem[]) =>
  fsList.filter(f => f.authoredBook && f.name.startsWith(BOOK_SRC_PREFIX)).sort((x, y) => x.createdAt - y.createdAt)

export function FileSystemPanel({
  activeFilesystemId, currentWorkingDir, openFilePath, hiddenPaths, isChallengeMode,
  isBookOpen, onCloseBook, onOpenResourceUrl,
  onFilesystemChange, onFilesystemForcedChange, onFilesystemCreated, onCwdChange, onOpenFile, onError, onNotice, onBookOpen, onOpenAuthoredBook,
  onBeforeNewFile, onOpenNewFile, onPreviewHtml, onShare, shareBook, onResetToSource, onLocalFileImport, onFolderConnect,
  isLocalFolderConnected, onLocalFolderSync, onReloadFolder, onDisconnectFolder, onCloseFolder,
  diskDeleteWarnDismissed, onDismissDiskDeleteWarn,
  reloadTrigger,
  editMode, challengePyName, fileVisibility, onToggleFileVisibility, readOnlyPaths = [], onToggleFileReadOnly,
}: Props) {
  const [filesystems, setFilesystems] = useState<VFSFilesystem[]>([])
  const [currentFsEntry, setCurrentFsEntry] = useState<VFSFilesystem | null>(null)
  const [currentPath, setCurrentPath] = useState('/')
  const [entries, setEntries] = useState<VFSEntry[]>([])
  const [selection, setSelection] = useState<FileSelection>(EMPTY_SELECTION)
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [confirmConfig, setConfirmConfig] = useState<ConfirmConfig | null>(null)
  const [showNewFolderInline, setShowNewFolderInline] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [showNewFsDialog, setShowNewFsDialog] = useState(false)
  const [newFsName, setNewFsName] = useState('')
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [pendingUpload, setPendingUpload] = useState<{ name: string; content: ArrayBuffer; mimeType: string; isNewFile?: boolean } | null>(null)
  const [imagePreview, setImagePreview] = useState<ImagePreview | null>(null)
  const [copySource, setCopySource] = useState<VFSEntry[] | null>(null)

  // Single owner for the preview's blob URL: revoked when it is replaced and
  // when the panel unmounts, which closing alone used to miss.
  useEffect(() => {
    const url = imagePreview?.url
    if (!url) return
    return () => URL.revokeObjectURL(url)
  }, [imagePreview?.url])
  const [showFsMenu, setShowFsMenu] = useState(false)
  const [showOpenDialog, setShowOpenDialog] = useState(false)
  const [showNewMenu, setShowNewMenu] = useState(false)
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const zipInputRef = useRef<HTMLInputElement>(null)
  const fsMenuRef = useRef<HTMLDivElement>(null)
  const [authoredBooks, setAuthoredBooks] = useState<VFSFilesystem[]>([])
  const rootRef = useRef<HTMLDivElement>(null)
  const newMenuRef = useRef<HTMLDivElement>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)

  const reload = useCallback(async () => {
    try {
      const [fsList, children] = await Promise.all([
        listFilesystems(),
        listChildren(activeFilesystemId, currentPath),
      ])
      const activeFsEntry = fsList.find(f => f.id === activeFilesystemId)
      setCurrentFsEntry(activeFsEntry ?? null)
      setFilesystems(fsList.filter(f => !f.name.startsWith(BOOK_FS_PREFIX) && !f.name.startsWith(BOOK_SRC_PREFIX)).sort((a, b) => a.createdAt - b.createdAt))
      setAuthoredBooks(authoredBooksIn(fsList))
      const hidden = new Set(hiddenPaths ?? [])
      setEntries(children.filter(e => !hidden.has(e.path)).sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
        return a.name.localeCompare(b.name)
      }))
    } catch { /* ignore */ }
  }, [activeFilesystemId, currentPath, hiddenPaths])

  useEffect(() => { void reload() }, [reload, reloadTrigger])

  useEffect(() => { setCurrentPath('/') }, [activeFilesystemId])

  // A selection only holds what is still listed: a reload after a delete or
  // rename drops the rest.
  useEffect(() => { setSelection(s => pruneSelection(s, entries.map(e => e.id))) }, [entries])

  // The New menu hangs right-aligned under its button, and the panel clips
  // anything outside it — so in a narrow sidebar, where the button sits near
  // the left edge, the menu used to start off-panel. Shift it back inside.
  useLayoutEffect(() => {
    const menu = newMenuRef.current
    const panel = rootRef.current
    if (!showNewMenu || !menu || !panel) return
    menu.style.transform = ''
    const p = panel.getBoundingClientRect()
    const bounds = { left: Math.max(p.left, 0), top: p.top, right: Math.min(p.right, window.innerWidth), bottom: p.bottom }
    const { dx } = nudgeInside(menu.getBoundingClientRect(), bounds)
    if (dx) menu.style.transform = `translateX(${dx}px)`
  }, [showNewMenu])

  // A right-click near the bottom or right of the window opens the menu there:
  // keep the whole of it on screen.
  useLayoutEffect(() => {
    const menu = contextMenuRef.current
    if (!contextMenu || !menu) return
    menu.style.transform = ''
    const { dx, dy } = nudgeInside(menu.getBoundingClientRect(),
      { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight })
    if (dx || dy) menu.style.transform = `translate(${dx}px, ${dy}px)`
  }, [contextMenu])

  useEffect(() => {
    if (!showFsMenu) return
    const handler = (e: MouseEvent) => {
      if (!fsMenuRef.current?.contains(e.target as Node)) setShowFsMenu(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showFsMenu])

  useEffect(() => {
    if (!contextMenu) return
    const handler = () => setContextMenu(null)
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [contextMenu])

  const breadcrumbs = (() => {
    if (currentPath === '/') return [{ label: 'Root', path: '/' }]
    const parts = currentPath.split('/').filter(Boolean)
    const crumbs = [{ label: 'Root', path: '/' }]
    let acc = ''
    for (const p of parts) { acc += '/' + p; crumbs.push({ label: p, path: acc }) }
    return crumbs
  })()

  const navigate = (path: string) => { setCurrentPath(path); setSelection(EMPTY_SELECTION) }

  const selectedEntries = entries.filter(e => selection.ids.has(e.id))

  const handleRowClick = (e: React.MouseEvent, entry: VFSEntry) => {
    const ctrl = e.ctrlKey || e.metaKey
    const order = entries.map(x => x.id)
    // Ctrl and Shift only choose; a plain click chooses and opens, as before.
    if (ctrl || e.shiftKey) {
      setSelection(s => clickSelection(s, order, entry.id, { ctrl, shift: e.shiftKey }))
      return
    }
    setSelection(s => clickSelection(s, order, entry.id, {}))
    void handleOpenEntry(entry)
  }

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault()
      setSelection({ ids: new Set(entries.map(x => x.id)), anchor: entries[0]?.id ?? null })
    } else if (e.key === 'Escape' && selection.ids.size) {
      setSelection(EMPTY_SELECTION)
    } else if (e.key === 'Delete' && selectedEntries.length) {
      e.preventDefault()
      if (selectedEntries.length === 1) handleDelete(selectedEntries[0])
      else handleDeleteMany(selectedEntries)
    }
  }

  const handleOpenEntry = async (entry: VFSEntry) => {
    if (entry.type === 'folder') { navigate(entry.path); return }
    const mime = entry.mimeType ?? guessMimeType(entry.name)
    if (isImageMime(mime)) {
      if (entry.content) {
        const blob = new Blob([entry.content], { type: mime })
        const url = URL.createObjectURL(blob)
        setImagePreview({ url, name: entry.name })
      }
      return
    }
    if (isTextMime(mime)) { onOpenFile(entry); return }
    onError(`Cannot render '${entry.name}' in the editor. Download it to view.`)
  }

  const handleContextMenu = (e: React.MouseEvent, entry: VFSEntry) => {
    e.preventDefault(); e.stopPropagation()
    // Inside a selection of several, the menu is for all of them; anywhere
    // else the right-clicked entry becomes the selection, as in Explorer.
    if (selection.ids.has(entry.id) && selectedEntries.length > 1) {
      setContextMenu({ x: e.clientX, y: e.clientY, entry, many: selectedEntries })
      return
    }
    setSelection({ ids: new Set([entry.id]), anchor: entry.id })
    setContextMenu({ x: e.clientX, y: e.clientY, entry })
  }

  const isLocked = (entry: VFSEntry) => !editMode && isReadOnlyEntry(entry.path, readOnlyPaths)

  const isProtected = (entry: VFSEntry) =>
    (activeFilesystemId === 'default' && entry.path === '/main.py') || isLocked(entry)

  /** Why a protected entry may not be renamed or deleted. */
  const protectedReason = (entry: VFSEntry, action: 'renamed' | 'deleted') => isLocked(entry)
    ? `${entry.name} is used by this activity, so it cannot be ${action}.`
    : `main.py cannot be ${action} ${action === 'renamed' ? 'in' : 'from'} the default filesystem.`

  const canPreviewHtml = (entry: VFSEntry) =>
    entry.type === 'file' && isHtmlFile(entry.name, entry.mimeType ?? guessMimeType(entry.name))

  const startRename = (entry: VFSEntry) => {
    if (isProtected(entry)) { onError(protectedReason(entry, 'renamed')); setContextMenu(null); return }
    setRenameId(entry.id); setRenameValue(entry.name); setContextMenu(null)
  }

  const commitRename = async (entry: VFSEntry) => {
    if (!renameValue.trim() || renameValue === entry.name) { setRenameId(null); return }
    try {
      const newName = renameValue.trim()
      await renameEntry(activeFilesystemId, entry.path, newName)
      if (isLocalFolderConnected) await onLocalFolderSync?.({ kind: 'rename', path: entry.path, newName })
      setRenameId(null); void reload()
    } catch (err) { onError(String(err)); setRenameId(null) }
  }

  const handleDelete = (entry: VFSEntry) => {
    setContextMenu(null)
    if (isProtected(entry)) { onError(protectedReason(entry, 'deleted')); return }
    if (entry.path === openFilePath) { onError('Cannot delete the currently open file.'); return }
    const warnDisk = !!isLocalFolderConnected && !diskDeleteWarnDismissed
    setConfirmConfig({
      message: `Delete "${entry.name}"${entry.type === 'folder' ? ' and all its contents' : ''}?`,
      warning: warnDisk ? 'This will also permanently delete it from your connected local folder on disk.' : undefined,
      checkboxLabel: warnDisk ? "Don't warn me again for this folder" : undefined,
      onConfirm: async (dontWarnAgain) => {
        try {
          await deleteEntry(activeFilesystemId, entry.path)
          if (isLocalFolderConnected) await onLocalFolderSync?.({ kind: 'delete', path: entry.path })
          void reload()
        }
        catch (err) { onError(String(err)) }
        if (warnDisk && dontWarnAgain) onDismissDiskDeleteWarn?.()
        setConfirmConfig(null)
      },
    })
  }

  /** Delete several entries at once, keeping any a single delete would refuse. */
  const handleDeleteMany = (list: VFSEntry[]) => {
    setContextMenu(null)
    const kept = list.filter(e => isProtected(e) || e.path === openFilePath)
    const doomed = list.filter(e => !kept.includes(e))
    if (doomed.length === 0) {
      const guarded = kept.find(isProtected)
      onError(guarded ? protectedReason(guarded, 'deleted') : 'Cannot delete the currently open file.')
      return
    }
    const warnDisk = !!isLocalFolderConnected && !diskDeleteWarnDismissed
    const shown = doomed.slice(0, 8).map(e => `  • ${e.name}${e.type === 'folder' ? '/ (and all its contents)' : ''}`)
    if (doomed.length > 8) shown.push(`  • …and ${doomed.length - 8} more`)
    const why = [
      ...kept.filter(isProtected).map(e => isLocked(e) ? `${e.name} is used by this activity` : `${e.name} always stays in Default`),
      ...kept.filter(e => e.path === openFilePath).map(e => `${e.name} is open in the editor`),
    ]
    const keptNote = why.length ? `\n\nKept: ${why.join('; ')}.` : ''
    setConfirmConfig({
      message: `Delete these ${doomed.length} items?\n${shown.join('\n')}${keptNote}`,
      warning: warnDisk ? 'This will also permanently delete them from your connected local folder on disk.' : undefined,
      checkboxLabel: warnDisk ? "Don't warn me again for this folder" : undefined,
      onConfirm: async (dontWarnAgain) => {
        try {
          for (const entry of doomed) {
            await deleteEntry(activeFilesystemId, entry.path)
            if (isLocalFolderConnected) await onLocalFolderSync?.({ kind: 'delete', path: entry.path })
          }
        } catch (err) { onError(String(err)) }
        void reload()
        if (warnDisk && dontWarnAgain) onDismissDiskDeleteWarn?.()
        setConfirmConfig(null)
      },
    })
  }

  /** A ZIP of several selected entries, holding them at its top as Explorer's would. */
  const handleDownloadMany = async (list: VFSEntry[]) => {
    setContextMenu(null)
    try {
      const hidden = new Set(hiddenPaths ?? [])
      const all = (await getAllFiles(activeFilesystemId)).filter(f => !hidden.has(f.path))
      const files = selectionFiles(all.map(f => [f.path, f.content]), list.map(e => e.path), currentPath)
      if (files.size === 0) { onError('The selected folders hold no files to download.'); return }
      const where = currentPath === '/' ? filesystemLabel(currentFs ?? { name: 'files' }) : currentPath.slice(currentPath.lastIndexOf('/') + 1)
      downloadBlob(await zipFileMap(files), `${where.replace(/[^\w.-]+/g, '-') || 'files'}-selection.zip`)
    } catch (err) { onError(err instanceof Error ? err.message : String(err)) }
  }

  const handleCopied = async (dstFsId: string, dstPath: string, written: PlannedCopy[]) => {
    const copied = copySource ?? []
    setCopySource(null)
    // Only the filesystem on screen can be the connected folder's.
    if (dstFsId === activeFilesystemId && isLocalFolderConnected) {
      for (const item of written) {
        await onLocalFolderSync?.(item.type === 'folder'
          ? { kind: 'mkdir', path: item.path }
          : { kind: 'write', path: item.path, content: item.content ?? new ArrayBuffer(0) })
      }
    }
    const where = dstFsId === activeFilesystemId ? dstPath
      : `${dstPath} in ${filesystemLabel(filesystems.find(f => f.id === dstFsId) ?? { name: dstFsId })}`
    onNotice?.(copied.length > 1 ? `Copied ${copied.length} items to ${where}.` : `Copied ${copied[0]?.name ?? 'it'} to ${where}.`)
    void reload()
  }

  const handleDownload = async (entry: VFSEntry) => {
    setContextMenu(null)
    if (entry.type === 'folder') {
      await downloadEntryAsZip(activeFilesystemId, entry.path, entry.name)
    } else if (entry.content) {
      downloadSingleFile(entry.content, entry.name, entry.mimeType ?? guessMimeType(entry.name))
    }
  }

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const content = ev.target?.result as ArrayBuffer
      const mime = file.type || guessMimeType(file.name)
      setPendingUpload({ name: file.name, content, mimeType: mime })
      setShowSaveDialog(true)
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  const handleSaveDialogSave = async (parentPath: string, filename: string) => {
    if (!pendingUpload) return
    try {
      const path = parentPath === '/' ? `/${filename}` : `${parentPath}/${filename}`
      if (!editMode && readOnlyPaths.includes(path)) {
        setPendingUpload(null); setShowSaveDialog(false)
        onError(`${filename} is used by this activity, so it cannot be replaced.`)
        return
      }
      const existing = await getEntryByPath(activeFilesystemId, path)
      // A new file is typed by the name the student gave it, not the default's .py.
      const mimeType = pendingUpload.isNewFile ? guessMimeType(filename) : pendingUpload.mimeType
      if (existing) {
        await writeFile(activeFilesystemId, path, pendingUpload.content, mimeType)
      } else {
        await createEntry(activeFilesystemId, parentPath, filename, 'file', pendingUpload.content, mimeType)
      }
      if (isLocalFolderConnected) await onLocalFolderSync?.({ kind: 'write', path, content: pendingUpload.content })
      const isNewFile = pendingUpload.isNewFile === true
      setPendingUpload(null); setShowSaveDialog(false)
      setCurrentPath(parentPath); void reload()
      if (isNewFile) {
        const created = await getEntryByPath(activeFilesystemId, path)
        if (created) onOpenNewFile?.(created)
      }
    } catch (err) { onError(String(err)) }
  }

  const handleNewFolder = async () => {
    if (!newFolderName.trim()) return
    try {
      const folderName = newFolderName.trim()
      await createEntry(activeFilesystemId, currentPath, folderName, 'folder')
      const folderPath = currentPath === '/' ? `/${folderName}` : `${currentPath}/${folderName}`
      if (isLocalFolderConnected) await onLocalFolderSync?.({ kind: 'mkdir', path: folderPath })
      setNewFolderName(''); setShowNewFolderInline(false); void reload()
    } catch (err) { onError(String(err)) }
  }

  const handleNewFile = async () => {
    if (onBeforeNewFile && !(await onBeforeNewFile())) return
    setPendingUpload({ name: 'new_file.py', content: new ArrayBuffer(0), mimeType: 'text/x-python', isNewFile: true })
    setShowSaveDialog(true)
  }

  const handleCreateFs = async () => {
    if (!newFsName.trim()) return
    try {
      const { id: newFsId } = await createFilesystem(newFsName.trim(), { seedMainPy: true })
      setNewFsName(''); setShowNewFsDialog(false); setShowFsMenu(false)
      void reload()
      onFilesystemCreated(newFsId)
    } catch (err) { onError(String(err)) }
  }

  const handleDeleteFs = (fs: VFSFilesystem) => {
    if (fs.id === 'default') { onError('Cannot delete the default filesystem.'); return }
    setConfirmConfig({
      message: fs.authoredBook
        ? `Delete the learning book "${fs.authoredBook.title}"? It exists only in this browser, so it will be gone for good.`
        : `Delete filesystem "${fs.name}" and all its files?`,
      onConfirm: async () => {
        try {
          await deleteFilesystem(fs.id)
          if (activeFilesystemId === fs.id) onFilesystemForcedChange('default')
          const fsList = await listFilesystems()
          setFilesystems(fsList.filter(f => !f.name.startsWith(BOOK_FS_PREFIX) && !f.name.startsWith(BOOK_SRC_PREFIX)).sort((a, b) => a.createdAt - b.createdAt))
          setAuthoredBooks(authoredBooksIn(fsList))
        } catch (err) { onError(String(err)) }
        setConfirmConfig(null)
      },
    })
  }

  const handleSetCwd = () => {
    onCwdChange(currentPath); setContextMenu(null)
  }

  const handleDownloadFs = async () => {
    const fs = filesystems.find(f => f.id === activeFilesystemId)
    await downloadEntryAsZip(activeFilesystemId, '/', fs?.name ?? 'filesystem')
  }

  const handleZipFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const { default: JSZip } = await import('jszip')
      const zip = await JSZip.loadAsync(await file.arrayBuffer())
      const allNames = Object.keys(zip.files).filter(n => !zip.files[n].dir && !n.startsWith('__MACOSX'))
      const prefix = (() => {
        if (allNames.length === 0) return ''
        const parts0 = allNames[0].split('/')
        let common = parts0.slice(0, -1).join('/') + (parts0.length > 1 ? '/' : '')
        for (const n of allNames) {
          while (common && !n.startsWith(common)) common = common.slice(0, common.lastIndexOf('/', common.length - 2) + 1)
          if (!common) break
        }
        return common
      })()
      const fileMap = new Map<string, ArrayBuffer>()
      for (const name of allNames) {
        const stripped = prefix ? name.slice(prefix.length) : name
        if (!stripped) continue
        fileMap.set(stripped, await zip.files[name].async('arraybuffer'))
      }
      const zipName = file.name.replace(/\.zip$/i, '')
      await onLocalFileImport?.(fileMap, zipName)
    } catch (err) { onError(err instanceof Error ? err.message : String(err)) }
  }

  const handleFolderOpen = async () => {
    if (!('showDirectoryPicker' in window)) {
      onError('Your browser does not support the File System Access API.')
      return
    }
    try {
      const handle = await (window as typeof window & { showDirectoryPicker: (o?: object) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker({ mode: 'readwrite' })
      await onFolderConnect?.(handle)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      onError(err instanceof Error ? err.message : String(err))
    }
  }

  const currentFs = filesystems.find(f => f.id === activeFilesystemId)

  // While a book is open but no exercise is chosen yet, the root file tree still
  // shows the previous filesystem — which shouldn't be reachable until an
  // exercise loads its own files (or the book is closed). Hide it until then.
  const showFileBrowser = !isBookOpen || isChallengeMode

  return (
    <div ref={rootRef} className="flex flex-col h-full overflow-hidden text-xs select-none">
      {/* Filesystem selector + open / close-book controls */}
      <div className="px-2 py-2 border-b border-slate-700 flex items-center gap-1 flex-shrink-0">
        {/* Hidden inputs driven by the Open dialog and the Upload action */}
        <input ref={uploadInputRef} type="file" aria-label="Upload file" className="hidden" onChange={handleUpload} />
        <input ref={zipInputRef} type="file" accept=".zip" aria-label="Open ZIP file" className="hidden" onChange={e => void handleZipFileChange(e)} />
        {isChallengeMode ? (
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded border border-slate-700 bg-slate-900 text-amber-400 text-xs flex-1 min-w-0">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span className="truncate font-medium">
              {currentFsEntry ? getBookFsDisplayName(currentFsEntry.name) : 'Challenge Files'}
            </span>
          </div>
        ) : isBookOpen ? (
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded border border-slate-700 bg-slate-900 text-amber-400 text-xs flex-1 min-w-0">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span className="truncate font-medium">Choose exercise</span>
          </div>
        ) : (
          <div className="relative flex-1" ref={fsMenuRef}>
            <button onClick={() => setShowFsMenu(o => !o)}
              className="w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded border border-slate-600 bg-slate-900 text-slate-300 text-xs hover:border-slate-500 transition-colors">
              <span className="truncate">{currentFs ? filesystemLabel(currentFs) : '...'}</span>
              <svg className="w-3 h-3 flex-shrink-0 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {showFsMenu && (
              <div className="absolute top-full left-0 right-0 mt-1 z-40 bg-slate-800 border border-slate-600 rounded shadow-xl">
                {filesystems.map(fs => (
                  <div key={fs.id} className="flex items-center justify-between px-2 py-1.5 hover:bg-slate-700 transition-colors">
                    <button className={`flex-1 text-left truncate ${fs.id === activeFilesystemId ? 'text-emerald-400' : 'text-slate-300'}`}
                      onClick={() => { onFilesystemChange(fs.id); setShowFsMenu(false) }}>
                      {filesystemLabel(fs)}
                    </button>
                    {fs.id !== 'default' && (
                      <div className="flex items-center ml-2 flex-shrink-0 gap-1">
                        <button type="button" onClick={() => { void downloadEntryAsZip(fs.id, '/', filesystemLabel({ name: fs.name })) }}
                          title="Download as zip"
                          className="text-slate-500 hover:text-sky-400">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                        </button>
                        <button type="button" onClick={() => { handleDeleteFs(fs); setShowFsMenu(false) }}
                          title="Delete filesystem"
                          className="text-slate-500 hover:text-red-400">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {authoredBooks.length > 0 && (
                  <div className="border-t border-slate-700" role="group" aria-label="Learning books you are writing">
                    <div className="px-2 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wide text-slate-500">Learning books you are writing</div>
                    {authoredBooks.map(fs => (
                      <div key={fs.id} className="flex items-center justify-between px-2 py-1.5 hover:bg-slate-700 transition-colors">
                        <button type="button" className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-amber-300"
                          title={`${fs.authoredBook!.title} — open it to edit, or to try as a student`}
                          onClick={() => { setShowFsMenu(false); onOpenAuthoredBook?.(fs.id) }}>
                          <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                          </svg>
                          <span className="truncate">{fs.authoredBook!.title}</span>
                        </button>
                        <div className="flex items-center ml-2 flex-shrink-0 gap-1">
                          <button type="button" onClick={() => { void downloadEntryAsZip(fs.id, '/', fs.authoredBook!.title) }}
                            title="Download the book as a ZIP"
                            className="text-slate-500 hover:text-sky-400">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                          </button>
                          <button type="button" onClick={() => { handleDeleteFs(fs); setShowFsMenu(false) }}
                            title="Delete this book"
                            className="text-slate-500 hover:text-red-400">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="border-t border-slate-700">
                  {showNewFsDialog ? (
                    <div className="px-2 py-2 flex gap-1">
                      <input autoFocus value={newFsName} onChange={e => setNewFsName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') void handleCreateFs(); if (e.key === 'Escape') { setShowNewFsDialog(false); setNewFsName('') } }}
                        className="flex-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-sky-400"
                        placeholder="FS name..." />
                      <button onClick={() => void handleCreateFs()} className="px-2 py-1 bg-sky-600 text-white text-xs rounded">OK</button>
                    </div>
                  ) : (
                    <button onClick={() => setShowNewFsDialog(true)}
                      className="w-full text-left px-2 py-2 text-slate-400 hover:text-slate-200 hover:bg-slate-700 flex items-center gap-1 transition-colors">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                      </svg>
                      New filesystem
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        {isBookOpen ? (
          <button type="button" onClick={() => onCloseBook?.()}
            title="Close this learning book (needed before opening a different source)"
            className="flex items-center gap-1 px-2 py-1.5 rounded border border-slate-600 text-slate-300 hover:border-red-500 hover:text-red-300 transition-colors flex-shrink-0 text-[11px]">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
            Close book
          </button>
        ) : (
          <button type="button" onClick={() => setShowOpenDialog(true)}
            title="Open a ZIP, connect a local folder, or open a book from the web"
            className="flex items-center gap-1 px-2 py-1.5 rounded border border-slate-600 text-slate-300 hover:border-sky-500 hover:text-sky-300 transition-colors flex-shrink-0">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 11v4m-2-2h4" />
            </svg>
            Open
          </button>
        )}
      </div>

      {!showFileBrowser ? (
        <div className="flex-1 flex items-center justify-center px-6 text-center text-slate-500 text-[11px] leading-relaxed">
          Choose an example or task from the book to load its files here.
        </div>
      ) : (
      <>
      {/* Connected local folder banner */}
      {isLocalFolderConnected && (
        <div className="px-2 py-1.5 border-b border-slate-700 bg-emerald-500/10 flex items-center gap-2 flex-shrink-0">
          <svg className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <span className="flex-1 truncate text-emerald-500 text-[11px] font-medium" title="Changes save back to your local OS folder">
            Connected to local OS folder
          </span>
          <button type="button" onClick={() => onDisconnectFolder?.()}
            title="Keep the files as an independent virtual filesystem, but stop syncing to disk"
            className="text-[10px] text-slate-400 hover:text-slate-200 underline decoration-dotted flex-shrink-0">
            Disconnect
          </button>
          <button type="button" onClick={() => onCloseFolder?.()}
            title="Remove this filesystem and return to the default (files stay on disk)"
            className="text-[10px] text-slate-400 hover:text-red-400 underline decoration-dotted flex-shrink-0">
            Close
          </button>
        </div>
      )}

      {/* Breadcrumb + root file actions */}
      <div className="px-2 py-1 border-b border-slate-700 flex items-center gap-1 flex-shrink-0">
        <div className="flex items-center gap-0.5 overflow-x-auto min-w-0">
          {breadcrumbs.map((crumb, i) => (
            <span key={crumb.path} className="flex items-center gap-0.5 flex-shrink-0">
              {i > 0 && <span className="text-slate-600">/</span>}
              <button onClick={() => navigate(crumb.path)}
                className={`px-1 py-0.5 rounded hover:bg-slate-700 transition-colors ${i === breadcrumbs.length - 1 ? 'text-slate-200' : 'text-slate-400 hover:text-slate-200'}`}>
                {crumb.label}
              </button>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-0.5 ml-auto flex-shrink-0">
          {/* New file / New folder — combined, revealed on hover */}
          <div className="relative flex-shrink-0"
            onMouseEnter={() => setShowNewMenu(true)}
            onMouseLeave={() => setShowNewMenu(false)}>
            <ToolbarBtn title="New file or folder" onClick={() => setShowNewMenu(o => !o)}>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 5v14m7-7H5" />
              </svg>
            </ToolbarBtn>
            {showNewMenu && (
              <div ref={newMenuRef} className="absolute right-0 top-full z-40 pt-1">
                <div className="bg-slate-800 border border-slate-600 rounded shadow-xl py-1 min-w-[120px]">
                  <button type="button" onClick={() => { setShowNewMenu(false); void handleNewFile() }}
                    className="w-full text-left px-3 py-1.5 text-slate-300 hover:bg-slate-700 flex items-center gap-2 transition-colors">
                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                    </svg>
                    New file
                  </button>
                  <button type="button" onClick={() => { setShowNewMenu(false); setShowNewFolderInline(true); setNewFolderName('') }}
                    className="w-full text-left px-3 py-1.5 text-slate-300 hover:bg-slate-700 flex items-center gap-2 transition-colors">
                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 13h6m-3-3v6m4-11H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V8a2 2 0 00-2-2h-8l-2-2z" />
                    </svg>
                    New folder
                  </button>
                </div>
              </div>
            )}
          </div>
          <ToolbarBtn title="Upload file" onClick={() => uploadInputRef.current?.click()}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </ToolbarBtn>
          <ToolbarBtn title="Download filesystem as ZIP" onClick={() => void handleDownloadFs()}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </ToolbarBtn>
          {onShare && (
            <ToolbarBtn title={shareBook ? 'Share this learning book' : isChallengeMode ? 'Share this file' : 'Share these files'}
              onClick={() => onShare(isChallengeMode && !shareBook ? 'file' : 'filesystem')}>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12s-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </ToolbarBtn>
          )}
          {isLocalFolderConnected && (
            <ToolbarBtn title="Reload from connected local folder (pick up external edits on disk)" onClick={() => onReloadFolder?.()}>
              <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </ToolbarBtn>
          )}
          {onResetToSource && (
            <ToolbarBtn title={isChallengeMode ? "Reset this activity to the book's version" : 'Reset to the online version'}
              onClick={onResetToSource}>
              <svg className="w-3.5 h-3.5 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </ToolbarBtn>
          )}
          <ToolbarBtn title="Set current folder as working directory" onClick={handleSetCwd}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              <text x="12" y="17" textAnchor="middle" fontSize="7" fill="currentColor" stroke="none" fontFamily="monospace">~</text>
            </svg>
          </ToolbarBtn>
        </div>
      </div>

      {/* File list */}
      <div className="section-scroll flex-1 overflow-y-auto py-1 min-h-0 focus:outline-none" tabIndex={0}
        aria-label="Files" onKeyDown={handleListKeyDown}>
        {showNewFolderInline && (
          <div className="flex items-center gap-1 px-2 py-1">
            <svg className="w-4 h-4 text-amber-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <path d="M10 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2h-8l-2-2z" />
            </svg>
            <input autoFocus value={newFolderName} onChange={e => setNewFolderName(e.target.value)}
              aria-label="New folder name" placeholder="Folder name..."
              onKeyDown={e => { if (e.key === 'Enter') void handleNewFolder(); if (e.key === 'Escape') setShowNewFolderInline(false) }}
              onBlur={() => { if (!newFolderName.trim()) setShowNewFolderInline(false) }}
              className="flex-1 bg-slate-900 border border-slate-600 rounded px-1 py-0.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-sky-400" />
          </div>
        )}
        {entries.length === 0 && !showNewFolderInline ? (
          <div className="text-slate-600 text-center py-6">Empty folder</div>
        ) : (
          entries.map(entry => {
            const isOpen = entry.path === openFilePath
            const isCwd = entry.path === currentWorkingDir && entry.type === 'folder'
            const isSelected = selection.ids.has(entry.id)
            const inMany = isSelected && selection.ids.size > 1
            return (
              <div key={entry.id} aria-selected={isSelected}
                className={`group flex items-center gap-1.5 px-2 py-1 cursor-pointer rounded mx-1 transition-colors border-l-2
                  ${isOpen ? 'border-emerald-400' : 'border-transparent'}
                  ${inMany
                    ? 'bg-sky-500/20'
                    : isOpen
                      ? 'bg-emerald-500/10'
                      : isSelected
                        ? 'bg-slate-500/20'
                        : 'hover:bg-slate-500/10'}`}
                onClick={e => handleRowClick(e, entry)}
                onContextMenu={e => handleContextMenu(e, entry)}>
                {renameId === entry.id ? (
                  <>
                    <EntryIcon entry={entry} />
                    <input autoFocus value={renameValue} onChange={e => setRenameValue(e.target.value)}
                      aria-label="Rename" placeholder="Name..."
                      onKeyDown={e => { if (e.key === 'Enter') void commitRename(entry); if (e.key === 'Escape') setRenameId(null) }}
                      onBlur={() => void commitRename(entry)}
                      onClick={e => e.stopPropagation()}
                      className="flex-1 bg-slate-900 border border-slate-500 rounded px-1 py-0.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-sky-400" />
                  </>
                ) : (
                  <>
                    <EntryIcon entry={entry} />
                    <span className={`flex-1 truncate ${isOpen ? 'text-emerald-400' : 'text-slate-300'}`}>{entry.name}</span>
                    {isCwd && <span className="text-[9px] text-sky-400 flex-shrink-0 font-semibold">CWD</span>}
                    {isOpen && <span className="text-[9px] text-emerald-400 flex-shrink-0">open</span>}
                    {entry.type === 'file' && entry.size !== undefined && (
                      <span className="text-slate-600 text-[9px] flex-shrink-0">{formatSize(entry.size)}</span>
                    )}
                    {!editMode && entry.type === 'file' && isLocked(entry) && (
                      <span role="img" aria-label="Read only" title="Read only: this activity needs the file as it is"
                        className="text-slate-500 flex-shrink-0">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </span>
                    )}
                    {editMode && entry.type === 'file' && entry.name !== challengePyName && (() => {
                      const locked = isReadOnlyEntry(entry.path, readOnlyPaths)
                      return (
                        <button type="button" aria-pressed={locked}
                          onClick={e => { e.stopPropagation(); onToggleFileReadOnly?.(entry.name) }}
                          title={locked ? 'Students cannot change this file — click to let them' : 'Students can change this file — click to make it read only'}
                          className={`flex-shrink-0 transition-colors ${locked ? 'text-emerald-400 hover:text-emerald-300' : 'text-slate-500 hover:text-slate-300'}`}>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={locked
                              ? 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z'
                              : 'M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z'} />
                          </svg>
                        </button>
                      )
                    })()}
                    {editMode && entry.type === 'file' && entry.name !== challengePyName && (() => {
                      const visible = fileVisibility?.[entry.name] ?? true
                      return (
                        <button type="button"
                          onClick={e => { e.stopPropagation(); onToggleFileVisibility?.(entry.name) }}
                          title={visible ? 'Visible to students — click to hide' : 'Hidden from students — click to show'}
                          className={`flex-shrink-0 transition-colors ${visible ? 'text-emerald-400 hover:text-emerald-300' : 'text-slate-500 hover:text-slate-300'}`}>
                          {visible ? (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                            </svg>
                          )}
                        </button>
                      )
                    })()}
                    {entry.type === 'file' && (
                      <button type="button"
                        onClick={e => { e.stopPropagation(); void handleDownload(entry) }}
                        title="Download to your computer"
                        className="text-slate-500 hover:text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </button>
                    )}
                  </>
                )}
              </div>
            )
          })
        )}
      </div>

      {selection.ids.size > 1 && (
        <div className="px-2 py-1 border-t border-slate-700 flex items-center gap-2 flex-shrink-0 bg-sky-500/10">
          <span className="flex-1 truncate text-sky-400 text-[11px]" data-testid="fs-selection-count">
            {selection.ids.size} selected — right-click for actions
          </span>
          <button type="button" onClick={() => setSelection(EMPTY_SELECTION)}
            title="Clear the selection (Esc)"
            className="text-[10px] text-slate-400 hover:text-slate-200 underline decoration-dotted flex-shrink-0">
            Clear
          </button>
        </div>
      )}

      {/* CWD indicator */}
      <div className="px-2 py-1.5 border-t border-slate-700 flex-shrink-0">
        <div className="text-[10px] text-slate-500 truncate" title={`CWD: ${currentWorkingDir}`}>
          <span className="text-slate-600">CWD: </span>
          <span className="text-sky-500">{currentWorkingDir}</span>
        </div>
      </div>
      </>
      )}

      {/* Context menu */}
      {contextMenu?.many && (() => {
        const many = contextMenu.many
        const blocked = many.filter(e => isProtected(e) || e.path === openFilePath).length
        return (
          <div ref={contextMenuRef} className="fixed z-50 bg-slate-800 border border-slate-600 rounded shadow-2xl py-1 text-xs min-w-[160px]"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onMouseDown={e => e.stopPropagation()}>
            <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-slate-500">{many.length} items selected</div>
            <CtxItem label="Copy to…" onClick={() => { setCopySource(many); setContextMenu(null) }} />
            <CtxItem label="Download as ZIP" onClick={() => void handleDownloadMany(many)} />
            {onShare && !shareBook && (
              <CtxItem label="Share…" onClick={() => {
                onShare('selection', undefined, { paths: many.map(e => e.path), base: currentPath })
                setContextMenu(null)
              }} />
            )}
            <div className="border-t border-slate-700 my-1" />
            <CtxItem label={`Delete ${many.length - blocked} item${many.length - blocked === 1 ? '' : 's'}`}
              onClick={() => handleDeleteMany(many)} danger disabled={blocked === many.length} />
          </div>
        )
      })()}
      {contextMenu && !contextMenu.many && (
        <div ref={contextMenuRef} className="fixed z-50 bg-slate-800 border border-slate-600 rounded shadow-2xl py-1 text-xs min-w-[140px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onMouseDown={e => e.stopPropagation()}>
          {contextMenu.entry.type === 'file' && (
            <CtxItem label="Open" onClick={() => { void handleOpenEntry(contextMenu.entry); setContextMenu(null) }} />
          )}
          {canPreviewHtml(contextMenu.entry) && (
            <CtxItem label="Preview HTML" onClick={() => { onPreviewHtml(contextMenu.entry); setContextMenu(null) }} />
          )}
          <CtxItem label="Rename" onClick={() => startRename(contextMenu.entry)} disabled={isProtected(contextMenu.entry)} />
          <CtxItem label="Copy to…" onClick={() => { setCopySource([contextMenu.entry]); setContextMenu(null) }} />
          <CtxItem label="Download" onClick={() => void handleDownload(contextMenu.entry)} />
          {onShare && !shareBook && contextMenu.entry.type === 'file' && (
            <CtxItem label="Share…" onClick={() => { onShare('file', contextMenu.entry.path); setContextMenu(null) }} />
          )}
          {contextMenu.entry.type === 'folder' && (
            <CtxItem label="Download as ZIP" onClick={() => void handleDownload(contextMenu.entry)} />
          )}
          <CtxItem label="Set as CWD" onClick={() => { if (contextMenu.entry.type === 'folder') { onCwdChange(contextMenu.entry.path) } setContextMenu(null) }}
            disabled={contextMenu.entry.type !== 'folder'} />
          <div className="border-t border-slate-700 my-1" />
          <CtxItem label="Delete" onClick={() => handleDelete(contextMenu.entry)} danger disabled={isProtected(contextMenu.entry)} />
        </div>
      )}

      {/* Dialogs */}
      {confirmConfig && (
        <ConfirmDialog message={confirmConfig.message}
          warning={confirmConfig.warning}
          checkboxLabel={confirmConfig.checkboxLabel}
          confirmLabel="Delete"
          onConfirm={confirmConfig.onConfirm}
          onCancel={() => setConfirmConfig(null)} />
      )}
      {showSaveDialog && (
        <SaveFileDialog fsId={activeFilesystemId}
          initialPath={currentPath}
          initialName={pendingUpload?.name ?? ''}
          title={pendingUpload?.isNewFile ? 'New file' : pendingUpload?.name ? `Save "${pendingUpload.name}"` : 'Save File'}
          refuseExistingFile={pendingUpload?.isNewFile === true}
          onSave={(p, n) => void handleSaveDialogSave(p, n)}
          onCancel={() => { setShowSaveDialog(false); setPendingUpload(null) }} />
      )}
      {copySource && (
        <CopyToDialog sourceFsId={activeFilesystemId}
          entries={copySource}
          hiddenPaths={hiddenPaths}
          onCopied={(fsId, path, written) => void handleCopied(fsId, path, written)}
          onCancel={() => setCopySource(null)} />
      )}
      {imagePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
          onClick={() => setImagePreview(null)}>
          <div className="relative max-w-3xl max-h-[90vh] flex flex-col items-center gap-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between w-full">
              <span className="text-slate-300 text-sm">{imagePreview.name}</span>
              <button onClick={() => setImagePreview(null)}
                title="Close preview" aria-label="Close preview"
                className="text-slate-400 hover:text-slate-200">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <img src={imagePreview.url} alt={imagePreview.name} className="max-h-[80vh] max-w-full object-contain rounded" />
          </div>
        </div>
      )}

      {/* Open a source dialog (local ZIP / local folder / from the web) */}
      {showOpenDialog && (
        <OpenResourceDialog
          onClose={() => setShowOpenDialog(false)}
          onOpenLocalZip={() => zipInputRef.current?.click()}
          onConnectFolder={() => void handleFolderOpen()}
          onOpenResourceUrl={url => onOpenResourceUrl?.(url)}
        />
      )}
    </div>
  )
}

function EntryIcon({ entry }: { entry: VFSEntry }) {
  if (entry.type === 'folder') {
    return (
      <svg className="w-4 h-4 text-amber-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
        <path d="M10 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2h-8l-2-2z" />
      </svg>
    )
  }
  const mime = entry.mimeType ?? guessMimeType(entry.name)
  if (isImageMime(mime)) {
    return (
      <svg className="w-4 h-4 text-purple-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    )
  }
  if (mime === 'text/x-python') {
    return (
      <svg className="w-4 h-4 text-sky-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    )
  }
  return (
    <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  )
}

function ToolbarBtn({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button title={title} onClick={onClick}
      className="p-1.5 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors">
      {children}
    </button>
  )
}

function CtxItem({ label, onClick, danger, disabled }: { label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button aria-disabled={disabled || undefined} onClick={disabled ? undefined : onClick}
      className={`w-full text-left px-3 py-1.5 transition-colors ${disabled ? 'text-slate-600 cursor-default' : danger ? 'text-red-400 hover:bg-red-900/30' : 'text-slate-300 hover:bg-slate-700'}`}>
      {label}
    </button>
  )
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}K`
  return `${(bytes / 1024 / 1024).toFixed(1)}M`
}
