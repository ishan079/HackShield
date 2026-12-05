import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import { createCTFdUser, CTFdRequestError, getCTFdConfig, type CTFdConfig } from '@/server/ctfd/client'
import { generateFlagshipPassword } from '@/server/ctfd/password'
import {
  EmailConfigurationError,
  EmailDeliveryError,
  getMailerConfig,
  sendEmail,
  type MailerConfig,
} from '@/server/email/mailer'
import { buildFlagshipCredentialsEmail } from '@/server/email/messages/flagship-credentials'
import {
  flagshipRegistrationSchema,
  getFlagshipRedundancyChecks,
  isFlagshipAutoEmailEnabled,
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

  const autoEmailEnabled = isFlagshipAutoEmailEnabled()
  let mailerConfig: MailerConfig | null = null
  if (autoEmailEnabled) {
    try {
      mailerConfig = getMailerConfig()
    } catch (error) {
      console.error(error instanceof EmailConfigurationError ? error.message : error)
      return Response.json(
        failure('INTERNAL_ERROR', 'Email service is not configured.'),
        { status: 500 }
      )
    }
  }

  let ctfdConfig: CTFdConfig | null = null
  if (autoEmailEnabled && process.env.CTFD_API_TOKEN?.trim()) {
    ctfdConfig = getCTFdConfig()
  }

  const repository = new FlagshipRegistrationRepository(getPrisma())
  let registration
  try {
    registration = await repository.register(parsed.data, getFlagshipRedundancyChecks())
    console.info('Flagship registration saved', { registrationId: registration.registrationId })
  } catch (error) {
    if (error instanceof DuplicateFlagshipRegistrationError) {
      return Response.json(
        failure(
          'ALREADY_REGISTERED',
          error.message,
          error.field ? [{ field: error.field, issue: error.message }] : undefined
        ),
        { status: 409 }
      )
    }
    console.error('Flagship registration could not be saved.')
    return Response.json(failure('INTERNAL_ERROR', 'An unexpected server error occurred.'), { status: 500 })
  }

  if (!autoEmailEnabled || !mailerConfig) {
    return Response.json(success(registration), { status: 201 })
  }

  const password = generateFlagshipPassword()
  let ctfdProvisioned = false
  if (ctfdConfig) {
    try {
      const { id: ctfdUserId } = await createCTFdUser(
        {
          name: registration.ctfdUsername,
          email: parsed.data.email.trim(),
          password,
        },
        ctfdConfig
      )
      await repository.markCtfdProvisioned(registration.registrationId, ctfdUserId)
      ctfdProvisioned = true
    } catch (error) {
      await repository.removeById(registration.registrationId).catch((rollbackError) => {
        console.error('Failed to roll back flagship registration after CTFd error:', rollbackError)
      })
      console.error(
        'CTFd provisioning failed during registration:',
        error instanceof CTFdRequestError ? error.statusCode : 'unexpected'
      )
      return Response.json(
        failure('CTFD_PROVISIONING_FAILED', 'Username not available. Try a different username'),
        { status: 502 }
      )
    }
  }

  const message = buildFlagshipCredentialsEmail({
    fullName: parsed.data.fullName.trim(),
    ctfdUsername: registration.ctfdUsername,
    password,
  })

  try {
    const delivery = await sendEmail(
      {
        to: parsed.data.email.trim(),
        subject: message.subject,
        html: message.html,
        text: message.text,
      },
      mailerConfig
    )
    await repository.markCredentialsEmailSent(registration.registrationId, delivery.id)
    console.info('Flagship registration email accepted', {
      registrationId: registration.registrationId,
      emailId: delivery.id,
    })
  } catch (error) {
    if (!ctfdProvisioned) {
      await repository.removeById(registration.registrationId).catch((rollbackError) => {
        console.error('Failed to roll back flagship registration after email error:', rollbackError)
      })
    }

    if (error instanceof EmailDeliveryError) {
      console.error(`Email delivery error (${error.statusCode ?? 'network'}): ${error.message}`)
    } else {
      console.error('Unexpected email delivery error:', error)
    }

    return Response.json(
      failure('EMAIL_DELIVERY_FAILED', 'Could not send your credentials email. Please try again.'),
      { status: 502 }
    )
  }

  return Response.json(success(registration), { status: 201 })
}
