import {
  getFlagshipRedundancyChecks,
  type FlagshipRedundancyChecks,
} from '@/server/flagship'
import type { FlagshipRegistrationDto, FlagshipRegistrationRequest } from '@/types/api'

export type FlagshipDuplicateField = 'ctfdUsername' | 'email' | 'mobileNumber'

export class DuplicateFlagshipRegistrationError extends Error {
  constructor(
    message: string,
    readonly field?: FlagshipDuplicateField
  ) {
    super(message)
  }
}

interface RegistrationRow {
  id: string
  fullName: string
  email: string
  emailNormalized?: string
  ctfdUsername: string
  ctfdUsernameNormalized?: string
  mobileNumber?: string
  status: string
  registeredAt: Date
  ctfdUserId: string | null
  ctfdProvisionedAt: Date | null
  credentialsEmailSentAt: Date | null
  resendEmailId: string | null
}

interface FlagshipDatabase {
  flagshipRegistration: {
    findFirst?(args: unknown): Promise<RegistrationRow | Record<string, unknown> | null>
    create(args: unknown): Promise<RegistrationRow>
    update?(args: unknown): Promise<RegistrationRow>
    delete?(args: { where: { id: string } }): Promise<unknown>
  }
}

export interface FlagshipProvisioningRegistration {
  id: string
  fullName: string
  email: string
  ctfdUsername: string
  ctfdUserId: string | null
  ctfdProvisionedAt: Date | null
  credentialsEmailSentAt: Date | null
}

export class FlagshipRegistrationRepository {
  constructor(private readonly database: FlagshipDatabase) {}

  async removeById(id: string): Promise<void> {
    if (!this.database.flagshipRegistration.delete) return
    await this.database.flagshipRegistration.delete({ where: { id } })
  }

  async findForProvisioning(ctfdUsername: string): Promise<FlagshipProvisioningRegistration | null> {
    if (!this.database.flagshipRegistration.findFirst) {
      throw new Error('Flagship registration lookup is unavailable.')
    }

    const row = await this.database.flagshipRegistration.findFirst({
      where: { ctfdUsernameNormalized: ctfdUsername.trim().toLowerCase() },
      orderBy: { registeredAt: 'asc' },
    }) as RegistrationRow | null
    if (!row) return null

    return {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      ctfdUsername: row.ctfdUsername,
      ctfdUserId: row.ctfdUserId,
      ctfdProvisionedAt: row.ctfdProvisionedAt,
      credentialsEmailSentAt: row.credentialsEmailSentAt,
    }
  }

  async markCtfdProvisioned(id: string, ctfdUserId: string, now = new Date()): Promise<void> {
    if (!this.database.flagshipRegistration.update) {
      throw new Error('Flagship registration update is unavailable.')
    }
    await this.database.flagshipRegistration.update({
      where: { id },
      data: { ctfdUserId, ctfdProvisionedAt: now },
    })
  }

  async markCredentialsEmailSent(id: string, resendEmailId: string, now = new Date()): Promise<void> {
    if (!this.database.flagshipRegistration.update) {
      throw new Error('Flagship registration update is unavailable.')
    }
    await this.database.flagshipRegistration.update({
      where: { id },
      data: { credentialsEmailSentAt: now, resendEmailId },
    })
  }

  async register(
    input: FlagshipRegistrationRequest,
    checks: FlagshipRedundancyChecks = getFlagshipRedundancyChecks()
  ): Promise<FlagshipRegistrationDto> {
    const emailNormalized = input.email.trim().toLowerCase()
    const ctfdUsernameNormalized = input.ctfdUsername.trim().toLowerCase()
    const mobileNumber = input.mobileNumber.trim()

    const duplicateFilters: Record<string, string>[] = []
    if (checks.email) duplicateFilters.push({ emailNormalized })
    if (checks.username) duplicateFilters.push({ ctfdUsernameNormalized })
    if (checks.mobileNumber) duplicateFilters.push({ mobileNumber })

    if (duplicateFilters.length > 0 && this.database.flagshipRegistration.findFirst) {
      const existing = await this.database.flagshipRegistration.findFirst({
        where: { OR: duplicateFilters },
        select: {
          id: true,
          emailNormalized: true,
          ctfdUsernameNormalized: true,
          mobileNumber: true,
        },
      }) as Partial<RegistrationRow> | null
      if (existing) {
        if (checks.username && existing.ctfdUsernameNormalized === ctfdUsernameNormalized) {
          throw new DuplicateFlagshipRegistrationError(
            'This username is not available. Please choose another.',
            'ctfdUsername'
          )
        }
        if (checks.email && existing.emailNormalized === emailNormalized) {
          throw new DuplicateFlagshipRegistrationError(
            'An account is already registered with this email address.',
            'email'
          )
        }
        if (checks.mobileNumber && existing.mobileNumber === mobileNumber) {
          throw new DuplicateFlagshipRegistrationError(
            'An account is already registered with this mobile number.',
            'mobileNumber'
          )
        }
        throw new DuplicateFlagshipRegistrationError(
          'An account is already registered with one of these details.'
        )
      }
    }

    try {
      const row = await this.database.flagshipRegistration.create({
        data: {
          fullName: input.fullName.trim(),
          rollNumber: input.rollNumber.trim(),
          subject: input.subject,
          semester: input.semester,
          mobileNumber,
          email: input.email.trim(),
          emailNormalized,
          ctfdUsername: input.ctfdUsername.trim(),
          ctfdUsernameNormalized,
          status: 'REGISTERED',
        },
      })
      return {
        registrationId: row.id,
        ctfdUsername: row.ctfdUsername,
        status: row.status as FlagshipRegistrationDto['status'],
        registeredAt: row.registeredAt.toISOString(),
      }
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        const target = (error as { meta?: { target?: unknown } }).meta?.target
        const targetText = Array.isArray(target) ? target.join(',') : String(target ?? '')
        if (targetText.includes('ctfd_username')) {
          throw new DuplicateFlagshipRegistrationError(
            'This username is not available. Please choose another.',
            'ctfdUsername'
          )
        }
        throw new DuplicateFlagshipRegistrationError(
          'An account is already registered with your email or mobile number.'
        )
      }
      throw error
    }
  }
}
