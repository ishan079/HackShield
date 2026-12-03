import type { PrismaClient } from '@/generated/prisma/client'
import { CTFdRequestError, getCTFdPublicJson } from '@/server/ctfd/client'

interface CTFdTeamListItem {
  id: number
  name: string
  captain_id: number | null
}

interface CTFdTeamDetail extends CTFdTeamListItem {
  members: number[]
}

interface CTFdScoreboardMember {
  id: number
  name: string
}

interface CTFdScoreboardEntry {
  pos: number
  account_id: number
  account_type: string
  name: string
  score: number
  members: CTFdScoreboardMember[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const body = await response.json().catch(() => null)
  if (!response.ok || !isRecord(body) || body.success !== true) {
    throw new CTFdRequestError('CTFd returned an invalid public response.', response.status)
  }
  return body
}

function parseTeams(body: Record<string, unknown>): CTFdTeamListItem[] {
  if (!Array.isArray(body.data)) throw new CTFdRequestError('CTFd teams response is missing data.')
  return body.data.flatMap((item) => {
    if (!isRecord(item)) return []
    const id = asNumber(item.id)
    const name = asString(item.name)
    const captainId = item.captain_id === null ? null : asNumber(item.captain_id)
    return id !== null && name && (item.captain_id === null || captainId !== null)
      ? [{ id, name, captain_id: captainId }]
      : []
  })
}

function parseTeamDetail(body: Record<string, unknown>): CTFdTeamDetail {
  if (!isRecord(body.data)) throw new CTFdRequestError('CTFd team detail response is missing data.')
  const id = asNumber(body.data.id)
  const name = asString(body.data.name)
  const captainId = body.data.captain_id === null ? null : asNumber(body.data.captain_id)
  const members = Array.isArray(body.data.members)
    ? body.data.members.map(asNumber).filter((id): id is number => id !== null)
    : null
  if (id === null || !name || (body.data.captain_id !== null && captainId === null) || !members) {
    throw new CTFdRequestError('CTFd team detail has an invalid shape.')
  }
  return { id, name, captain_id: captainId, members }
}

function parseScoreboard(body: Record<string, unknown>): CTFdScoreboardEntry[] {
  if (!Array.isArray(body.data)) throw new CTFdRequestError('CTFd scoreboard response is missing data.')
  return body.data.flatMap((item) => {
    if (!isRecord(item) || item.account_type !== 'team') return []
    const position = asNumber(item.pos)
    const teamId = asNumber(item.account_id)
    const name = asString(item.name)
    const score = asNumber(item.score)
    const members = Array.isArray(item.members)
      ? item.members.flatMap((member) => {
        if (!isRecord(member)) return []
        const id = asNumber(member.id)
        const memberName = asString(member.name)
        return id !== null && memberName ? [{ id, name: memberName }] : []
      })
      : []
    return position !== null && teamId !== null && name && score !== null
      ? [{ pos: position, account_id: teamId, account_type: 'team', name, score, members }]
      : []
  })
}

async function fetchTeams(): Promise<CTFdTeamListItem[]> {
  const first = await readJson(await getCTFdPublicJson('/api/v1/teams'))
  const teams = parseTeams(first)
  const pagination = isRecord(first.meta) && isRecord(first.meta.pagination) ? first.meta.pagination : null
  const pages = pagination ? asNumber(pagination.pages) ?? 1 : 1

  for (let page = 2; page <= pages; page += 1) {
    teams.push(...parseTeams(await readJson(await getCTFdPublicJson(`/api/v1/teams?page=${page}`))))
  }
  return teams
}

async function fetchTeamDetail(teamId: number): Promise<CTFdTeamDetail> {
  return parseTeamDetail(await readJson(await getCTFdPublicJson(`/api/v1/teams/${teamId}`)))
}

export async function syncCTFdTeamsAndScoreboard(prisma: PrismaClient, now = new Date()): Promise<{
  teams: number
  members: number
  scoreboardEntries: number
}> {
  const [teams, scoreboardResponse] = await Promise.all([
    fetchTeams(),
    getCTFdPublicJson('/api/v1/scoreboard').then(readJson),
  ])
  const scoreboard = parseScoreboard(scoreboardResponse)
  const details = await Promise.all(teams.map((team) => fetchTeamDetail(team.id)))
  const scoreboardByTeam = new Map(scoreboard.map((entry) => [entry.account_id, entry]))
  const userNames = new Map<string, string>()
  for (const entry of scoreboard) {
    for (const member of entry.members) userNames.set(String(member.id), member.name)
  }

  await prisma.$transaction(async (tx) => {
    for (const team of details) {
      const memberIds = new Set(team.members.map(String))
      if (team.captain_id !== null) memberIds.add(String(team.captain_id))

      for (const userId of memberIds) {
        await tx.cTFdUser.upsert({
          where: { id: userId },
          create: { id: userId, username: userNames.get(userId), lastSyncedAt: now },
          update: { username: userNames.get(userId), lastSyncedAt: now },
        })
      }

      await tx.cTFdTeam.upsert({
        where: { id: team.id },
        create: { id: team.id, name: team.name, captainUserId: team.captain_id === null ? null : String(team.captain_id), lastSyncedAt: now },
        update: { name: team.name, captainUserId: team.captain_id === null ? null : String(team.captain_id), lastSyncedAt: now },
      })

      await tx.cTFdTeamMember.deleteMany({
        where: { teamId: team.id, ...(memberIds.size ? { userId: { notIn: [...memberIds] } } : {}) },
      })
      for (const userId of memberIds) {
        await tx.cTFdTeamMember.upsert({
          where: { teamId_userId: { teamId: team.id, userId } },
          create: { teamId: team.id, userId, isCaptain: userId === String(team.captain_id), lastSyncedAt: now },
          update: { isCaptain: userId === String(team.captain_id), lastSyncedAt: now },
        })
      }
    }

    await tx.cTFdScoreboardEntry.createMany({
      data: scoreboard.map((entry) => ({ fetchedAt: now, teamId: entry.account_id, rank: entry.pos, score: entry.score })),
    })
  })

  return {
    teams: details.length,
    members: details.reduce((total, team) => total + new Set(team.members).size, 0),
    scoreboardEntries: scoreboardByTeam.size,
  }
}
