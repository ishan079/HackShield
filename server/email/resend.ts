export class ResendConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ResendConfigurationError'
  }
}

export class ResendDeliveryError extends Error {
  readonly statusCode?: number

  constructor(message: string, statusCode?: number) {
    super(message)
    this.name = 'ResendDeliveryError'
    this.statusCode = statusCode
  }
}

export interface ResendConfig {
  apiKey: string
  fromEmail: string
  idempotencyKey?: string
  replyTo?: string
}

export interface ResendEmailPayload {
  to: string | string[]
  subject: string
  html: string
  text: string
}

const RESEND_EMAILS_ENDPOINT = 'https://api.resend.com/emails'
const RESEND_TIMEOUT_MS = 10_000

export function getResendConfig(environment: NodeJS.ProcessEnv = process.env): ResendConfig {
  const apiKey = environment.RESEND_API_KEY?.trim()
  const fromEmail = environment.RESEND_FROM_EMAIL?.trim()
  const replyTo = environment.RESEND_REPLY_TO?.trim()

  if (!apiKey) {
    throw new ResendConfigurationError('RESEND_API_KEY is not configured.')
  }
  if (!fromEmail) {
    throw new ResendConfigurationError('RESEND_FROM_EMAIL is not configured.')
  }

  return {
    apiKey,
    fromEmail,
    ...(replyTo ? { replyTo } : {}),
  }
}

export async function sendResendEmail(
  payload: ResendEmailPayload,
  config: ResendConfig = getResendConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<{ id: string }> {
  const recipients = Array.isArray(payload.to) ? payload.to : [payload.to]

  let response: Response
  try {
    response = await fetchImpl(RESEND_EMAILS_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        ...(config.idempotencyKey ? { 'Idempotency-Key': config.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: config.fromEmail,
        to: recipients,
        ...(config.replyTo ? { reply_to: config.replyTo } : {}),
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    })
  } catch (error) {
    throw new ResendDeliveryError(
      error instanceof Error ? error.message : 'Failed to connect to Resend API.'
    )
  }

  let responseBody: Record<string, unknown> | null = null
  try {
    responseBody = (await response.json()) as Record<string, unknown>
  } catch {
    responseBody = null
  }

  if (!response.ok) {
    const apiMessage =
      typeof responseBody?.message === 'string'
        ? responseBody.message
        : `Resend API rejected email with status ${response.status}.`
    throw new ResendDeliveryError(apiMessage, response.status)
  }

  const emailId = responseBody?.id
  if (typeof emailId !== 'string' || !emailId.trim()) {
    throw new ResendDeliveryError('Resend accepted the request without an email ID.', response.status)
  }
  return { id: emailId }
}
