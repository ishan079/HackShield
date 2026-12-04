import { createHash } from 'node:crypto'
import { sendFlagshipCredentialsEmail } from '@/server/email/flagship-credentials'
import { getResendConfig, ResendDeliveryError } from '@/server/email/resend'
import { isProvisioningAuthorized } from '@/server/security/flagship-provisioning-auth'

export const runtime = 'nodejs'

// Only the two agreed addresses can receive this test. Keep their addresses out of source control.
const recipients = new Map([
  ['3ff06250fbd20535bf59930e6fbe61469d09c02f4d67b420cf27af1f31e194e6', 'Anurag'],
  ['87dd08c29d8a75191619a1bc9845a0e5465dca43c5bdbb22e565aad15cb638c9', 'Himanshu'],
])

export async function POST(request: Request): Promise<Response> {
  if (!isProvisioningAuthorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const to = typeof body?.to === 'string' ? body.to.trim().toLowerCase() : ''
  const recipient = recipients.get(createHash('sha256').update(to).digest('hex'))
  if (!recipient) return Response.json({ error: 'Unknown test recipient' }, { status: 400 })

  try {
    const result = await sendFlagshipCredentialsEmail({
      to,
      fullName: `${recipient} (delivery test only)`,
      ctfdUsername: 'delivery-test-only',
      password: 'Dummy-Test-Only!',
    }, {
      ...getResendConfig(),
      idempotencyKey: `flagship-vercel-template-test-20261204/${recipient}`,
    })
    return Response.json({ resendEmailId: result.id })
  } catch (error) {
    console.error('Flagship test email failed', { status: error instanceof ResendDeliveryError ? error.statusCode : undefined })
    return Response.json({ error: 'Test send failed' }, { status: 502 })
  }
}
