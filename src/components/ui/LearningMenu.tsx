import { useEffect, useState, type RefObject } from 'react'
import { fetchTutorialCatalog, groupTutorials, type LearningTutorial } from '../../utils/tutorialCatalog'
import { useMenuMaxHeight } from './useMenuMaxHeight'

export type { LearningTutorial }

interface Props {
  menuRef: RefObject<HTMLDivElement>
  isOpen: boolean
  onToggleOpen: () => void
  onOpenTutorial: (tutorial: LearningTutorial) => void
  /** Teachers: start a new learning book (Teacher Tools' New learning book). */
  onMakeBook?: () => void
}

export function LearningMenu({ menuRef, isOpen, onToggleOpen, onOpenTutorial, onMakeBook }: Props) {
  const [tutorials, setTutorials] = useState<LearningTutorial[]>([])
  const [loadError, setLoadError] = useState('')
  // Every group starts folded; what was opened stays open while the page lives
  // (the menu stays mounted when closed).
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set())
  const toggleGroup = (name: string) => setExpandedGroups(previous => {
    const next = new Set(previous)
    if (next.has(name)) next.delete(name)
    else next.add(name)
    return next
  })
  const { panelRef, panelStyle, panelClass } = useMenuMaxHeight(isOpen)

  useEffect(() => {
    const controller = new AbortController()
    const loadCatalog = async () => {
      try {
        setTutorials(await fetchTutorialCatalog(controller.signal))
        setLoadError('')
      } catch (error) {
        if (controller.signal.aborted) return
        setLoadError(error instanceof Error ? error.message : String(error))
      }
    }
    void loadCatalog()
    return () => controller.abort()
  }, [])

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={onToggleOpen}
        aria-haspopup="true"
        aria-expanded={isOpen ? 'true' : 'false'}
        className={`flex items-center gap-2 rounded border px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-400 ${isOpen ? 'border-emerald-500/70' : 'border-slate-600'}`}
        title="Open a learning tutorial"
      >
        <svg className="h-4 w-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5s3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18s-3.332.477-4.5 1.253" />
        </svg>
        Learning
      </button>

      {isOpen && (
        <div ref={panelRef} style={panelStyle}
          className={`absolute right-0 z-30 mt-2 w-80 rounded-lg border border-slate-600 bg-slate-800 p-2 shadow-2xl ${panelClass}`}>
          {onMakeBook && (
            <>
              <button
                type="button"
                onClick={onMakeBook}
                className="group flex w-full items-start gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-slate-900/70"
                title="Write your own learning book in Teacher Tools"
              >
                <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded bg-sky-500/10 text-sky-300">
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-200 group-hover:text-sky-300">Make a learning book…</span>
                  <span className="block text-[11px] leading-snug text-slate-500">For teachers: exercises, tests and guides of your own.</span>
                </span>
              </button>
              <div className="mx-2 my-2 border-t border-slate-700" />
            </>
          )}
          <div className="px-2 pb-2 text-[11px] uppercase tracking-wider text-slate-500">Learning tutorials</div>
          {loadError ? (
            <div className="rounded-md border border-red-500/30 bg-red-950/20 px-3 py-2 text-xs text-red-200">
              Could not load the tutorial list: {loadError}
            </div>
          ) : tutorials.length === 0 ? (
            <div className="px-2 py-3 text-xs text-slate-500">Loading tutorials…</div>
          ) : (
            <div className="space-y-1">
              {groupTutorials(tutorials).map(group => {
                const expanded = expandedGroups.has(group.name)
                return (
                  <div key={group.name}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.name)}
                      aria-expanded={expanded ? 'true' : 'false'}
                      className="group flex w-full items-center gap-2 rounded-md px-2 py-2 text-left transition-colors hover:bg-slate-900/70"
                    >
                      <svg className={`h-3.5 w-3.5 flex-shrink-0 text-slate-400 transition-transform ${expanded ? 'rotate-90' : ''}`}
                        fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                      </svg>
                      <span className="flex-1 text-sm font-semibold text-slate-200 group-hover:text-emerald-300">{group.name}</span>
                      <span className="text-[11px] text-slate-500">{group.tutorials.length}</span>
                    </button>
                    {expanded && (
                      <div className="ml-4 space-y-0.5 border-l border-slate-700 pl-2">
                        {group.tutorials.map(tutorial => (
                          <button
                            key={tutorial.book ?? tutorial.github}
                            type="button"
                            onClick={() => onOpenTutorial(tutorial)}
                            className="group flex w-full items-start gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-slate-900/70"
                            title={`Open ${tutorial.name}`}
                          >
                            <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded bg-emerald-500/10 text-emerald-300">
                              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5s3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18s-3.332.477-4.5 1.253" />
                              </svg>
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-slate-200 group-hover:text-emerald-300">{tutorial.name}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
