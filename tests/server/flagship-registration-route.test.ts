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
  beforeEach(() => {
    state.findFirst.mockReset().mockResolvedValue(null)
    state.create.mockReset().mockResolvedValue({ id: 'reg-1', ctfdUsername: 'test.student', status: 'REGISTERED', registeredAt: new Date('2026-11-28T00:00:00Z') })
    state.del.mockReset().mockResolvedValue({ id: 'reg-1' })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('persists a valid participant and returns 201 without provisioning credentials yet', async () => {
    const response = await POST(request(valid))
    expect(response.status).toBe(201)
    const body = await response.json()
    expect(body).toMatchObject({ success: true, data: { registrationId: 'reg-1', ctfdUsername: 'test.student', status: 'REGISTERED' } })
  })

  it('rejects a username with spaces and a phone number that is not exactly ten digits', async () => {
    const username = await POST(request({ ...valid, ctfdUsername: 'not allowed' }))
    const mobile = await POST(request({ ...valid, mobileNumber: '98765432101' }))
    expect(username.status).toBe(422)
    expect(mobile.status).toBe(422)
    expect(state.create).not.toHaveBeenCalled()
  })

  it('returns a conflict for a duplicate database identifier without sending email', async () => {
    state.create.mockRejectedValueOnce({ code: 'P2002' })
    const response = await POST(request(valid))
    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({ success: false, error: { code: 'ALREADY_REGISTERED' } })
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
