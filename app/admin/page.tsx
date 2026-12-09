import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import AdminRegistrationsPanel from '@/components/AdminRegistrationsPanel'
import {
  ADMIN_SESSION_COOKIE,
  getAuthenticatedAdminFromCookieValue,
  getPendingBootstrapUsernames,
  hasOwnerAccount,
} from '@/server/security/admin-auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin — Registrations | HackShield',
  robots: {
    index: false,
    follow: false,
  },
}

export default async function AdminPage() {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value
  const [hasOwner, user, pendingSetupUsernames] = await Promise.all([
    hasOwnerAccount(),
    getAuthenticatedAdminFromCookieValue(sessionCookie),
    getPendingBootstrapUsernames(),
  ])

  return (
    <AdminRegistrationsPanel
      initialHasOwner={hasOwner}
      initialUser={user}
      initialPendingSetupUsernames={pendingSetupUsernames}
    />
  )
}
