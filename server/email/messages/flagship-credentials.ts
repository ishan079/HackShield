const CTFD_LOGIN_URL = 'https://hackshield.stciitphybrid.in/ctf/defendthevillage/login'
const DISCORD_INVITE_URL = 'https://hackshield.stciitphybrid.in/discord'
const WHATSAPP_INVITE_URL = 'https://hackshield.stciitphybrid.in/ctf/defendthevillage/whatsapp'
const EMAIL_BUTTON_STYLE = 'display:inline-block;background:#0ea5e9;border-radius:8px;padding:10px 14px;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;'
const DISCORD_INVITE_TEXT = 'Join our official Discord debug channel'
const WHATSAPP_INVITE_TEXT = 'Make sure to join our official WhatsApp group for further updates'
const TEAM_FORMATION_TEXT = 'Team formation updates will be shared closer to the event.'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export interface FlagshipCredentialsMessageInput {
  fullName: string
  ctfdUsername: string
  password: string
}

export interface FlagshipCredentialsMessage {
  subject: string
  html: string
  text: string
}

/**
 * Builds the subject, plain-text, and HTML bodies for a participant's
 * Defend The Village CTFd credentials message.
 */
export function buildFlagshipCredentialsEmail(
  input: FlagshipCredentialsMessageInput
): FlagshipCredentialsMessage {
  const safeName = escapeHtml(input.fullName)
  const safeUsername = escapeHtml(input.ctfdUsername)
  const safePassword = escapeHtml(input.password)

  const subject = 'Defend The Village CTF — Email Verified & Credentials'

  const text = [
    `Hi ${input.fullName},`,
    '',
    'Your institute email has been verified and your registration for Defend The Village (HackShield CTF, IIT Patna) is complete.',
    '',
    'Your CTF Credentials:',
    `Username: ${input.ctfdUsername}`,
    `Password: ${input.password}`,
    '',
    'Please keep this email for your records.',
    `Your password is temporary: CTFd will ask you to change it after you log in.`,
    `Log in at: ${CTFD_LOGIN_URL}`,
    '',
    `${DISCORD_INVITE_TEXT} at: ${DISCORD_INVITE_URL}`,
    `${WHATSAPP_INVITE_TEXT}: ${WHATSAPP_INVITE_URL}`,
    TEAM_FORMATION_TEXT,
    '',
    '— Team HackShield, IIT Patna',
  ].join('\n')

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#0b0f14;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f14;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#111827;border:1px solid #1f2937;border-radius:16px;padding:32px;">
            <tr>
              <td>
                <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#38bdf8;font-weight:700;">
                  HackShield &middot; IIT Patna
                </p>
                <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#ffffff;">
                  Defend The Village Registration Verified
                </h1>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#cbd5e1;">
                  Hi ${safeName},<br />
                  Your institute email has been verified and your registration for <strong>Defend The Village</strong> is confirmed. Here are your credentials:
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f14;border:1px solid #334155;border-radius:12px;padding:18px 20px;margin:0 0 22px;">
                  <tr>
                    <td style="padding:0 0 12px;">
                      <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#94a3b8;margin-bottom:4px;">
                        Username
                      </div>
                      <div style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:16px;font-weight:700;color:#ffffff;">
                        ${safeUsername}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding-top:12px;border-top:1px solid #1e293b;">
                      <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#94a3b8;margin-bottom:4px;">
                        Password
                      </div>
                      <div style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:16px;font-weight:700;color:#38bdf8;">
                        ${safePassword}
                      </div>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#94a3b8;">
                  Please save this email for your records. This is a temporary password: CTFd will ask you to change it after you log in.
                </p>
                <p style="margin:0 0 18px;">
                  <a href="${CTFD_LOGIN_URL}" style="${EMAIL_BUTTON_STYLE}">Open HackShield CTFd</a>
                </p>
                <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#cbd5e1;">
                  ${DISCORD_INVITE_TEXT}.
                </p>
                <p style="margin:0 0 18px;">
                  <a href="${DISCORD_INVITE_URL}" style="${EMAIL_BUTTON_STYLE}">Join Discord</a>
                </p>
                <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#cbd5e1;">
                  ${WHATSAPP_INVITE_TEXT}.
                </p>
                <p style="margin:0 0 18px;">
                  <a href="${WHATSAPP_INVITE_URL}" style="${EMAIL_BUTTON_STYLE}">Join WhatsApp</a>
                </p>
                <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#cbd5e1;">
                  ${TEAM_FORMATION_TEXT}
                </p>
                <p style="margin:0;font-size:13px;color:#64748b;">
                  &mdash; HackShield Team, IIT Patna
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  return { subject, html, text }
}
