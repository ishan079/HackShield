import { timingSafeEqual } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import type { PrismaClient } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import { createCTFdUser, CTFdRequestError, getCTFdConfig, type CTFdConfig } from '@/server/ctfd/client'
import { generateFlagshipPassword, sendFlagshipCredentialsEmail } from '@/server/email/flagship-credentials'
import { getResendConfig, ResendDeliveryError, type ResendConfig } from '@/server/email/resend'
import { flagshipProvisioningSchema } from '@/server/flagship'
import { FlagshipRegistrationRepository } from '@/server/repositories/flagship-registration-repository'
import { allowProvisioningAttempt } from '@/server/security/provisioning-rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const manualReview = {
  code: 'PROVISIONING_REQUIRES_REVIEW',
  message: 'A CTFd account was created previously, but credentials were not recorded as sent. Review this participant manually before retrying.',
  status: 409,
}

function isAuthorized(request: Request): boolean {
  const expected = process.env.FLAGSHIP_PROVISIONING_TOKEN?.trim()
  const supplied = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if (!expected || !supplied) return false

  const expectedBuffer = Buffer.from(expected)
  const suppliedBuffer = Buffer.from(supplied)
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer)
}

async function provisionParticipant(
  prisma: PrismaClient,
  registrationId: string,
  config: { ctfd: CTFdConfig; resend: ResendConfig }
) {
  const password = generateFlagshipPassword()
  let provisioned
  try {
    provisioned = await prisma.$transaction(async (tx) => {
      // Recheck the row after acquiring the lock so concurrent single and bulk requests cannot both create an account.
      const [{ acquired }] = await tx.$queryRaw<{ acquired: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(hashtextextended(${`flagship-provision:${registrationId}`}, 0)) AS acquired
      `
      if (!acquired) {
        return { error: { code: 'PROVISIONING_IN_PROGRESS', message: 'Provisioning is already in progress for this participant.', status: 409 } }
      }
      const registration = await tx.flagshipRegistration.findUnique({ where: { id: registrationId } })
      if (!registration || registration.status !== 'REGISTERED') {
        return { error: { code: 'NOT_FOUND', message: 'No active flagship registration exists for that participant.', status: 404 } }
      }
      if (registration.credentialsEmailSentAt) {
        return { error: { code: 'ALREADY_PROVISIONED', message: 'Credentials have already been sent for this participant.', status: 409 } }
      }
      if (registration.ctfdProvisionedAt || registration.ctfdUserId) return { error: manualReview }

      const { id: ctfdUserId } = await createCTFdUser(
        { name: registration.ctfdUsername, email: registration.email, password },
        config.ctfd
      )
      await new FlagshipRegistrationRepository(tx).markCtfdProvisioned(registration.id, ctfdUserId)
      return { registration, ctfdUserId }
    }, { timeout: 20_000 })
  } catch (error) {
    if (error instanceof CTFdRequestError) {
      console.error('Flagship CTFd provisioning failed.', error.statusCode)
      return { error: { code: 'CTFD_PROVISIONING_FAILED', message: 'Could not create the CTFd account.', status: 502 } }
    }
    console.error('Could not record flagship CTFd provisioning state.')
    return { error: { code: 'INTERNAL_ERROR', message: 'Could not record CTFd provisioning state.', status: 500 } }
  }
  if (provisioned.error) return { error: provisioned.error }

  const { registration, ctfdUserId } = provisioned
  try {
    const delivery = await sendFlagshipCredentialsEmail(
      { to: registration.email, fullName: registration.fullName, ctfdUsername: registration.ctfdUsername, password },
      config.resend
    )
    await new FlagshipRegistrationRepository(prisma).markCredentialsEmailSent(registration.id, delivery.id)
  } catch (error) {
    const providerStatus = error instanceof ResendDeliveryError ? error.statusCode : undefined
    console.error('Could not send or record flagship credentials email.', providerStatus)
    return {
      error: {
        code: 'CREDENTIALS_EMAIL_FAILED',
        message: 'The CTFd account was created, but credentials delivery could not be confirmed. Review this participant manually before retrying.',
        status: 502,
      },
      stopReason: providerStatus === 429 ? 'EMAIL_RATE_LIMIT' as const
        : providerStatus === 422 ? null : 'EMAIL_DELIVERY_ERROR' as const,
    }
  }

  return { data: { registrationId, ctfdUsername: registration.ctfdUsername, ctfdUserId, credentialsEmailSent: true } }
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.FLAGSHIP_PROVISIONING_TOKEN?.trim()) {
    return Response.json(failure('SERVICE_UNAVAILABLE', 'Provisioning endpoint is not configured.'), { status: 503 })
  }
  if (!isAuthorized(request)) {
    return Response.json(failure('UNAUTHORIZED', 'A valid provisioning token is required.'), { status: 401 })
  }
  const identity = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!allowProvisioningAttempt(identity)) {
    return Response.json(failure('RATE_LIMITED', 'Too many provisioning attempts. Try again later.'), { status: 429 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }
  const parsed = flagshipProvisioningSchema.safeParse(body)
  if (!parsed.success) return Response.json(validationFailure(parsed.error), { status: 422 })

  let config
  try {
    config = { resend: getResendConfig(), ctfd: getCTFdConfig() }
  } catch {
    return Response.json(failure('SERVICE_UNAVAILABLE', 'Email or CTFd provisioning is not configured.'), { status: 503 })
  }

  try {
    const prisma = getPrisma()
    if ('ctfdUsername' in parsed.data) {
      const registration = await new FlagshipRegistrationRepository(prisma).findForProvisioning(parsed.data.ctfdUsername)
      if (!registration) {
        return Response.json(failure('NOT_FOUND', 'No flagship registration exists for that CTFd username.'), { status: 404 })
      }
      const result = await provisionParticipant(prisma, registration.id, config)
      if (result.error) {
        return Response.json(failure(result.error.code, result.error.message), { status: result.error.status })
      }
      return Response.json(success(result.data), { status: 201 })
    }

    const deadline = Date.now() + (maxDuration - 35) * 1_000
    const pending = await prisma.flagshipRegistration.findMany({
      where: { status: 'REGISTERED', credentialsEmailSentAt: null },
      select: { id: true, ctfdUserId: true, ctfdProvisionedAt: true },
      orderBy: [{ registeredAt: 'asc' }, { id: 'asc' }],
    })
    const issues: { registrationId: string; code: string }[] = []
    let sent = 0
    let processed = 0
    let stopReason: 'TIME_LIMIT' | 'EMAIL_RATE_LIMIT' | 'EMAIL_DELIVERY_ERROR' | null = null
    for (const registration of pending) {
      if (Date.now() >= deadline) {
        stopReason = 'TIME_LIMIT'
        break
      }

      processed += 1
      if (registration.ctfdUserId || registration.ctfdProvisionedAt) {
        issues.push({ registrationId: registration.id, code: manualReview.code })
        continue
      }

      const result = await provisionParticipant(prisma, registration.id, config)
      if (result.error) {
        issues.push({ registrationId: registration.id, code: result.error.code })
        if (result.stopReason) {
          stopReason = result.stopReason
          break
        }
      } else {
        sent += 1
      }
      if (processed < pending.length) await delay(550)
    }
    return Response.json(success({ pending: pending.length, sent, unprocessed: pending.length - processed, stopReason, issues }))
  } catch {
    console.error('Could not retrieve flagship registrations for provisioning.')
    return Response.json(failure('INTERNAL_ERROR', 'Could not retrieve flagship registrations for provisioning.'), { status: 500 })
  }
}
