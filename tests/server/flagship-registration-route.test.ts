import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({
    flagshipRegistration: {
      findFirst: state.findFirst,
      create: state.create,
      delete: state.del,
    },
  }),
}))

import { POST } from '@/app/api/v1/ctf/flagship/register/route'

const valid = {
  fullName: 'Test Student', rollNumber: '2401CS01', subject: 'BSc CSDA', semester: 3,
  mobileNumber: '9876543210', email: 'student@iitp.ac.in', ctfdUsername: 'test.student',
}

function request(body: unknown) {
  return new Request('http://localhost/api/v1/ctf/flagship/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
}

describe('flagship registration route', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 're_test_key')
    vi.stubEnv('RESEND_FROM_EMAIL', 'HackShield <noreply@hackshield.test>')
    vi.stubEnv('RESEND_REPLY_TO', 'team@hackshield.test')
    fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 'email_1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)
    state.findFirst.mockReset().mockResolvedValue(null)
    state.create.mockReset().mockResolvedValue({ id: 'reg-1', ctfdUsername: 'test.student', status: 'REGISTERED', registeredAt: new Date('2026-11-28T00:00:00Z') })
    state.del.mockReset().mockResolvedValue({ id: 'reg-1' })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('persists a valid participant, mails username and 8-char password via Resend, and returns 201', async () => {
    const response = await POST(request(valid))
    expect(response.status).toBe(201)
    const body = await response.json()
    expect(body).toMatchObject({ success: true, data: { registrationId: 'reg-1', ctfdUsername: 'test.student', status: 'REGISTERED' } })
    expect(body.data).not.toHaveProperty('password')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    const mailPayload = JSON.parse(options.body as string) as { to: string[]; text: string }
    expect(mailPayload.to).toEqual(['student@iitp.ac.in'])
    expect(mailPayload.text).toContain('Username: test.student')
    const passwordMatch = mailPayload.text.match(/Password: (\S+)/)
    expect(passwordMatch?.[1]).toHaveLength(8)
    expect(passwordMatch?.[1]).toMatch(/[A-Z]/)
    expect(passwordMatch?.[1]).toMatch(/[a-z]/)
    expect(passwordMatch?.[1]).toMatch(/[0-9]/)
    expect(passwordMatch?.[1]).toMatch(/[!@#$%*?_\-+=]/)
  })

  it('rejects a username with spaces and a phone number that is not exactly ten digits', async () => {
    const username = await POST(request({ ...valid, ctfdUsername: 'not allowed' }))
    const mobile = await POST(request({ ...valid, mobileNumber: '98765432101' }))
    expect(username.status).toBe(422)
    expect(mobile.status).toBe(422)
    expect(state.create).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns a conflict for a duplicate database identifier without sending email', async () => {
    state.create.mockRejectedValueOnce({ code: 'P2002' })
    const response = await POST(request(valid))
    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({ success: false, error: { code: 'ALREADY_REGISTERED' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rolls back the registration if Resend delivery fails', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Domain not verified' }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      })
    )

    const response = await POST(request(valid))
    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: { code: 'EMAIL_DELIVERY_FAILED' },
    })
    expect(state.del).toHaveBeenCalledWith({ where: { id: 'reg-1' } })
  })

  it('fails cleanly before persisting if Resend configuration is missing', async () => {
    vi.stubEnv('RESEND_API_KEY', '')

    const response = await POST(request(valid))
    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: { code: 'INTERNAL_ERROR' },
    })
    expect(state.create).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('skips email redundancy check when FLAGSHIP_CHECK_DUPLICATE_EMAIL is false', async () => {
    vi.stubEnv('FLAGSHIP_CHECK_DUPLICATE_EMAIL', 'false')
    vi.stubEnv('FLAGSHIP_CHECK_DUPLICATE_USERNAME', 'true')
    vi.stubEnv('FLAGSHIP_CHECK_DUPLICATE_MOBILE', 'true')

    const response = await POST(request(valid))
    expect(response.status).toBe(201)
    expect(state.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { ctfdUsernameNormalized: 'test.student' },
          { mobileNumber: '9876543210' },
        ],
      },
      select: { id: true },
    })
  })
})
