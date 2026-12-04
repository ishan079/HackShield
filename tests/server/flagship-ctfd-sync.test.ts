import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@/generated/prisma/client'
import { POST } from '@/app/api/v1/internal/ctf/flagship/sync/route'
import { syncCTFdTeamsAndScoreboard } from '@/server/ctfd/sync'
import { resetProvisioningRateLimitForTests } from '@/server/security/provisioning-rate-limit'

const { tx, transaction } = vi.hoisted(() => {
  const tx = {
    flagshipRegistration: { findMany: vi.fn() },
    cTFdUser: { createMany: vi.fn(), deleteMany: vi.fn() },
    cTFdTeam: { createMany: vi.fn(), deleteMany: vi.fn() },
    cTFdTeamMember: { createMany: vi.fn() },
    cTFdScoreboardEntry: { createMany: vi.fn() },
  }
  return { tx, transaction: vi.fn(async (run: (client: typeof tx) => Promise<unknown>) => run(tx)) }
})
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ $transaction: transaction }) }))

const prisma = { $transaction: transaction } as unknown as PrismaClient
const now = new Date('2026-12-04T12:00:00Z')

function request(authorization?: string) {
  return new Request('http://localhost/api/v1/internal/ctf/flagship/sync', {
    method: 'POST', headers: authorization ? { authorization } : {},
  })
}

function mockCTFd(responses: Record<string, unknown>) {
  const fetchMock = vi.fn(async (url: string, _options?: RequestInit) => {
    const { pathname, search } = new URL(url)
    const path = pathname + search
    if (!(path in responses)) return Response.json({ success: false }, { status: 502 })
    return Response.json({ success: true, data: responses[path] })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('flagship CTFd sync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetProvisioningRateLimitForTests()
    vi.stubEnv('CRON_SECRET', 'test-cron-secret')
    vi.stubEnv('FLAGSHIP_PROVISIONING_TOKEN', 'test-provision-token')
    vi.stubEnv('CTFD_API_TOKEN', '')
    tx.flagshipRegistration.findMany.mockResolvedValue([])
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it.each([undefined, 'Bearer wrong', 'Bearer test-provision-token', 'test-cron-secret'])(
    'rejects absent or invalid bearer auth (%s)',
    async (authorization) => {
      expect((await POST(request(authorization))).status).toBe(401)
      expect(transaction).not.toHaveBeenCalled()
    }
  )

  it('returns the same unauthorized response when CRON_SECRET is unset', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await POST(request('Bearer test-cron-secret'))).status).toBe(401)
    expect(transaction).not.toHaveBeenCalled()
  })

  it('accepts the cron secret and successfully clears stale data on an empty sync', async () => {
    const fetchMock = mockCTFd({ '/api/v1/teams': [], '/api/v1/scoreboard': [] })
    const response = await POST(request('Bearer test-cron-secret'))
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: { syncedAt: expect.any(String), recognisedTeams: 0, recognisedMembers: 0, scoreboardEntries: 0 },
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    for (const [, options] of fetchMock.mock.calls) {
      expect(new Headers(options?.headers).has('Authorization')).toBe(false)
    }
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable', maxWait: 10_000,
    })
    expect(tx.cTFdTeam.deleteMany).toHaveBeenCalledOnce()
    expect(tx.cTFdUser.deleteMany).toHaveBeenCalledOnce()
    expect(tx.cTFdTeam.createMany).not.toHaveBeenCalled()
  })

  it('replaces the snapshot with only recognised captains, memberships and original scores', async () => {
    tx.flagshipRegistration.findMany.mockResolvedValue([
      { ctfdUserId: '5', ctfdUsername: 'captain' },
      { ctfdUserId: '6', ctfdUsername: 'member' },
      { ctfdUserId: '8', ctfdUsername: 'stray' },
    ])
    mockCTFd({
      '/api/v1/teams': [{ id: 11 }, { id: 22 }],
      '/api/v1/teams/11': { id: 11, name: 'Recognised', captain_id: 5, members: [5, 6, 6, 7] },
      '/api/v1/teams/22': { id: 22, name: 'Organisers', captain_id: 99, members: [99, 8] },
      '/api/v1/scoreboard': [
        { account_id: 22, account_type: 'team', pos: 1, score: 999 },
        { account_id: 11, account_type: 'team', pos: 2, score: 450, members: [{ id: 8, name: 'stale' }] },
      ],
    })

    await expect(syncCTFdTeamsAndScoreboard(prisma, now)).resolves.toEqual({
      syncedAt: now.toISOString(), recognisedTeams: 1, recognisedMembers: 2, scoreboardEntries: 1,
    })
    expect(tx.flagshipRegistration.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: 'REGISTERED', ctfdUserId: { not: null } },
    }))
    expect(tx.cTFdUser.createMany).toHaveBeenCalledWith({ data: [
      { id: '5', username: 'captain', lastSyncedAt: now },
      { id: '6', username: 'member', lastSyncedAt: now },
    ] })
    expect(tx.cTFdTeam.createMany).toHaveBeenCalledWith({
      data: [{ id: 11, name: 'Recognised', captainUserId: '5', lastSyncedAt: now }],
    })
    expect(tx.cTFdTeamMember.createMany).toHaveBeenCalledWith({ data: [
      { teamId: 11, userId: '5', isCaptain: true, lastSyncedAt: now },
      { teamId: 11, userId: '6', isCaptain: false, lastSyncedAt: now },
    ] })
    expect(tx.cTFdScoreboardEntry.createMany).toHaveBeenCalledWith({
      data: [{ teamId: 11, rank: 2, score: 450, fetchedAt: now }],
    })
  })

  it('logs the database error code without exposing the underlying connection error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockCTFd({ '/api/v1/teams': [], '/api/v1/scoreboard': [] })
    transaction.mockRejectedValueOnce(Object.assign(new Error('Sensitive database details'), { code: 'P2022' }))

    const response = await POST(request('Bearer test-cron-secret'))
    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain('Sensitive database details')
    expect(log).toHaveBeenCalledExactlyOnceWith('Flagship CTFd synchronization failed.', {
      stage: 'database_or_unexpected',
      prismaCode: 'P2022',
    })
  })

  it('identifies a transaction-start timeout in the server log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockCTFd({ '/api/v1/teams': [], '/api/v1/scoreboard': [] })
    transaction.mockRejectedValueOnce(Object.assign(
      new Error('Transaction API error: Unable to start a transaction in the given time.'),
      { code: 'P2028' }
    ))

    expect((await POST(request('Bearer test-cron-secret'))).status).toBe(502)
    expect(log).toHaveBeenCalledExactlyOnceWith('Flagship CTFd synchronization failed.', {
      stage: 'database_or_unexpected',
      prismaCode: 'P2028',
      transactionFailure: 'start_timeout',
    })
  })

  it.each([
    {},
    { '/api/v1/teams/11': { id: 11, name: 'Incomplete', captain_id: 5, members: [5, 'bad'] } },
  ])('returns 502 and preserves previous data if a team read fails (%o)', async (details) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockCTFd({ '/api/v1/teams': [{ id: 11 }], '/api/v1/scoreboard': [], ...details })
    expect((await POST(request('Bearer test-cron-secret'))).status).toBe(502)
    expect(transaction).not.toHaveBeenCalled()
    expect(tx.cTFdTeam.deleteMany).not.toHaveBeenCalled()
  })
})
