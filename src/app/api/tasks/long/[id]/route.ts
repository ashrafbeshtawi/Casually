import { NextRequest, NextResponse } from "next/server"
import { getAuthUserId } from "@/lib/api-token"
import { prisma } from "@/lib/prisma"
import { fetchSubtaskCounts } from "@/lib/subtask-counts"

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, context: RouteContext) {
  const userId = await getAuthUserId(request)
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await context.params
  const { searchParams } = request.nextUrl
  const take = Math.max(0, Number(searchParams.get("limit"))) || undefined
  const skip = Math.max(0, Number(searchParams.get("offset"))) || undefined

  const task = await prisma.longRunningTask.findFirst({
    where: { id, userId: userId },
    include: {
      children: {
        orderBy: [{ order: "asc" }, { id: "asc" }],
        take,
        skip,
        include: { blockedBy: { select: { id: true, title: true, emoji: true } } },
      },
      blockedBy: { select: { id: true, title: true, emoji: true } },
    },
  })

  if (!task) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const counts = await fetchSubtaskCounts([id])
  return NextResponse.json({ ...task, subtaskCounts: counts(id) })
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const userId = await getAuthUserId(request)
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await context.params
  const existing = await prisma.longRunningTask.findFirst({
    where: { id, userId: userId },
  })

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const body = await request.json()
  const { title, description, emoji, priority, order, collapsed } = body

  if (priority) {
    const valid = ["HIGHEST", "HIGH", "MEDIUM", "LOW", "LOWEST"]
    if (!valid.includes(priority)) {
      return NextResponse.json({ error: "Invalid priority" }, { status: 400 })
    }
  }

  const data: Record<string, unknown> = {}
  if (title !== undefined) {
    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Title cannot be empty" }, { status: 400 })
    }
    data.title = title.trim()
  }
  if (description !== undefined) data.description = description?.trim() || null
  if (emoji !== undefined) data.emoji = emoji?.trim() || null
  if (priority !== undefined) data.priority = priority
  if (order !== undefined) data.order = order
  if (collapsed !== undefined) data.collapsed = collapsed

  const task = await prisma.longRunningTask.update({ where: { id }, data })
  return NextResponse.json(task)
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const userId = await getAuthUserId(request)
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await context.params
  const PROTECTED_TITLES = ["One-Off Tasks", "Routines"]

  const existing = await prisma.longRunningTask.findFirst({
    where: { id, userId: userId },
  })

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  if (PROTECTED_TITLES.includes(existing.title)) {
    return NextResponse.json(
      { error: "Cannot delete this task" },
      { status: 403 }
    )
  }

  // Clear blockedById references pointing to this task
  await prisma.longRunningTask.updateMany({
    where: { blockedById: id },
    data: { blockedById: null },
  })

  await prisma.longRunningTask.delete({ where: { id } })
  return NextResponse.json({ success: true })
}
