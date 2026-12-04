import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetProvisioningRateLimitForTests } from '@/server/security/provisioning-rate-limit'

const state = vi.hoisted(() => ({ findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), queryRaw: vi.fn() }))
vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({
    flagshipRegistration: state,
    $transaction: (callback: (tx: unknown) => unknown) => callback({ flagshipRegistration: state, $queryRaw: state.queryRaw }),
  }),
}))

import { POST } from '@/app/api/v1/internal/ctf/flagship/provision/route'

const registration = {
  id: 'registration-1',
  fullName: 'Registration Test',
  email: 'registration.test@iitp.ac.in',
  ctfdUsername: 'registration.test',
  status: 'REGISTERED',
  registeredAt: new Date('2026-12-04T00:00:00.000Z'),
  ctfdUserId: null,
  ctfdProvisionedAt: null,
  credentialsEmailSentAt: null,
  resendEmailId: null,
}

function request(body: unknown, token = 'test-provision-token') {
  return new Request('http://localhost/api/v1/internal/ctf/flagship/provision', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'x-forwarded-for': '127.0.0.1' },
    body: JSON.stringify(body),
  })
}

describe('manual flagship CTFd provisioning route', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    resetProvisioningRateLimitForTests()
    vi.stubEnv('FLAGSHIP_PROVISIONING_TOKEN', 'test-provision-token')
    vi.stubEnv('CTFD_API_TOKEN', 'ctfd_test_token')
    state.findFirst.mockReset().mockResolvedValue({ ...registration })
    state.findUnique.mockReset().mockResolvedValue({ ...registration })
    state.findMany.mockReset().mockResolvedValue([])
    state.queryRaw.mockReset().mockResolvedValue([{ acquired: true }])
    state.update.mockReset().mockResolvedValue({ ...registration })
    fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: { id: 47 } }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('creates the CTFd account and stores the provisioning milestone without sending email', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const response = await POST(request({ ctfdUsername: 'registration.test' }))

    expect(response.status).toBe(201)
    const json = await response.json()
    expect(json).toMatchObject({
      success: true,
      data: {
        registrationId: 'registration-1',
        ctfdUsername: 'registration.test',
        ctfdUserId: '47',
        password: expect.any(String),
      },
    })
    expect(json.data.password).toHaveLength(8)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const [ctfdUrl, ctfdOptions] = fetchMock.mock.calls[0]
    expect(ctfdUrl).toBe('https://hackshieldctf.tech/api/v1/users')
    expect(ctfdOptions.headers).toMatchObject({ Authorization: 'Token ctfd_test_token', 'Content-Type': 'application/json' })
    const ctfdPayload = JSON.parse(ctfdOptions.body as string) as Record<string, unknown>
    expect(ctfdPayload).toMatchObject({ name: 'registration.test', email: registration.email, type: 'user', change_password: true })
    expect(ctfdPayload.password).toBe(json.data.password)

    expect(state.update).toHaveBeenCalledTimes(1)
    expect(state.update).toHaveBeenCalledWith({
      where: { id: 'registration-1' },
      data: { ctfdUserId: '47', ctfdProvisionedAt: expect.any(Date) },
    })

    const logs = JSON.stringify(info.mock.calls)
    expect(logs).not.toContain(registration.email)
    expect(logs).not.toContain(ctfdPayload.password)
  })

  it('requires a separate bearer token and does not disclose whether a registration exists', async () => {
    const response = await POST(request({ ctfdUsername: 'registration.test' }, 'wrong-token'))
    expect(response.status).toBe(401)
    expect(state.findFirst).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('will not automatically repeat CTFd provisioning', async () => {
    state.findUnique.mockResolvedValueOnce({ ...registration, ctfdUserId: '47', ctfdProvisionedAt: new Date() })
    const response = await POST(request({ ctfdUsername: 'registration.test' }))
    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({ success: false, error: { code: 'ALREADY_PROVISIONED' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('provisions pending active registrations in bulk', async () => {
    state.findMany.mockResolvedValueOnce([{ id: 'registration-1' }])

    const response = await POST(request({ scope: 'all' }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: {
        pending: 1,
        provisioned: 1,
        unprocessed: 0,
        stopReason: null,
        issues: [],
      },
    })
    expect(state.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: 'REGISTERED', ctfdProvisionedAt: null, ctfdUserId: null },
    }))
    expect(state.findUnique).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('returns zero provisioned when there are no pending registrations', async () => {
    const response = await POST(request({ scope: 'all' }))
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      data: { pending: 0, provisioned: 0, unprocessed: 0, stopReason: null, issues: [] },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not treat the username all as a bulk request or accept a mixed request', async () => {
    state.findFirst.mockResolvedValueOnce(null)
    expect((await POST(request({ ctfdUsername: 'all' }))).status).toBe(404)
    expect((await POST(request({ scope: 'all', ctfdUsername: 'registration.test' }))).status).toBe(422)
    expect(state.findMany).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects the cron secret for bulk provisioning', async () => {
    vi.stubEnv('CRON_SECRET', 'cron-token')
    expect((await POST(request({ scope: 'all' }, 'cron-token'))).status).toBe(401)
    expect(state.findMany).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not create another account when a concurrent request holds the lock', async () => {
    state.queryRaw.mockResolvedValueOnce([{ acquired: false }])
    const response = await POST(request({ ctfdUsername: 'registration.test' }))
    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'PROVISIONING_IN_PROGRESS' },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rate-limits repeated protected provisioning attempts', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await POST(request({}))
      expect(response.status).toBe(422)
    }
    const limited = await POST(request({}))
    expect(limited.status).toBe(429)
  })
})
