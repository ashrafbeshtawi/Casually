import { describe, expect, it } from 'vitest'
import { groupAchievements, type DoneProject, type DoneTask } from './achievements'

function project(id: string, updatedAt: string, overrides: Partial<DoneProject> = {}): DoneProject {
  return { id, title: `Project ${id}`, emoji: null, priority: 'MEDIUM', updatedAt, ...overrides }
}

function task(
  id: string,
  parentId: string,
  updatedAt: string,
  overrides: Partial<DoneTask> = {},
): DoneTask {
  return {
    id,
    title: `Task ${id}`,
    description: null,
    emoji: null,
    priority: 'MEDIUM',
    state: 'DONE',
    parentId,
    updatedAt,
    parent: { id: parentId, title: `Project ${parentId}`, emoji: '📁' },
    ...overrides,
  }
}

describe('groupAchievements', () => {
  it('returns nothing when there is nothing done', () => {
    expect(groupAchievements([], [])).toEqual([])
  })

  it('puts done subtasks under their done project, newest first', () => {
    const groups = groupAchievements(
      [project('p1', '2026-01-10T00:00:00.000Z', { title: 'Move flat', emoji: '📦', priority: 'HIGH' })],
      [
        task('t1', 'p1', '2026-01-02T00:00:00.000Z'),
        task('t2', 'p1', '2026-01-05T00:00:00.000Z'),
      ],
    )

    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({
      id: 'p1',
      title: 'Move flat',
      emoji: '📦',
      priority: 'HIGH',
      latestDoneAt: '2026-01-05T00:00:00.000Z',
    })
    expect(groups[0].tasks.map((t) => t.id)).toEqual(['t2', 't1'])
  })

  it('keeps a done project without done subtasks, dated by the project itself', () => {
    const groups = groupAchievements([project('p1', '2026-01-10T00:00:00.000Z')], [])

    expect(groups).toEqual([
      expect.objectContaining({ id: 'p1', tasks: [], latestDoneAt: '2026-01-10T00:00:00.000Z' }),
    ])
  })

  it('groups done subtasks of a project that is not done under that project', () => {
    const groups = groupAchievements(
      [],
      [
        task('t1', 'p2', '2026-01-02T00:00:00.000Z', { priority: 'LOW' }),
        task('t2', 'p2', '2026-01-05T00:00:00.000Z', { priority: 'HIGHEST' }),
      ],
    )

    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({
      id: 'group-p2',
      title: 'Project p2',
      emoji: '📁',
      priority: 'HIGHEST',
      latestDoneAt: '2026-01-05T00:00:00.000Z',
    })
    expect(groups[0].tasks.map((t) => t.id)).toEqual(['t2', 't1'])
  })

  it('falls back to "Unknown" when a subtask comes without its parent', () => {
    const groups = groupAchievements(
      [],
      [task('t1', 'p2', '2026-01-02T00:00:00.000Z', { parent: undefined })],
    )

    expect(groups[0]).toMatchObject({ title: 'Unknown', emoji: null })
  })

  it('never lists a subtask twice when its project is done', () => {
    const groups = groupAchievements(
      [project('p1', '2026-01-10T00:00:00.000Z')],
      [task('t1', 'p1', '2026-01-02T00:00:00.000Z')],
    )

    expect(groups.map((g) => g.id)).toEqual(['p1'])
  })

  it('orders done and active projects together by their latest completion', () => {
    const groups = groupAchievements(
      [project('p1', '2026-03-01T00:00:00.000Z'), project('p3', '2026-01-01T00:00:00.000Z')],
      [
        task('t1', 'p1', '2026-01-03T00:00:00.000Z'),
        task('t2', 'p2', '2026-02-01T00:00:00.000Z'),
      ],
    )

    // p2 (active): 02-01, p1 (done): its newest subtask 01-03, p3 (done, empty): 01-01
    expect(groups.map((g) => g.id)).toEqual(['group-p2', 'p1', 'p3'])
  })
})
