import { describe, expect, it, vi } from 'vitest'
import { getFlagshipRedundancyChecks } from '@/server/flagship'
import {
  DuplicateFlagshipRegistrationError,
  FlagshipRegistrationRepository,
} from '@/server/repositories/flagship-registration-repository'

const request = {
  fullName: 'Test Student', rollNumber: '2401CS01', subject: 'BSc CSDA' as const,
  semester: 3, mobileNumber: '9876543210', email: 'student@iitp.ac.in', ctfdUsername: 'test.student',
}

describe('flagship registration storage', () => {
  it('normalizes identifiers and stores the participant without a password', async () => {
    const create = vi.fn().mockResolvedValue({
      id: 'reg-1', ctfdUsername: 'test.student', status: 'REGISTERED', registeredAt: new Date('2026-11-28T00:00:00Z'),
    })
    const result = await new FlagshipRegistrationRepository({ flagshipRegistration: { create } }).register(request)
    expect(result).toMatchObject({ registrationId: 'reg-1', ctfdUsername: 'test.student', status: 'REGISTERED' })
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
      emailNormalized: 'student@iitp.ac.in', ctfdUsernameNormalized: 'test.student', status: 'REGISTERED',
    }) }))
    expect(create.mock.calls[0][0].data).not.toHaveProperty('password')
  })

  it('maps a unique database constraint to a safe duplicate response', async () => {
    const create = vi.fn().mockRejectedValue({ code: 'P2002' })
    await expect(new FlagshipRegistrationRepository({ flagshipRegistration: { create } }).register(request))
      .rejects.toBeInstanceOf(DuplicateFlagshipRegistrationError)
  })

  it('parses individual redundancy check toggles with true defaults', () => {
    expect(getFlagshipRedundancyChecks({ NODE_ENV: 'test' })).toEqual({
      email: true,
      username: true,
      mobileNumber: true,
    })

    expect(
      getFlagshipRedundancyChecks({
        NODE_ENV: 'test',
        FLAGSHIP_CHECK_DUPLICATE_EMAIL: 'false',
        FLAGSHIP_CHECK_DUPLICATE_USERNAME: 'true',
        FLAGSHIP_CHECK_DUPLICATE_MOBILE: '0',
      })
    ).toEqual({
      email: false,
      username: true,
      mobileNumber: false,
    })
  })

  it('checks only the enabled redundancy fields before creating a registration', async () => {
    const findFirst = vi.fn().mockResolvedValue(null)
    const create = vi.fn().mockResolvedValue({
      id: 'reg-2', ctfdUsername: 'test.student', status: 'REGISTERED', registeredAt: new Date('2026-11-28T00:00:00Z'),
    })

    const repo = new FlagshipRegistrationRepository({ flagshipRegistration: { findFirst, create } })

    await repo.register(request, { email: false, username: true, mobileNumber: true })
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { ctfdUsernameNormalized: 'test.student' },
          { mobileNumber: '9876543210' },
        ],
      },
      select: {
        id: true,
        emailNormalized: true,
        ctfdUsernameNormalized: true,
        mobileNumber: true,
      },
    })

    findFirst.mockClear()
    await repo.register(request, { email: false, username: false, mobileNumber: false })
    expect(findFirst).not.toHaveBeenCalled()

    findFirst.mockResolvedValueOnce({ id: 'existing-1', emailNormalized: 'student@iitp.ac.in' })
    await expect(repo.register(request, { email: true, username: false, mobileNumber: false }))
      .rejects.toMatchObject({ field: 'email' })

    findFirst.mockResolvedValueOnce({ id: 'existing-2', ctfdUsernameNormalized: 'test.student' })
    await expect(repo.register(request, { email: false, username: true, mobileNumber: false }))
      .rejects.toMatchObject({
        field: 'ctfdUsername',
        message: 'This username is not available. Please choose another.',
      })
  })
})
