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
    vi.stubEnv('RESEND_API_KEY', 're_test_key')
    vi.stubEnv('RESEND_FROM_EMAIL', 'HackShield <notifications@hackshield.test>')
    vi.stubEnv('RESEND_REPLY_TO', 'team@hackshield.test')
    state.findFirst.mockReset().mockResolvedValue({ ...registration })
    state.findUnique.mockReset().mockResolvedValue({ ...registration })
    state.findMany.mockReset().mockResolvedValue([])
    state.queryRaw.mockReset().mockResolvedValue([{ acquired: true }])
    state.update.mockReset().mockResolvedValue({ ...registration })
    fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: { id: 47 } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'email_12' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('creates the CTFd account, sends credentials once, and stores both milestones', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const response = await POST(request({ ctfdUsername: 'registration.test' }))

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: { registrationId: 'registration-1', ctfdUsername: 'registration.test', ctfdUserId: '47', credentialsEmailSent: true, emailStatus: 'accepted', resendEmailId: 'email_12' },
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const [ctfdUrl, ctfdOptions] = fetchMock.mock.calls[0]
    expect(ctfdUrl).toBe('https://hackshieldctf.tech/api/v1/users')
    expect(ctfdOptions.headers).toMatchObject({ Authorization: 'Token ctfd_test_token', 'Content-Type': 'application/json' })
    const ctfdPayload = JSON.parse(ctfdOptions.body as string) as Record<string, unknown>
    expect(ctfdPayload).toMatchObject({ name: 'registration.test', email: registration.email, type: 'user', change_password: true })
    expect(ctfdPayload.password).toEqual(expect.any(String))
    expect((ctfdPayload.password as string)).toHaveLength(8)

    const [emailUrl, emailOptions] = fetchMock.mock.calls[1]
    expect(emailUrl).toBe('https://api.resend.com/emails')
    const emailPayload = JSON.parse(emailOptions.body as string) as { text: string }
    expect(emailPayload.text).toContain(`Password: ${ctfdPayload.password}`)
    expect(state.update).toHaveBeenNthCalledWith(1, { where: { id: 'registration-1' }, data: { ctfdUserId: '47', ctfdProvisionedAt: expect.any(Date) } })
    expect(state.update).toHaveBeenNthCalledWith(2, { where: { id: 'registration-1' }, data: { credentialsEmailSentAt: expect.any(Date), resendEmailId: 'email_12' } })
    expect(info).toHaveBeenCalledWith('Flagship provisioning', expect.objectContaining({
      requestId: expect.any(String), event: 'resend_accepted', registrationId: registration.id,
      ctfdUserId: '47', resendEmailId: 'email_12', elapsedMs: expect.any(Number),
    }))
    const logs = JSON.stringify(info.mock.calls)
    expect(logs).not.toContain(registration.email)
    expect(logs).not.toContain(ctfdPayload.password)
    expect(logs).not.toContain('re_test_key')
  })

  it('does not record email acceptance when Resend responds without an ID', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockReset()
      .mockResolvedValueOnce(Response.json({ success: true, data: { id: 47 } }))
      .mockResolvedValueOnce(Response.json({}))

    const response = await POST(request({ ctfdUsername: 'registration.test' }))

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'CREDENTIALS_EMAIL_FAILED' },
    })
    expect(state.update).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('Flagship provisioning', expect.objectContaining({
      event: 'credentials_email_failed', step: 'resend_send', upstreamStatus: 200,
    }))
  })

  it('requires a separate bearer token and does not disclose whether a registration exists', async () => {
    const response = await POST(request({ ctfdUsername: 'registration.test' }, 'wrong-token'))
    expect(response.status).toBe(401)
    expect(state.findFirst).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('will not automatically repeat a credentials send', async () => {
    state.findUnique.mockResolvedValueOnce({ ...registration, credentialsEmailSentAt: new Date(), resendEmailId: 'prior-message' })
    const response = await POST(request({ ctfdUsername: 'registration.test' }))
    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({ success: false, error: { code: 'ALREADY_PROVISIONED', message: expect.stringContaining('prior-message') } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends for pending active registrations and reports accounts that require review', async () => {
    state.findMany.mockResolvedValueOnce([
      { id: 'previous-attempt', ctfdUserId: '46', ctfdProvisionedAt: new Date() },
      registration,
    ])

    const response = await POST(request({ scope: 'all' }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: {
        pending: 2, sent: 1, unprocessed: 0, stopReason: null,
        issues: [{ registrationId: 'previous-attempt', code: 'PROVISIONING_REQUIRES_REVIEW' }],
      },
    })
    expect(state.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: 'REGISTERED', credentialsEmailSentAt: null },
    }))
    expect(state.findUnique).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('returns zero sends when there are no pending registrations', async () => {
    const response = await POST(request({ scope: 'all' }))
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      data: { pending: 0, sent: 0, unprocessed: 0, stopReason: null, issues: [] },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stops the bulk pass on a provider rate limit and reports the remaining count', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    state.findMany.mockResolvedValueOnce([registration, { ...registration, id: 'registration-2' }])
    fetchMock.mockReset()
      .mockResolvedValueOnce(Response.json({ success: true, data: { id: 47 } }))
      .mockResolvedValueOnce(Response.json({ message: 'rate limited' }, { status: 429 }))

    try {
      const response = await POST(request({ scope: 'all' }))
      await expect(response.json()).resolves.toMatchObject({
        data: {
          pending: 2, sent: 0, unprocessed: 1, stopReason: 'EMAIL_RATE_LIMIT',
          issues: [{ registrationId: registration.id, code: 'CREDENTIALS_EMAIL_FAILED' }],
        },
      })
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(state.update).toHaveBeenCalledTimes(1)
    } finally {
      errorLog.mockRestore()
    }
  })

  it('does not treat the username all as a bulk send or accept a mixed request', async () => {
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
