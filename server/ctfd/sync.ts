import type { PrismaClient } from '@/generated/prisma/client'
import { CTFdRequestError, getCTFdPublicJson } from '@/server/ctfd/client'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function readId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > 2_147_483_647) {
    throw new CTFdRequestError('CTFd returned an invalid identifier or position.')
  }
  return value
}

function readName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new CTFdRequestError('CTFd returned an invalid team name.')
  }
  return value
}

async function fetchJson(path: string) {
  const response = await getCTFdPublicJson(path)
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok || !isRecord(body) || body.success !== true) {
    throw new CTFdRequestError('CTFd returned an invalid public response.', response.status)
  }
  return body
}

function readList(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new CTFdRequestError('CTFd returned an invalid list.')
  return value
}

async function fetchTeamIds() {
  const ids = new Set<number>()
  let pages = 1
  for (let page = 1; page <= pages; page += 1) {
    const body = await fetchJson(page === 1 ? '/api/v1/teams' : `/api/v1/teams?page=${page}`)
    if (page === 1 && isRecord(body.meta) && body.meta.pagination !== undefined) {
      const pagination = body.meta.pagination
      if (!isRecord(pagination)) throw new CTFdRequestError('CTFd returned invalid team pagination.')
      pages = pagination.pages === 0 ? 1 : readId(pagination.pages)
    }
    for (const item of readList(body.data)) {
      if (!isRecord(item)) throw new CTFdRequestError('CTFd returned an invalid team.')
      ids.add(readId(item.id))
    }
  }
  return [...ids]
}

async function fetchTeamDetail(teamId: number) {
  const { data } = await fetchJson(`/api/v1/teams/${teamId}`)
  if (!isRecord(data) || data.id !== teamId) {
    throw new CTFdRequestError('CTFd returned invalid team details.')
  }
  return {
    id: teamId,
    name: readName(data.name),
    captainUserId: data.captain_id === null ? null : String(readId(data.captain_id)),
    memberIds: [...new Set(readList(data.members).map((id) => String(readId(id))))],
  }
}

async function fetchScoreboard() {
  const { data } = await fetchJson('/api/v1/scoreboard')
  const entries = new Map<number, { teamId: number; rank: number; score: number }>()
  for (const item of readList(data)) {
    if (!isRecord(item) || typeof item.account_type !== 'string') {
      throw new CTFdRequestError('CTFd returned an invalid scoreboard entry.')
    }
    if (item.account_type !== 'team') continue
    const teamId = readId(item.account_id)
    if (typeof item.score !== 'number' || !Number.isFinite(item.score) || entries.has(teamId)) {
      throw new CTFdRequestError('CTFd returned an invalid team score.')
    }
    entries.set(teamId, { teamId, rank: readId(item.pos), score: item.score })
  }
  return entries
}

export async function syncCTFdTeamsAndScoreboard(prisma: PrismaClient, now = new Date()) {
  const [teamIds, scoreboard] = await Promise.all([fetchTeamIds(), fetchScoreboard()])
  const details: Awaited<ReturnType<typeof fetchTeamDetail>>[] = []
  const detailConcurrency = 16
  for (let i = 0; i < teamIds.length; i += detailConcurrency) {
    details.push(...await Promise.all(teamIds.slice(i, i + detailConcurrency).map(fetchTeamDetail)))
  }

  return prisma.$transaction(async (tx) => {
    const registrations = await tx.flagshipRegistration.findMany({
      where: { status: 'REGISTERED', ctfdUserId: { not: null } },
      select: { ctfdUserId: true, ctfdUsername: true },
    })
    const recognisedUsers = new Map(registrations.map((row) => [row.ctfdUserId, row.ctfdUsername]))
    const userIds = new Set<string>()
    const teams = []
    const memberships = []
    const scores = []

    for (const { id, name, captainUserId, memberIds } of details) {
      if (captainUserId === null || !recognisedUsers.has(captainUserId)) continue

      teams.push({ id, name, captainUserId, lastSyncedAt: now })
      userIds.add(captainUserId)
      for (const userId of memberIds) {
        if (!recognisedUsers.has(userId)) continue
        userIds.add(userId)
        memberships.push({ teamId: id, userId, isCaptain: userId === captainUserId, lastSyncedAt: now })
      }
      const score = scoreboard.get(id)
      if (score) scores.push({ ...score, fetchedAt: now })
    }

    // These tables serve the latest successful view. Team deletion also clears membership and score rows.
    await tx.cTFdTeam.deleteMany()
    await tx.cTFdUser.deleteMany()
    if (userIds.size) {
      await tx.cTFdUser.createMany({
        data: [...userIds].map((id) => ({ id, username: recognisedUsers.get(id), lastSyncedAt: now })),
      })
    }
    if (teams.length) await tx.cTFdTeam.createMany({ data: teams })
    if (memberships.length) await tx.cTFdTeamMember.createMany({ data: memberships })
    if (scores.length) await tx.cTFdScoreboardEntry.createMany({ data: scores })

    return {
      syncedAt: now.toISOString(),
      recognisedTeams: teams.length,
      recognisedMembers: memberships.length,
      scoreboardEntries: scores.length,
    }
  }, { isolationLevel: 'Serializable', maxWait: 10_000 })
}
