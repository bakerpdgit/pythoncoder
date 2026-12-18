import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { groupTutorials, isTutorialCatalog, UNGROUPED_TUTORIALS } from '../../utils/tutorialCatalog'
import { LearningMenu } from './LearningMenu'

const tracingEntry = {
  name: 'Tracing',
  github: 'https://github.com/bakerpdgit/pythoncoder',
  book: 'https://raw.githubusercontent.com/bakerpdgit/pythoncoder/HEAD/Tracing/book.json',
  mode: 'trace' as const,
  group: 'Feature Demos',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LearningMenu', () => {
  it('accepts nested books with a preferred run mode and rejects invalid modes', () => {
    expect(isTutorialCatalog([tracingEntry])).toBe(true)
    expect(isTutorialCatalog([{ ...tracingEntry, mode: 'turbo' }])).toBe(false)
  })

  it('passes the Tracing book and Trace preference when selected', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [tracingEntry],
    }))
    const onOpenTutorial = vi.fn()

    render(
      <LearningMenu
        menuRef={createRef<HTMLDivElement>()}
        isOpen
        onToggleOpen={() => undefined}
        onOpenTutorial={onOpenTutorial}
      />,
    )

    // Groups start folded: the book is reached through its group.
    await waitFor(() => expect(screen.getByRole('button', { name: /Feature Demos/i })).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Tracing/i })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Feature Demos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Tracing/i }))
    expect(onOpenTutorial).toHaveBeenCalledWith(tracingEntry)
  })

  it('groups the catalog in order of first appearance, ungrouped books last', () => {
    const book = (name: string, group?: string) => ({ name, github: `https://github.com/x/${name}`, group })
    const groups = groupTutorials([book('a', 'Tutorials'), book('b'), book('c', 'Demos'), book('d', 'Tutorials')])
    expect(groups.map(g => [g.name, g.tutorials.map(t => t.name)])).toEqual([
      ['Tutorials', ['a', 'd']], ['Demos', ['c']], [UNGROUPED_TUTORIALS, ['b']],
    ])
    expect(isTutorialCatalog([book('a', 'Tutorials')])).toBe(true)
    expect(isTutorialCatalog([{ ...book('a'), group: 3 }])).toBe(false)
  })

  it('puts Make a learning book first', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [tracingEntry] }))
    render(
      <LearningMenu menuRef={createRef<HTMLDivElement>()} isOpen onToggleOpen={() => undefined}
        onOpenTutorial={() => undefined} onMakeBook={() => undefined} />,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /Feature Demos/i })).toBeTruthy())
    // [0] is the Learning button itself.
    expect(screen.getAllByRole('button')[1].textContent).toMatch(/Make a learning book/)
  })

  it('every shipped catalog entry has a group', () => {
    const shipped = JSON.parse(readFileSync(resolve(__dirname, '../../../public/learning-tutorials.json'), 'utf8'))
    expect(isTutorialCatalog(shipped)).toBe(true)
    expect(shipped.filter((e: { group?: string }) => !e.group)).toEqual([])
  })
})
