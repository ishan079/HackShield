import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetProvisioningRateLimitForTests } from '@/server/security/provisioning-rate-limit'

const state = vi.hoisted(() => ({ findFirst: vi.fn(), update: vi.fn() }))
vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({ flagshipRegistration: state }),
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
    state.update.mockReset().mockResolvedValue({ ...registration })
    fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: { id: 47 } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'email_12' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('creates the CTFd account, sends credentials once, and stores both milestones', async () => {
    const response = await POST(request({ ctfdUsername: 'registration.test' }))

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: { registrationId: 'registration-1', ctfdUsername: 'registration.test', ctfdUserId: '47', credentialsEmailSent: true },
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
  })

  it('requires a separate bearer token and does not disclose whether a registration exists', async () => {
    const response = await POST(request({ ctfdUsername: 'registration.test' }, 'wrong-token'))
    expect(response.status).toBe(401)
    expect(state.findFirst).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('will not automatically repeat a credentials send', async () => {
    state.findFirst.mockResolvedValueOnce({ ...registration, credentialsEmailSentAt: new Date() })
    const response = await POST(request({ ctfdUsername: 'registration.test' }))
    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({ success: false, error: { code: 'ALREADY_PROVISIONED' } })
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
