import { describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@/generated/prisma/client'
import { getFlagshipTeamLeaderboard } from '@/server/ctfd/leaderboard'

describe('getFlagshipTeamLeaderboard', () => {
  it('excludes empty teams, includes solo players and 0-point teams, and resolves real names', async () => {
    const prisma = {
      cTFdTeam: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 2,
            name: 'Team Beta',
            members: [
              { userId: '21', user: { id: '21', username: 'babuaayush' } },
              { userId: '22', user: { id: '22', username: 'kranurag09' } },
            ],
            scoreboardRows: [{ rank: 2, score: 150 }],
          },
          {
            id: 1,
            name: 'Team Alpha',
            members: [
              { userId: '20', user: { id: '20', username: 'adi_bat' } },
            ],
            scoreboardRows: [{ rank: 1, score: 300 }],
          },
          {
            id: 3,
            name: 'Team Gamma',
            members: [
              { userId: '99', user: { id: '99', username: 'himanshu' } },
            ],
            scoreboardRows: [],
          },
          {
            id: 4,
            name: 'Empty Ghost Team',
            members: [],
            scoreboardRows: [{ rank: 3, score: 50 }],
          },
        ]),
      },
      flagshipRegistration: {
        findMany: vi.fn().mockResolvedValue([
          { ctfdUserId: '20', ctfdUsername: 'adi_bat', ctfdUsernameNormalized: 'adi_bat', fullName: 'Aditya Adep' },
          { ctfdUserId: '21', ctfdUsername: 'babuaayush', ctfdUsernameNormalized: 'babuaayush', fullName: 'Aayush Babu' },
          { ctfdUserId: '22', ctfdUsername: 'kranurag09', ctfdUsernameNormalized: 'kranurag09', fullName: 'Anurag Kumar' },
          { ctfdUserId: null, ctfdUsername: 'himanshu', ctfdUsernameNormalized: 'himanshu', fullName: 'Himanshu Sharma' },
          { ctfdUserId: '30', ctfdUsername: 'Z3RO', ctfdUsernameNormalized: 'z3ro', fullName: 'Aparna Singh' },
        ]),
      },
    } as unknown as PrismaClient

    const result = await getFlagshipTeamLeaderboard(prisma)

    expect(result).toEqual([
      {
        teamId: 1,
        teamName: 'Team Alpha',
        rank: 1,
        score: 300,
        memberNames: ['Aditya Adep'],
      },
      {
        teamId: 2,
        teamName: 'Team Beta',
        rank: 2,
        score: 150,
        memberNames: ['Aayush Babu', 'Anurag Kumar'],
      },
      {
        teamId: 3,
        teamName: 'Team Gamma',
        rank: 3,
        score: 0,
        memberNames: ['Himanshu Sharma'],
      },
      {
        teamId: 'solo-30',
        teamName: 'Z3RO',
        rank: 4,
        score: 0,
        memberNames: ['Aparna Singh'],
      },
    ])
  })
})
