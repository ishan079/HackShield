import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { getPrisma } from '@/lib/prisma'

export const OWNER_USERNAME = 'aayushrambo8@gmail.com'
export const BOOTSTRAP_ADMIN_USERNAMES = ['aayushrambo8@gmail.com', 'aayushrambo8'] as const
export const ADMIN_SESSION_COOKIE = 'hs_admin_session'
export const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const MAX_LOGIN_ATTEMPTS = 10
const SCRYPT_KEYLEN = 64

export type AdminRole = 'OWNER' | 'ADMIN'

export interface AuthenticatedAdminUser {
  id: string
  username: string
  role: AdminRole
}

interface RateLimitEntry {
  count: number
  resetAt: number
}

const loginAttempts = new Map<string, RateLimitEntry>()

export function safeEqualString(a: string, b: string): boolean {
  const aBuffer = Buffer.from(a)
  const bBuffer = Buffer.from(b)
  return aBuffer.length === bBuffer.length && timingSafeEqual(aBuffer, bBuffer)
}

export function normalizeAdminUsername(username: string): string {
  return username.trim().toLowerCase()
}

export function getAdminSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.ADMIN_PANEL_TOKEN?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    'hackshield-local-dev-session-secret'
  )
}

export function isBootstrapAdminUsername(username: string): boolean {
  const normalized = normalizeAdminUsername(username)
  return (BOOTSTRAP_ADMIN_USERNAMES as readonly string[]).includes(normalized)
}

export async function getPendingBootstrapUsernames(): Promise<string[]> {
  const existing = await getPrisma().adminUser.findMany({
    where: {
      usernameNormalized: {
        in: [...BOOTSTRAP_ADMIN_USERNAMES],
      },
    },
    select: { usernameNormalized: true },
  })
  const existingSet = new Set(existing.map((u) => u.usernameNormalized))
  return BOOTSTRAP_ADMIN_USERNAMES.filter((name) => !existingSet.has(name))
}

export async function hasOwnerAccount(): Promise<boolean> {
  const owner = await getPrisma().adminUser.findFirst({
    where: { role: 'OWNER' },
    select: { id: true },
  })
  return Boolean(owner)
}

export function hashAdminPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex')
  return `${salt}:${derived}`
}

export function verifyAdminPassword(password: string, storedHash: string): boolean {
  const colonIndex = storedHash.indexOf(':')
  if (colonIndex <= 0) return false

  const salt = storedHash.slice(0, colonIndex)
  const expectedHex = storedHash.slice(colonIndex + 1)
  if (!/^[a-f0-9]{32}$/i.test(salt) || !/^[a-f0-9]{128}$/i.test(expectedHex)) {
    return false
  }

  const derived = scryptSync(password, salt, SCRYPT_KEYLEN)
  const expected = Buffer.from(expectedHex, 'hex')
  return derived.length === expected.length && timingSafeEqual(derived, expected)
}

function signSessionPayload(userId: string, expiresAt: number, secret: string): string {
  return createHmac('sha256', secret).update(`hs-admin:${userId}:${expiresAt}`).digest('hex')
}

export function createAdminSessionCookieValue(userId: string, secret: string, now = Date.now()): string {
  const expiresAt = now + ADMIN_SESSION_TTL_MS
  const signature = signSessionPayload(userId, expiresAt, secret)
  return `${userId}.${expiresAt}.${signature}`
}

export function parseAdminSessionCookieValue(
  cookieValue: string | undefined | null,
  now = Date.now()
): { userId: string } | null {
  const secret = getAdminSessionSecret()
  if (!secret || !cookieValue) return null

  const parts = cookieValue.split('.')
  if (parts.length !== 3) return null

  const [userId, expiresRaw, suppliedSig] = parts
  if (!userId || !/^\d+$/.test(expiresRaw) || !/^[a-f0-9]{64}$/i.test(suppliedSig)) {
    return null
  }

  const expiresAt = Number(expiresRaw)
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return null

  const expectedSig = signSessionPayload(userId, expiresAt, secret)
  if (!safeEqualString(expectedSig, suppliedSig.toLowerCase())) return null

  return { userId }
}

export function readCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null
  const prefix = `${name}=`
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

export async function getAuthenticatedAdminFromCookieValue(
  cookieValue: string | undefined | null,
  now = Date.now()
): Promise<AuthenticatedAdminUser | null> {
  const parsed = parseAdminSessionCookieValue(cookieValue, now)
  if (!parsed) return null

  const user = await getPrisma().adminUser.findUnique({
    where: { id: parsed.userId },
    select: { id: true, username: true, role: true },
  })
  if (!user) return null

  return {
    id: user.id,
    username: user.username,
    role: user.role === 'OWNER' ? 'OWNER' : 'ADMIN',
  }
}

export async function getAuthenticatedAdminFromRequest(
  request: Request,
  now = Date.now()
): Promise<AuthenticatedAdminUser | null> {
  const sessionCookie = readCookieFromHeader(request.headers.get('cookie'), ADMIN_SESSION_COOKIE)
  return getAuthenticatedAdminFromCookieValue(sessionCookie, now)
}

export function isBearerAdminAuthorized(request: Request): boolean {
  const expected = process.env.ADMIN_PANEL_TOKEN?.trim()
  const supplied = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if (!expected || !supplied) return false
  return safeEqualString(expected, supplied)
}

export function allowAdminLoginAttempt(identity: string, now = Date.now()): boolean {
  const current = loginAttempts.get(identity)
  if (!current || current.resetAt <= now) {
    loginAttempts.set(identity, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return true
  }
  if (current.count >= MAX_LOGIN_ATTEMPTS) return false
  current.count += 1
  return true
}

export function resetAdminLoginRateLimitForTests(): void {
  loginAttempts.clear()
}
