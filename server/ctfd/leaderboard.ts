import type { PrismaClient } from '@/generated/prisma/client'

export interface FlagshipLeaderboardEntry {
  teamId: number | string
  teamName: string
  rank: number
  score: number
  memberNames: string[]
}

/**
 * Loads synced CTFd teams (excluding empty teams with 0 members) and their
 * latest scoreboard scores, resolving each member's real name from
 * `flagship_registrations`. Provisioned solo players not yet in a team are
 * also included with 0 points.
 */
export async function getFlagshipTeamLeaderboard(
  prisma: PrismaClient
): Promise<FlagshipLeaderboardEntry[]> {
  const [teams, registrations] = await Promise.all([
    prisma.cTFdTeam.findMany({
      include: {
        members: {
          include: {
            user: {
              select: { id: true, username: true },
            },
          },
        },
        scoreboardRows: {
          orderBy: { fetchedAt: 'desc' },
          take: 1,
        },
      },
    }),
    prisma.flagshipRegistration.findMany({
      where: { status: 'REGISTERED' },
      select: {
        ctfdUserId: true,
        ctfdUsername: true,
        ctfdUsernameNormalized: true,
        fullName: true,
      },
    }),
  ])

  const nameByUserId = new Map<string, string>()
  const nameByUsername = new Map<string, string>()
  for (const reg of registrations) {
    if (reg.ctfdUserId) {
      nameByUserId.set(reg.ctfdUserId, reg.fullName)
    }
    nameByUsername.set(reg.ctfdUsernameNormalized, reg.fullName)
  }

  const teamedUserIds = new Set<string>()
  const rows = teams
    .filter((team) => team.members.length > 0)
    .map((team) => {
      const latestScore = team.scoreboardRows[0] ?? null
      const memberNames = team.members
        .map((member) => {
          teamedUserIds.add(member.userId)
          const fromId = nameByUserId.get(member.userId)
          if (fromId) return fromId
          const username = member.user?.username?.trim().toLowerCase()
          return username ? nameByUsername.get(username) ?? member.user?.username ?? null : null
        })
        .filter((name): name is string => Boolean(name))

      return {
        teamId: team.id as number | string,
        teamName: team.name,
        rank: latestScore?.rank ?? Number.MAX_SAFE_INTEGER,
        score: latestScore?.score ?? 0,
        memberNames: [...new Set(memberNames)],
      }
    })

  for (const reg of registrations) {
    if (!reg.ctfdUserId || teamedUserIds.has(reg.ctfdUserId)) continue
    rows.push({
      teamId: `solo-${reg.ctfdUserId}`,
      teamName: reg.ctfdUsername,
      rank: Number.MAX_SAFE_INTEGER,
      score: 0,
      memberNames: [reg.fullName],
    })
  }

  rows.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank
    if (a.score !== b.score) return b.score - a.score
    return a.teamName.localeCompare(b.teamName)
  })

  return rows.map((row, index) => ({
    teamId: row.teamId,
    teamName: row.teamName,
    rank: row.rank === Number.MAX_SAFE_INTEGER ? index + 1 : row.rank,
    score: row.score,
    memberNames: row.memberNames,
  }))
}
