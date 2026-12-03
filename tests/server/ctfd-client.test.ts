import { describe, expect, it, vi } from 'vitest'
import { createCTFdUser, CTFdRequestError, getCTFdConfig } from '@/server/ctfd/client'

describe('CTFd client', () => {
  it('requires the server-only token', () => {
    expect(() => getCTFdConfig({})).toThrow('CTFD_API_TOKEN is not configured.')
  })

  it('accepts only HTTP 200 with success: true when creating an account', async () => {
    const config = { apiToken: 'token', baseUrl: 'https://ctfd.test' }
    const accepted = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: { id: 42 } }), { status: 200 }))
    await expect(createCTFdUser({ name: 'test.user', email: 'test@iitp.ac.in', password: 'A1!bcDef' }, config, accepted)).resolves.toEqual({ id: '42' })

    const wrongStatus = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: { id: 42 } }), { status: 201 }))
    await expect(createCTFdUser({ name: 'test.user', email: 'test@iitp.ac.in', password: 'A1!bcDef' }, config, wrongStatus)).rejects.toBeInstanceOf(CTFdRequestError)

    const rejected = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: false }), { status: 200 }))
    await expect(createCTFdUser({ name: 'test.user', email: 'test@iitp.ac.in', password: 'A1!bcDef' }, config, rejected)).rejects.toBeInstanceOf(CTFdRequestError)
  })
})
