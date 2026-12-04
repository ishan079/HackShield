import { z } from 'zod'
import { MINI_CTF_SUBJECTS } from '@/types/api'

const IITP_EMAIL_PATTERN = /^[^\s@]+@iitp\.ac\.in$/i

export const flagshipRegistrationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  rollNumber: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9/_-]+$/),
  subject: z.enum(MINI_CTF_SUBJECTS),
  semester: z.coerce.number().int().min(1).max(7),
  mobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/, {
    message: 'Must be a valid 10-digit Indian mobile number.',
  }),
  email: z.string().trim().email().refine((value) => IITP_EMAIL_PATTERN.test(value), {
    message: 'Must be a valid IIT Patna email address.',
  }),
  ctfdUsername: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_.-]+$/, {
    message: 'Use 3–64 letters, numbers, periods, hyphens, or underscores.',
  }),
}).strict()

export interface FlagshipRedundancyChecks {
  email: boolean
  username: boolean
  mobileNumber: boolean
}

function parseToggle(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined) return defaultValue
  const normalized = value.trim().toLowerCase()
  if (!normalized) return defaultValue
  if (normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on') {
    return true
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'off') {
    return false
  }
  return defaultValue
}

export function getFlagshipRedundancyChecks(
  environment: NodeJS.ProcessEnv = process.env
): FlagshipRedundancyChecks {
  return {
    email: parseToggle(environment.FLAGSHIP_CHECK_DUPLICATE_EMAIL, true),
    username: parseToggle(environment.FLAGSHIP_CHECK_DUPLICATE_USERNAME, true),
    mobileNumber: parseToggle(environment.FLAGSHIP_CHECK_DUPLICATE_MOBILE, true),
  }
}

/**
 * Toggle switch for sending credentials emails automatically on registration.
 * Defaults to true; set FLAGSHIP_AUTO_EMAIL_ON_REGISTER=false to disable.
 */
export function isFlagshipAutoEmailEnabled(
  environment: NodeJS.ProcessEnv = process.env
): boolean {
  return parseToggle(environment.FLAGSHIP_AUTO_EMAIL_ON_REGISTER, true)
}

export const flagshipProvisioningSchema = z.union([z.object({
  ctfdUsername: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_.-]+$/, {
    message: 'Use 3–64 letters, numbers, periods, hyphens, or underscores.',
  }),
}).strict(), z.object({ scope: z.literal('all') }).strict()])

