import { describe, expect, it, vi } from 'vitest'
import { generateFlagshipPassword } from '@/server/ctfd/password'
import {
  EmailConfigurationError,
  EmailDeliveryError,
  getMailerConfig,
  sendEmail,
} from '@/server/email/mailer'
import { buildFlagshipCredentialsEmail } from '@/server/email/messages/flagship-credentials'

describe('flagship password generator', () => {
  it('generates an 8-character password mixing uppercase, lowercase, digits, and special characters', () => {
    const samples = Array.from({ length: 40 }, () => generateFlagshipPassword())

    for (const password of samples) {
      expect(password).toHaveLength(8)
      expect(password).toMatch(/[A-Z]/)
      expect(password).toMatch(/[a-z]/)
      expect(password).toMatch(/[0-9]/)
      expect(password).toMatch(/[!@#$%*?_\-+=]/)
    }

    expect(new Set(samples).size).toBeGreaterThan(35)
  })
})

describe('mailer and credentials message builder', () => {
  it('requires RESEND_API_KEY and RESEND_FROM_EMAIL and reads optional RESEND_REPLY_TO', () => {
    expect(() => getMailerConfig({ NODE_ENV: 'test' })).toThrow(EmailConfigurationError)
    expect(() => getMailerConfig({ NODE_ENV: 'test', RESEND_API_KEY: 're_test' })).toThrow(
      EmailConfigurationError
    )

    expect(
      getMailerConfig({
        NODE_ENV: 'test',
        RESEND_API_KEY: ' re_test_123 ',
        RESEND_FROM_EMAIL: ' HackShield <noreply@iitp.ac.in> ',
        RESEND_REPLY_TO: ' hackshield@iitp.ac.in ',
      })
    ).toEqual({
      apiKey: 're_test_123',
      fromEmail: 'HackShield <noreply@iitp.ac.in>',
      replyTo: 'hackshield@iitp.ac.in',
    })
  })

  it('escapes HTML values in the generated email body and includes username and password', () => {
    const email = buildFlagshipCredentialsEmail({
      fullName: 'Aayush <Admin>',
      ctfdUsername: 'aayush.01',
      password: 'A7!k9*Zm',
    })

    expect(email.subject).toContain('Defend The Village')
    expect(email.html).toContain('Aayush &lt;Admin&gt;')
    expect(email.html).toContain('aayush.01')
    expect(email.html).toContain('A7!k9*Zm')
    expect(email.text).toContain('Username: aayush.01')
    expect(email.text).toContain('Password: A7!k9*Zm')
  })

  it('posts the built message via sendEmail and surfaces delivery errors cleanly', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'email_123' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    )

    const message = buildFlagshipCredentialsEmail({
      fullName: 'Test Student',
      ctfdUsername: 'test.student',
      password: 'A7!k9*Zm',
    })

    const result = await sendEmail(
      {
        to: 'student@iitp.ac.in',
        subject: message.subject,
        html: message.html,
        text: message.text,
      },
      {
        apiKey: 're_test_key',
        fromEmail: 'HackShield <noreply@hackshield.test>',
        replyTo: 'support@hackshield.test',
      },
      fetchMock as unknown as typeof fetch
    )

    expect(result).toEqual({ id: 'email_123' })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    expect(options.method).toBe('POST')
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer re_test_key',
      'Content-Type': 'application/json',
    })

    const sentBody = JSON.parse(options.body as string) as Record<string, unknown>
    expect(sentBody).toMatchObject({
      from: 'HackShield <noreply@hackshield.test>',
      to: ['student@iitp.ac.in'],
      reply_to: 'support@hackshield.test',
    })
    expect(sentBody.html).toContain('test.student')
    expect(sentBody.html).toContain('A7!k9*Zm')

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Invalid API key' }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      })
    )

    await expect(
      sendEmail(
        {
          to: 'student@iitp.ac.in',
          subject: message.subject,
          html: message.html,
          text: message.text,
        },
        {
          apiKey: 're_bad_key',
          fromEmail: 'HackShield <noreply@hackshield.test>',
        },
        fetchMock as unknown as typeof fetch
      )
    ).rejects.toBeInstanceOf(EmailDeliveryError)
  })
})
