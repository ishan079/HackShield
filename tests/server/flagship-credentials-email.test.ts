import { describe, expect, it } from 'vitest'
import { generateFlagshipPassword } from '@/server/ctfd/password'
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

describe('flagship credentials message builder', () => {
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
})
