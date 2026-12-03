import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

const findFirst = vi.fn()

vi.mock("@/lib/api-token", () => ({
  getAuthUserId: vi.fn().mockResolvedValue("user-1"),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    longRunningTask: {
      findFirst: (...args: unknown[]) => findFirst(...args),
    },
  },
}))
vi.mock("@/lib/subtask-counts", () => ({
  fetchSubtaskCounts: vi.fn().mockResolvedValue(() => ({ ACTIVE: 1 })),
}))

const { GET } = await import("@/app/api/tasks/long/[id]/route")

const get = (query = "") =>
  GET(new NextRequest(`http://localhost:3000/api/tasks/long/p1${query}`), {
    params: Promise.resolve({ id: "p1" }),
  })

describe("GET /api/tasks/long/[id]", () => {
  beforeEach(() => {
    findFirst.mockReset()
  })

  it("loads each subtask's blocker with the project", async () => {
    const blocker = { id: "s0", title: "Buy paint", emoji: "🎨" }
    findFirst.mockResolvedValueOnce({
      id: "p1",
      title: "Paint the fence",
      blockedBy: null,
      children: [{ id: "s1", title: "Paint", state: "BLOCKED", blockedById: "s0", blockedBy: blocker }],
    })

    const res = await get("?limit=10&offset=5")
    expect(res.status).toBe(200)

    const query = findFirst.mock.calls[0][0]
    expect(query.where).toEqual({ id: "p1", userId: "user-1" })
    expect(query.include.children).toMatchObject({
      take: 10,
      skip: 5,
      include: { blockedBy: { select: { id: true, title: true, emoji: true } } },
    })
    expect(query.include.blockedBy).toEqual({ select: { id: true, title: true, emoji: true } })

    const body = await res.json()
    expect(body.children[0].blockedBy).toEqual(blocker)
    expect(body.subtaskCounts).toEqual({ ACTIVE: 1 })
  })

  it("returns 404 for a project of another user", async () => {
    findFirst.mockResolvedValueOnce(null)
    const res = await get()
    expect(res.status).toBe(404)
  })
})
