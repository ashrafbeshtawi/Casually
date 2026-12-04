import type { Priority, TaskState } from '@/types'

export interface DoneProject {
  id: string
  title: string
  emoji: string | null
  priority: Priority
  updatedAt: string
}

export interface DoneTask {
  id: string
  title: string
  description: string | null
  emoji: string | null
  priority: Priority
  state: TaskState
  parentId: string
  updatedAt: string
  parent?: { id: string; title: string; emoji: string | null }
}

export interface AchievementGroup {
  id: string
  title: string
  emoji: string | null
  priority: Priority
  tasks: DoneTask[]
  latestDoneAt: string
}

/**
 * Builds the achievements list from the two list responses alone:
 * all DONE projects and all DONE subtasks (each carries its `parentId`).
 *
 * Every done project gets a group, even without done subtasks. Done subtasks
 * of a project that is not done are grouped under that project. Tasks inside a
 * group and the groups themselves are ordered by the most recent completion.
 */
export function groupAchievements(
  projects: DoneProject[],
  tasks: DoneTask[],
): AchievementGroup[] {
  const tasksByParent = new Map<string, DoneTask[]>()
  for (const task of tasks) {
    const siblings = tasksByParent.get(task.parentId)
    if (siblings) siblings.push(task)
    else tasksByParent.set(task.parentId, [task])
  }
  for (const siblings of tasksByParent.values()) {
    siblings.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  const groups: AchievementGroup[] = []

  const doneProjectIds = new Set<string>()
  for (const project of projects) {
    doneProjectIds.add(project.id)
    const projectTasks = tasksByParent.get(project.id) ?? []
    groups.push({
      id: project.id,
      title: project.title,
      emoji: project.emoji,
      priority: project.priority,
      tasks: projectTasks,
      latestDoneAt: projectTasks[0]?.updatedAt ?? project.updatedAt,
    })
  }

  for (const [parentId, parentTasks] of tasksByParent) {
    if (doneProjectIds.has(parentId)) continue
    const latest = parentTasks[0]
    groups.push({
      id: `group-${parentId}`,
      title: latest.parent?.title ?? 'Unknown',
      emoji: latest.parent?.emoji ?? null,
      priority: latest.priority,
      tasks: parentTasks,
      latestDoneAt: latest.updatedAt,
    })
  }

  return groups.sort((a, b) => b.latestDoneAt.localeCompare(a.latestDoneAt))
}
