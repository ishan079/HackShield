import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ADMIN_SESSION_COOKIE,
  OWNER_USERNAME,
  createAdminSessionCookieValue,
  getAdminSessionSecret,
  hashAdminPassword,
  resetAdminLoginRateLimitForTests,
} from '@/server/security/admin-auth'

interface StoredAdminUser {
  id: string
  username: string
  usernameNormalized: string
  passwordHash: string
  role: string
  createdAt: Date
  updatedAt: Date
}

const state = vi.hoisted(() => ({
  flagshipFindMany: vi.fn(),
  miniSprintFindMany: vi.fn(),
  teamsFindMany: vi.fn(),
  writeupsFindMany: vi.fn(),
  users: [] as StoredAdminUser[],
}))

vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({
    flagshipRegistration: { findMany: state.flagshipFindMany },
    miniSprintRegistration: { findMany: state.miniSprintFindMany },
    cTFdTeam: { findMany: state.teamsFindMany },
    flagshipWriteup: { findMany: state.writeupsFindMany },
    adminUser: {
      findFirst: vi.fn(async ({ where }: { where?: { role?: string } }) => {
        if (where?.role) return state.users.find((u) => u.role === where.role) ?? null
        return state.users[0] ?? null
      }),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; usernameNormalized?: string } }) => {
        if (where.id) return state.users.find((u) => u.id === where.id) ?? null
        if (where.usernameNormalized) {
          return state.users.find((u) => u.usernameNormalized === where.usernameNormalized) ?? null
        }
        return null
      }),
      findMany: vi.fn(async () => state.users),
      create: vi.fn(async ({ data }: { data: { username: string; usernameNormalized: string; passwordHash: string; role: string } }) => {
        const now = new Date()
        const created: StoredAdminUser = {
          id: `user-${state.users.length + 1}`,
          username: data.username,
          usernameNormalized: data.usernameNormalized,
          passwordHash: data.passwordHash,
          role: data.role,
          createdAt: now,
          updatedAt: now,
        }
        state.users.push(created)
        return created
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: { passwordHash: string } }) => {
        const target = state.users.find((u) => u.id === where.id)
        if (!target) throw new Error('Not found')
        target.passwordHash = data.passwordHash
        target.updatedAt = new Date()
        return target
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const idx = state.users.findIndex((u) => u.id === where.id)
        if (idx >= 0) state.users.splice(idx, 1)
        return { id: where.id }
      }),
    },
  }),
}))

import { POST as setupPost } from '@/app/api/v1/admin/setup/route'
import { POST as loginPost } from '@/app/api/v1/admin/auth/route'
import { POST as changePasswordPost } from '@/app/api/v1/admin/auth/password/route'
import { GET as registrationsGet } from '@/app/api/v1/admin/registrations/route'
import { GET as usersGet, POST as usersPost } from '@/app/api/v1/admin/users/route'
import { DELETE as userDelete } from '@/app/api/v1/admin/users/[userId]/route'

