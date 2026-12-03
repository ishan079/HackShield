import {
  getFlagshipRedundancyChecks,
  type FlagshipRedundancyChecks,
} from '@/server/flagship'
import type { FlagshipRegistrationDto, FlagshipRegistrationRequest } from '@/types/api'

export class DuplicateFlagshipRegistrationError extends Error {}

interface RegistrationRow {
  id: string
  ctfdUsername: string
  status: string
  registeredAt: Date
}

interface FlagshipDatabase {
  flagshipRegistration: {
    findFirst?(args: unknown): Promise<Record<string, unknown> | null>
    create(args: unknown): Promise<RegistrationRow>
    delete?(args: { where: { id: string } }): Promise<unknown>
  }
}

export class FlagshipRegistrationRepository {
  constructor(private readonly database: FlagshipDatabase) {}

  async removeById(id: string): Promise<void> {
    if (!this.database.flagshipRegistration.delete) return
    await this.database.flagshipRegistration.delete({ where: { id } })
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
        select: { id: true },
      })
      if (existing) {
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
        throw new DuplicateFlagshipRegistrationError(
          'An account is already registered with your email or mobile number.'
        )
      }
      throw error
    }
  }
}
