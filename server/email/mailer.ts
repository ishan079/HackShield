export class EmailConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EmailConfigurationError'
  }
}

export class EmailDeliveryError extends Error {
  readonly statusCode?: number

  constructor(message: string, statusCode?: number) {
    super(message)
    this.name = 'EmailDeliveryError'
    this.statusCode = statusCode
  }
}

export interface MailerConfig {
  apiKey: string
  fromEmail: string
  replyTo?: string
  idempotencyKey?: string
}

export interface EmailPayload {
  to: string | string[]
  subject: string
  html: string
  text: string
}

const RESEND_EMAILS_ENDPOINT = 'https://api.resend.com/emails'
const MAILER_TIMEOUT_MS = 10_000

/**
 * Reads and validates mail transport configuration from environment variables.
 */
export function getMailerConfig(environment: NodeJS.ProcessEnv = process.env): MailerConfig {
  const apiKey = environment.RESEND_API_KEY?.trim()
  const fromEmail = environment.RESEND_FROM_EMAIL?.trim()
  const replyTo = environment.RESEND_REPLY_TO?.trim()

  if (!apiKey) {
    throw new EmailConfigurationError('RESEND_API_KEY is not configured.')
  }
  if (!fromEmail) {
    throw new EmailConfigurationError('RESEND_FROM_EMAIL is not configured.')
  }

  return {
    apiKey,
    fromEmail,
    ...(replyTo ? { replyTo } : {}),
  }
}

/**
 * Sends a transactional email message using the configured mail provider.
 */
export async function sendEmail(
  payload: EmailPayload,
  config: MailerConfig = getMailerConfig(),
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
      signal: AbortSignal.timeout(MAILER_TIMEOUT_MS),
    })
  } catch (error) {
    throw new EmailDeliveryError(
      error instanceof Error ? error.message : 'Failed to connect to mail provider.'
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
        : `Mail provider rejected email with status ${response.status}.`
    throw new EmailDeliveryError(apiMessage, response.status)
  }

  const emailId = responseBody?.id
  if (typeof emailId !== 'string' || !emailId.trim()) {
    throw new EmailDeliveryError('Mail provider accepted the request without an email ID.', response.status)
  }

  return { id: emailId }
}