describe('admin setup, auth, password change, user management, and registrations routes', () => {
  beforeEach(() => {
    resetAdminLoginRateLimitForTests()
    state.flagshipFindMany.mockReset().mockResolvedValue([])
    state.miniSprintFindMany.mockReset().mockResolvedValue([])
    state.teamsFindMany.mockReset().mockResolvedValue([])
    state.writeupsFindMany.mockReset().mockResolvedValue([])
    state.users = []
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('allows one-time owner setup for aayushrambo8@gmail.com and locks setup afterward', async () => {
    const setupRes = await setupPost(
      new Request('http://localhost/api/v1/admin/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'initial-owner-password' }),
      })
    )
    expect(setupRes.status).toBe(201)
    const setupBody = await setupRes.json()
    expect(setupBody.data.user.username).toBe(OWNER_USERNAME)
    expect(setupBody.data.user.role).toBe('OWNER')
    expect(state.users).toHaveLength(1)

    const secondSetup = await setupPost(
      new Request('http://localhost/api/v1/admin/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'hijack-password-123' }),
      })
    )
    expect(secondSetup.status).toBe(409)
  })

  it('requires first-time password setup for aayushrambo8 and locks setup afterward', async () => {
    const preSetupLogin = await loginPost(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
        body: JSON.stringify({ username: 'aayushrambo8', password: 'any-password' }),
      })
    )
    expect(preSetupLogin.status).toBe(403)
    const preBody = await preSetupLogin.json()
    expect(preBody.error.code).toBe('PASSWORD_SETUP_REQUIRED')

    const setupRes = await setupPost(
      new Request('http://localhost/api/v1/admin/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'aayushrambo8', password: 'aayush-password-123' }),
      })
    )
    expect(setupRes.status).toBe(201)
    const setupBody = await setupRes.json()
    expect(setupBody.data.user.username).toBe('aayushrambo8')
    expect(setupBody.data.user.role).toBe('OWNER')

    const repeatSetup = await setupPost(
      new Request('http://localhost/api/v1/admin/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'aayushrambo8', password: 'hijack-password-123' }),
      })
    )
    expect(repeatSetup.status).toBe(409)

    const loginRes = await loginPost(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
        body: JSON.stringify({ username: 'aayushrambo8', password: 'aayush-password-123' }),
      })
    )
    expect(loginRes.status).toBe(200)
  })

  it('logs in owner and syncs password changes to DB', async () => {
    await setupPost(
      new Request('http://localhost/api/v1/admin/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'initial-owner-password' }),
      })
    )

    const cookieVal = createAdminSessionCookieValue(state.users[0].id, getAdminSessionSecret())
    const changeRes = await changePasswordPost(
      new Request('http://localhost/api/v1/admin/auth/password', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(cookieVal)}`,
        },
        body: JSON.stringify({
          currentPassword: 'initial-owner-password',
          newPassword: 'new-owner-password-123',
        }),
      })
    )
    expect(changeRes.status).toBe(200)

    const oldPwRes = await loginPost(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
        body: JSON.stringify({ username: OWNER_USERNAME, password: 'initial-owner-password' }),
      })
    )
    expect(oldPwRes.status).toBe(401)

    const newPwRes = await loginPost(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
        body: JSON.stringify({ username: OWNER_USERNAME, password: 'new-owner-password-123' }),
      })
    )
    expect(newPwRes.status).toBe(200)
  })

  it('allows owner to add/list/remove admins and blocks non-owners from managing users', async () => {
    const owner: StoredAdminUser = {
      id: 'owner-1',
      username: OWNER_USERNAME,
      usernameNormalized: OWNER_USERNAME,
      passwordHash: hashAdminPassword('owner-pass-123'),
      role: 'OWNER',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    state.users.push(owner)
    const ownerCookie = createAdminSessionCookieValue(owner.id, getAdminSessionSecret())

    const createRes = await usersPost(
      new Request('http://localhost/api/v1/admin/users', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(ownerCookie)}`,
        },
        body: JSON.stringify({ username: 'volunteer@iitp.ac.in', password: 'volunteer-pass-123' }),
      })
    )
    expect(createRes.status).toBe(201)
    const createdBody = await createRes.json()
    expect(createdBody.data.user.role).toBe('ADMIN')

    const newAdminId = createdBody.data.user.id
    const adminCookie = createAdminSessionCookieValue(newAdminId, getAdminSessionSecret())

    const forbiddenList = await usersGet(
      new Request('http://localhost/api/v1/admin/users', {
        method: 'GET',
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(adminCookie)}` },
      })
    )
    expect(forbiddenList.status).toBe(403)

    const ownerList = await usersGet(
      new Request('http://localhost/api/v1/admin/users', {
        method: 'GET',
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(ownerCookie)}` },
      })
    )
    expect(ownerList.status).toBe(200)
    const listBody = await ownerList.json()
    expect(listBody.data.users).toHaveLength(2)

    const delRes = await userDelete(
      new Request(`http://localhost/api/v1/admin/users/${newAdminId}`, {
        method: 'DELETE',
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(ownerCookie)}` },
      }),
      { params: Promise.resolve({ userId: newAdminId }) }
    )
    expect(delRes.status).toBe(200)
    expect(state.users).toHaveLength(1)
  })

  it('returns registrations with stats when authorized via DB session cookie', async () => {
    const owner: StoredAdminUser = {
      id: 'owner-1',
      username: OWNER_USERNAME,
      usernameNormalized: OWNER_USERNAME,
      passwordHash: hashAdminPassword('owner-pass-123'),
      role: 'OWNER',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    state.users.push(owner)

    state.flagshipFindMany.mockResolvedValue([
      {
        id: 'reg-1',
        fullName: 'Alice Sharma',
        rollNumber: '2401CS01',
        subject: 'CSE',
        semester: 3,
        mobileNumber: '9876543210',
        email: 'alice@iitp.ac.in',
        ctfdUsername: 'alice_ctf',
        ctfdUserId: '42',
        ctfdProvisionedAt: new Date('2026-12-08T10:00:00.000Z'),
        credentialsEmailSentAt: new Date('2026-12-08T10:01:00.000Z'),
        resendEmailId: 're_123',
        status: 'REGISTERED',
        registeredAt: new Date('2026-12-08T09:55:00.000Z'),
      },
    ])

    state.teamsFindMany.mockResolvedValue([{ id: 12, name: 'Red Team' }, { id: 13, name: 'Blue Team' }])
    state.writeupsFindMany.mockResolvedValue([{ teamId: 12, teamName: 'Red Team' }])
    const cookieVal = createAdminSessionCookieValue(owner.id, getAdminSessionSecret())
    const res = await registrationsGet(
      new Request('http://localhost/api/v1/admin/registrations', {
        method: 'GET',
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(cookieVal)}` },
      })
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.writeups).toEqual({
      submitted: 1,
      teams: [
        { id: 13, name: 'Blue Team', submitted: false },
        { id: 12, name: 'Red Team', submitted: true },
      ],
    })
    expect(body.data.stats.flagship).toEqual({
      total: 1,
      emailed: 1,
      pendingProvision: 0,
      needsReview: 0,
      active: 1,
    })
  })
})
