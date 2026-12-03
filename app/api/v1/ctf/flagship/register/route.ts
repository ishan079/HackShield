import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import {
  generateFlagshipPassword,
  sendFlagshipCredentialsEmail,
} from '@/server/email/flagship-credentials'
import {
  getResendConfig,
  ResendConfigurationError,
  ResendDeliveryError,
} from '@/server/email/resend'
import {
  flagshipRegistrationSchema,
  getFlagshipRedundancyChecks,
} from '@/server/flagship'
import {
  DuplicateFlagshipRegistrationError,
  FlagshipRegistrationRepository,
} from '@/server/repositories/flagship-registration-repository'

export const runtime = 'nodejs'

export async function POST(request: Request): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }
  const parsed = flagshipRegistrationSchema.safeParse(body)
  if (!parsed.success) return Response.json(validationFailure(parsed.error), { status: 422 })

  let resendConfig
  try {
    resendConfig = getResendConfig()
  } catch (error) {
    console.error(error instanceof ResendConfigurationError ? error.message : error)
    return Response.json(
      failure('INTERNAL_ERROR', 'Email verification service is not configured.'),
      { status: 500 }
    )
  }

  const repository = new FlagshipRegistrationRepository(getPrisma())
  let registration
  try {
    registration = await repository.register(parsed.data, getFlagshipRedundancyChecks())
  } catch (error) {
    if (error instanceof DuplicateFlagshipRegistrationError) {
      return Response.json(failure('ALREADY_REGISTERED', error.message), { status: 409 })
    }
    console.error(error)
    return Response.json(failure('INTERNAL_ERROR', 'An unexpected server error occurred.'), { status: 500 })
  }

  const password = generateFlagshipPassword()
  try {
    await sendFlagshipCredentialsEmail(
      {
        to: parsed.data.email.trim(),
        fullName: parsed.data.fullName.trim(),
        ctfdUsername: registration.ctfdUsername,
        password,
      },
      resendConfig
    )
  } catch (error) {
    await repository.removeById(registration.registrationId).catch((rollbackError) => {
      console.error('Failed to roll back flagship registration after email error:', rollbackError)
    })

    if (error instanceof ResendDeliveryError) {
      console.error(`Resend delivery error (${error.statusCode ?? 'network'}): ${error.message}`)
    } else {
      console.error('Unexpected email delivery error:', error)
    }

    return Response.json(
      failure('EMAIL_DELIVERY_FAILED', 'Could not send your verification email. Please try again.'),
      { status: 502 }
    )
  }

  return Response.json(success(registration), { status: 201 })
}
