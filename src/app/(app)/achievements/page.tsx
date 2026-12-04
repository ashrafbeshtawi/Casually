'use client'

import { useCallback, useEffect, useState } from 'react'
import { PRIORITY_COLORS } from '@/types'
import { TaskCard } from '@/components/task-card'
import {
  groupAchievements,
  type AchievementGroup,
  type DoneProject,
  type DoneTask,
} from '@/lib/achievements'
import { Trophy, ChevronRight, ChevronDown, Loader2 } from 'lucide-react'

export default function AchievementsPage() {
  const [groups, setGroups] = useState<AchievementGroup[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Track expanded projects (empty set = all collapsed by default)
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set())

  const fetchData = useCallback(async () => {
    try {
      const [projectsRes, tasksRes] = await Promise.all([
        fetch('/api/tasks/long?state=DONE'),
        fetch('/api/tasks/short?state=DONE'),
      ])

      if (!projectsRes.ok || !tasksRes.ok) throw new Error('Failed to fetch')

      const projects: DoneProject[] = await projectsRes.json()
      const tasks: DoneTask[] = await tasksRes.json()

      // The done subtasks carry their parentId, so the two lists are enough for
      // done and active projects alike: no request per project.
      setGroups(groupAchievements(projects, tasks))

      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="text-muted-foreground h-6 w-6 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Achievements</h1>
          <p className="text-muted-foreground text-sm">All your completed tasks in one place.</p>
        </div>
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <p className="text-destructive text-sm">{error}</p>
        </div>
      </div>
    )
  }

  const hasAnyItems = groups.length > 0

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Achievements</h1>
        <p className="text-muted-foreground text-sm">
          All your completed tasks in one place.
        </p>
      </div>

      {!hasAnyItems ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <Trophy className="text-muted-foreground mb-3 h-10 w-10" />
          <p className="text-muted-foreground text-sm">
            No completed tasks yet. Start checking things off!
          </p>
        </div>
      ) : (
        <>
          {/* All project groups — both done projects and active projects with done tasks.
              Ordered by the most recently DONE subtask (descending); projects without DONE
              children fall back to the project's own updatedAt. */}
          <div className="space-y-3">
            {groups.map((group) => {
              const borderColor = PRIORITY_COLORS[group.priority]
              const isExpanded = expandedProjects.has(group.id)

              return (
                <div
                  key={group.id}
                  className="bg-card text-card-foreground rounded-lg border shadow-sm border-l-[3px]"
                  style={{ borderLeftColor: borderColor }}
                >
                  {/* Project header — clickable to toggle */}
                  <div
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none"
                    onClick={() => {
                      setExpandedProjects((prev) => {
                        const next = new Set(prev)
                        if (next.has(group.id)) next.delete(group.id)
                        else next.add(group.id)
                        return next
                      })
                    }}
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    {group.emoji && (
                      <span className="shrink-0 text-sm">{group.emoji}</span>
                    )}
                    <span className="truncate text-sm font-medium">
                      {group.title}
                    </span>
                    {group.tasks.length > 0 && (
                      <span className="text-muted-foreground text-xs">
                        ({group.tasks.length} done)
                      </span>
                    )}
                  </div>

                  {/* Done subtasks — only when expanded */}
                  {isExpanded && group.tasks.length > 0 && (
                    <div className="border-t px-2 py-1.5 space-y-0.5">
                      {group.tasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          id={task.id}
                          title={task.title}
                          description={task.description}
                          emoji={task.emoji}
                          priority={task.priority}
                          state={task.state}
                          variant="compact"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
