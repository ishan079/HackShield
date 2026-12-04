import { randomUUID } from 'node:crypto'
import type { PrismaClient } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import { createCTFdUser, CTFdRequestError, getCTFdConfig, type CTFdConfig } from '@/server/ctfd/client'
import { generateFlagshipPassword } from '@/server/ctfd/password'
import { flagshipProvisioningSchema } from '@/server/flagship'
import { FlagshipRegistrationRepository } from '@/server/repositories/flagship-registration-repository'
import { isProvisioningAuthorized } from '@/server/security/flagship-provisioning-auth'
import { allowProvisioningAttempt } from '@/server/security/provisioning-rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

type ProvisioningLog = (event: string, fields?: Record<string, string | number | null | undefined>) => void

async function provisionParticipant(
  prisma: PrismaClient,
  registrationId: string,
  ctfdConfig: CTFdConfig,
  log: ProvisioningLog
) {
  const started = performance.now()
  let step = 'transaction_start'
  log('participant_started', { registrationId })
  const password = generateFlagshipPassword()
  let provisioned
  try {
    provisioned = await prisma.$transaction(async (tx) => {
      step = 'registration_check'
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
      if (registration.ctfdProvisionedAt || registration.ctfdUserId) {
        return { error: { code: 'ALREADY_PROVISIONED', message: 'A CTFd account has already been provisioned for this participant.', status: 409 } }
      }

      step = 'ctfd_create'
      const ctfdStarted = performance.now()
      log('ctfd_request_started', { registrationId })
      const { id: ctfdUserId } = await createCTFdUser(
        { name: registration.ctfdUsername, email: registration.email, password },
        ctfdConfig
      )
      log('ctfd_account_created', { registrationId, ctfdUserId, elapsedMs: Math.round(performance.now() - ctfdStarted) })
      step = 'persist_ctfd_user'
      await new FlagshipRegistrationRepository(tx).markCtfdProvisioned(registration.id, ctfdUserId)
      step = 'transaction_commit'
      return { registration, ctfdUserId }
    }, { timeout: 20_000 })
  } catch (error) {
    const upstreamStatus = error instanceof CTFdRequestError ? error.statusCode : undefined
    const { code, errorCode } = (error ?? {}) as { code?: unknown; errorCode?: unknown }
    const prismaCode = code ?? errorCode
    log('account_provisioning_failed', {
      registrationId, step, upstreamStatus,
      prismaCode: typeof prismaCode === 'string' && /^P\d{4}$/.test(prismaCode) ? prismaCode : undefined,
      elapsedMs: Math.round(performance.now() - started),
    })
    if (error instanceof CTFdRequestError) {
      return { error: { code: 'CTFD_PROVISIONING_FAILED', message: 'Could not create the CTFd account.', status: 502 } }
    }
    return { error: { code: 'INTERNAL_ERROR', message: 'Could not record CTFd provisioning state.', status: 500 } }
  }
  if (provisioned.error) {
    log('participant_skipped', { registrationId, reason: provisioned.error.code })
    return { error: provisioned.error }
  }

  const { registration, ctfdUserId } = provisioned
  log('participant_completed', { registrationId, ctfdUserId, elapsedMs: Math.round(performance.now() - started) })
  return { data: { registrationId, ctfdUsername: registration.ctfdUsername, ctfdUserId, password } }
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.FLAGSHIP_PROVISIONING_TOKEN?.trim()) {
    return Response.json(failure('SERVICE_UNAVAILABLE', 'Provisioning endpoint is not configured.'), { status: 503 })
  }
  if (!isProvisioningAuthorized(request)) {
    return Response.json(failure('UNAUTHORIZED', 'A valid provisioning token is required.'), { status: 401 })
  }
  const requestId = randomUUID()
  const log: ProvisioningLog = (event, fields) => {
    const level = event.endsWith('_failed') ? 'error' : 'info'
    console[level]('Flagship provisioning', { requestId, event, ...fields })
  }
  const identity = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!allowProvisioningAttempt(identity)) {
    log('request_rate_limited')
    return Response.json(failure('RATE_LIMITED', 'Too many provisioning attempts. Try again later.'), { status: 429 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    log('invalid_json')
    return Response.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }
  const parsed = flagshipProvisioningSchema.safeParse(body)
  if (!parsed.success) {
    log('validation_failed')
    return Response.json(validationFailure(parsed.error), { status: 422 })
  }
  log('request_started', { mode: 'ctfdUsername' in parsed.data ? 'single' : 'all' })

  let ctfdConfig: CTFdConfig
  try {
    ctfdConfig = getCTFdConfig()
  } catch {
    log('provider_configuration_missing')
    return Response.json(failure('SERVICE_UNAVAILABLE', 'CTFd provisioning is not configured.'), { status: 503 })
  }

  try {
    const prisma = getPrisma()
    if ('ctfdUsername' in parsed.data) {
      const registration = await new FlagshipRegistrationRepository(prisma).findForProvisioning(parsed.data.ctfdUsername)
      if (!registration) {
        log('registration_not_found')
        return Response.json(failure('NOT_FOUND', 'No flagship registration exists for that CTFd username.'), { status: 404 })
      }
      const result = await provisionParticipant(prisma, registration.id, ctfdConfig, log)
      if (result.error) {
        return Response.json(failure(result.error.code, result.error.message), { status: result.error.status })
      }
      return Response.json(success(result.data), { status: 201 })
    }

    const deadline = Date.now() + (maxDuration - 35) * 1_000
    const pending = await prisma.flagshipRegistration.findMany({
      where: { status: 'REGISTERED', ctfdProvisionedAt: null, ctfdUserId: null },
      select: { id: true },
      orderBy: [{ registeredAt: 'asc' }, { id: 'asc' }],
    })
    log('batch_selected', { pending: pending.length })
    const issues: { registrationId: string; code: string }[] = []
    let provisionedCount = 0
    let processed = 0
    let stopReason: 'TIME_LIMIT' | null = null
    for (const registration of pending) {
      if (Date.now() >= deadline) {
        stopReason = 'TIME_LIMIT'
        break
      }

      processed += 1
      const result = await provisionParticipant(prisma, registration.id, ctfdConfig, log)
      if (result.error) {
        issues.push({ registrationId: registration.id, code: result.error.code })
      } else {
        provisionedCount += 1
      }
    }
    const summary = { pending: pending.length, provisioned: provisionedCount, unprocessed: pending.length - processed, stopReason }
    log('batch_completed', { ...summary, issueCount: issues.length })
    return Response.json(success({ ...summary, issues }))
  } catch {
    log('registration_lookup_failed')
    return Response.json(failure('INTERNAL_ERROR', 'Could not retrieve flagship registrations for provisioning.'), { status: 500 })
  }
}
