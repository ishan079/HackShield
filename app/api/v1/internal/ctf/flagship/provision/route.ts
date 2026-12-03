import { timingSafeEqual } from 'node:crypto'
import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import { createCTFdUser, CTFdConfigurationError, CTFdRequestError, getCTFdConfig } from '@/server/ctfd/client'
import { generateFlagshipPassword, sendFlagshipCredentialsEmail } from '@/server/email/flagship-credentials'
import { getResendConfig, ResendConfigurationError, ResendDeliveryError } from '@/server/email/resend'
import { flagshipProvisioningSchema } from '@/server/flagship'
import { FlagshipRegistrationRepository } from '@/server/repositories/flagship-registration-repository'
import { allowProvisioningAttempt } from '@/server/security/provisioning-rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(request: Request): boolean {
  const expected = process.env.FLAGSHIP_PROVISIONING_TOKEN?.trim()
  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()
  if (!expected || !supplied) return false

  const expectedBuffer = Buffer.from(expected)
  const suppliedBuffer = Buffer.from(supplied)
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer)
}

function requestIdentity(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.FLAGSHIP_PROVISIONING_TOKEN?.trim()) {
    return Response.json(failure('SERVICE_UNAVAILABLE', 'Provisioning endpoint is not configured.'), { status: 503 })
  }
  if (!isAuthorized(request)) {
    return Response.json(failure('UNAUTHORIZED', 'A valid provisioning token is required.'), { status: 401 })
  }
  if (!allowProvisioningAttempt(requestIdentity(request))) {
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

  let resendConfig
  let ctfdConfig
  try {
    resendConfig = getResendConfig()
    ctfdConfig = getCTFdConfig()
  } catch (error) {
    console.error(error instanceof ResendConfigurationError || error instanceof CTFdConfigurationError ? error.message : error)
    return Response.json(failure('SERVICE_UNAVAILABLE', 'Email or CTFd provisioning is not configured.'), { status: 503 })
  }

  const repository = new FlagshipRegistrationRepository(getPrisma())
  let registration
  try {
    registration = await repository.findForProvisioning(parsed.data.ctfdUsername)
  } catch (error) {
    console.error('Could not retrieve flagship registration for provisioning:', error)
    return Response.json(failure('INTERNAL_ERROR', 'Could not retrieve the requested registration.'), { status: 500 })
  }
  if (!registration) {
    return Response.json(failure('NOT_FOUND', 'No flagship registration exists for that CTFd username.'), { status: 404 })
  }
  if (registration.credentialsEmailSentAt) {
    return Response.json(failure('ALREADY_PROVISIONED', 'Credentials have already been sent for this participant.'), { status: 409 })
  }
  if (registration.ctfdProvisionedAt) {
    return Response.json(
      failure('PROVISIONING_REQUIRES_REVIEW', 'A CTFd account was created previously, but credentials were not recorded as sent. Review this participant manually before retrying.'),
      { status: 409 }
    )
  }

  const password = generateFlagshipPassword()
  let ctfdUser
  try {
    ctfdUser = await createCTFdUser(
      { name: registration.ctfdUsername, email: registration.email, password },
      ctfdConfig
    )
    await repository.markCtfdProvisioned(registration.id, ctfdUser.id)
  } catch (error) {
    if (error instanceof CTFdRequestError) {
      console.error(`CTFd provisioning error (${error.statusCode ?? 'network'}): ${error.message}`)
      return Response.json(failure('CTFD_PROVISIONING_FAILED', 'Could not create the CTFd account.'), { status: 502 })
    }
    console.error('Could not record CTFd provisioning state:', error)
    return Response.json(failure('INTERNAL_ERROR', 'Could not record CTFd provisioning state.'), { status: 500 })
  }

  try {
    const delivery = await sendFlagshipCredentialsEmail(
      { to: registration.email, fullName: registration.fullName, ctfdUsername: registration.ctfdUsername, password },
      resendConfig
    )
    await repository.markCredentialsEmailSent(registration.id, delivery.id)
  } catch (error) {
    if (error instanceof ResendDeliveryError) {
      console.error(`Resend delivery error (${error.statusCode ?? 'network'}): ${error.message}`)
    } else {
      console.error('Could not record credentials email delivery:', error)
    }
    return Response.json(
      failure('CREDENTIALS_EMAIL_FAILED', 'The CTFd account was created, but the credentials email was not sent. Do not retry automatically; review this participant manually.'),
      { status: 502 }
    )
  }

  return Response.json(success({
    registrationId: registration.id,
    ctfdUsername: registration.ctfdUsername,
    ctfdUserId: ctfdUser.id,
    credentialsEmailSent: true,
  }), { status: 201 })
}
