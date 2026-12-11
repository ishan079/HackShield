'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import type {
  AdminFlagshipRegistrationItem,
  AdminMiniSprintRegistrationItem,
  AdminRegistrationsPayload,
} from '@/app/api/v1/admin/registrations/route'
import type { AuthenticatedAdminUser } from '@/server/security/admin-auth'
import '@/app/admin/admin.css'

interface AdminRegistrationsPanelProps {
  initialHasOwner: boolean
  initialUser: AuthenticatedAdminUser | null
  initialPendingSetupUsernames?: string[]
}

interface AdminUserRow {
  id: string
  username: string
  role: 'OWNER' | 'ADMIN'
  createdAt: string
  updatedAt: string
}

type EventTab = 'flagship' | 'mini' | 'writeups' | 'admins'
type ProvisionFilter = 'all' | 'emailed' | 'pending' | 'needs_review'

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`
  }
  return neutralized
}

function extractApiErrorMessage(json: unknown, fallback: string): string {
  const err = (json as { error?: { message?: string; details?: { issue?: string }[] } } | null)?.error
  if (!err) return fallback
  if (Array.isArray(err.details) && err.details.length > 0) {
    const issues = err.details.map((d) => d.issue).filter(Boolean).join(' ')
    if (issues) return issues
  }
  return err.message || fallback
}

function ProvisionBadge({ state }: { state: AdminFlagshipRegistrationItem['provisioningState'] }) {
  if (state === 'emailed') {
    return <span className="hs-admin-badge hs-admin-badge-green">Emailed</span>
  }
  if (state === 'needs_review') {
    return <span className="hs-admin-badge hs-admin-badge-red">Needs Review</span>
  }
  return <span className="hs-admin-badge hs-admin-badge-amber">Pending</span>
}

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  return (
    <button
      type="button"
      className="hs-admin-copy-btn"
      onClick={handleCopy}
      title={`Copy ${label ?? value}`}
      aria-label={`Copy ${label ?? value}`}
    >
      <span>{value}</span>
      {copied ? <Check size={13} color="var(--color-green)" /> : <Copy size={13} style={{ opacity: 0.6 }} />}
    </button>
  )
}

export default function AdminRegistrationsPanel({
  initialHasOwner,
  initialUser,
  initialPendingSetupUsernames = [],
}: AdminRegistrationsPanelProps) {
  const [hasOwner, setHasOwner] = useState(initialHasOwner)
  const [pendingSetupUsernames, setPendingSetupUsernames] = useState<string[]>(initialPendingSetupUsernames)
  const [setupUsername, setSetupUsername] = useState<string | null>(null)
  const [user, setUser] = useState<AuthenticatedAdminUser | null>(initialUser)
  const [usernameInput, setUsernameInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(false)

  const [data, setData] = useState<AdminRegistrationsPayload | null>(null)
  const [loadingData, setLoadingData] = useState(false)
  const [dataError, setDataError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<EventTab>('flagship')
  const [searchQuery, setSearchQuery] = useState('')
  const [provisionFilter, setProvisionFilter] = useState<ProvisionFilter>('all')

  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'error' | 'success'; message: string } | null>(null)
  const [passwordSaving, setPasswordSaving] = useState(false)

  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [usersError, setUsersError] = useState<string | null>(null)
  const [newAdminUsername, setNewAdminUsername] = useState('')
  const [newAdminPassword, setNewAdminPassword] = useState('')
  const [creatingUser, setCreatingUser] = useState(false)
  const [createUserStatus, setCreateUserStatus] = useState<{ type: 'error' | 'success'; message: string } | null>(null)

  const fetchRegistrations = useCallback(async () => {
    setLoadingData(true)
    setDataError(null)
    try {
      const response = await fetch('/api/v1/admin/registrations', {
        method: 'GET',
        cache: 'no-store',
      })
      const json = await response.json().catch(() => null)
      if (response.status === 401) {
        setUser(null)
        setData(null)
        return
      }
      if (!response.ok || !json?.success) {
        setDataError(json?.error?.message ?? 'Failed to load registrations.')
        return
      }
      setData(json.data as AdminRegistrationsPayload)
    } catch {
      setDataError('Network error while loading registrations.')
    } finally {
      setLoadingData(false)
    }
  }, [])

  const fetchAdminUsers = useCallback(async () => {
    setLoadingUsers(true)
    setUsersError(null)
    try {
      const response = await fetch('/api/v1/admin/users', {
        method: 'GET',
        cache: 'no-store',
      })
      const json = await response.json().catch(() => null)
      if (!response.ok || !json?.success) {
        setUsersError(json?.error?.message ?? 'Failed to load admin users.')
        return
      }
      setAdminUsers((json.data?.users ?? []) as AdminUserRow[])
    } catch {
      setUsersError('Network error while loading admin users.')
    } finally {
      setLoadingUsers(false)
    }
  }, [])

  useEffect(() => {
    if (user) {
      void fetchRegistrations()
      if (user.role === 'OWNER') {
        void fetchAdminUsers()
      }
    }
  }, [user, fetchRegistrations, fetchAdminUsers])

  const handleSetupOwner = async (event: FormEvent) => {
    event.preventDefault()
    setAuthError(null)
    if (passwordInput.length < 8) {
      setAuthError('Password must be at least 8 characters.')
      return
    }
    if (passwordInput !== setupConfirmPassword) {
      setAuthError('Passwords do not match.')
      return
    }

    setAuthLoading(true)
    const targetUsername = setupUsername ?? 'aayushrambo8@gmail.com'
    try {
      const response = await fetch('/api/v1/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(setupUsername ? { username: setupUsername } : {}),
          password: passwordInput,
        }),
      })
      const json = await response.json().catch(() => null)
      if (!response.ok || !json?.success) {
        setAuthError(json?.error?.message ?? 'Owner setup failed.')
        if (response.status === 409) {
          setHasOwner(true)
          setPendingSetupUsernames((prev) => prev.filter((name) => name !== targetUsername))
          setSetupUsername(null)
        }
        return
      }
      setPendingSetupUsernames((prev) => prev.filter((name) => name !== targetUsername))
      setSetupUsername(null)
      setUsernameInput('')
      setPasswordInput('')
      setSetupConfirmPassword('')
      setHasOwner(true)
      setUser(json.data.user as AuthenticatedAdminUser)
    } catch {
      setAuthError('Network error while setting up owner account.')
    } finally {
      setAuthLoading(false)
    }
  }

  const normalizedLoginUsername = usernameInput.trim().toLowerCase()
  const isPendingSetupLogin = pendingSetupUsernames.includes(normalizedLoginUsername)

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault()
    setAuthError(null)
    if (isPendingSetupLogin) {
      setSetupUsername(normalizedLoginUsername)
      setPasswordInput('')
      setSetupConfirmPassword('')
      return
    }

    setAuthLoading(true)
    try {
      const response = await fetch('/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput, password: passwordInput }),
      })
      const json = await response.json().catch(() => null)
      if (!response.ok || !json?.success) {
        if (json?.error?.code === 'PASSWORD_SETUP_REQUIRED') {
          setSetupUsername(normalizedLoginUsername)
          setPasswordInput('')
          setSetupConfirmPassword('')
          return
        }
        setAuthError(json?.error?.message ?? 'Authentication failed.')
        return
      }
      setUsernameInput('')
      setPasswordInput('')
      setUser(json.data.user as AuthenticatedAdminUser)
    } catch {
      setAuthError('Network error while signing in.')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/v1/admin/auth', { method: 'DELETE' })
    } finally {
      setUser(null)
      setUsernameInput('')
      setPasswordInput('')
      setData(null)
      setAdminUsers([])
      setShowPasswordModal(false)
      setActiveTab('flagship')
    }
  }

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault()
    setPasswordStatus(null)
    if (newPassword.length < 8) {
      setPasswordStatus({ type: 'error', message: 'New password must be at least 8 characters.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', message: 'New passwords do not match.' })
      return
    }

    setPasswordSaving(true)
    try {
      const response = await fetch('/api/v1/admin/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const json = await response.json().catch(() => null)
      if (!response.ok || !json?.success) {
        setPasswordStatus({ type: 'error', message: json?.error?.message ?? 'Could not update password.' })
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordStatus({ type: 'success', message: 'Password updated and synced to database.' })
    } catch {
      setPasswordStatus({ type: 'error', message: 'Network error while updating password.' })
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleCreateAdminUser = async (event: FormEvent) => {
    event.preventDefault()
    setCreateUserStatus(null)
    setCreatingUser(true)
    try {
      const response = await fetch('/api/v1/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: newAdminUsername, password: newAdminPassword }),
      })
      const json = await response.json().catch(() => null)
      if (!response.ok || !json?.success) {
        setCreateUserStatus({
          type: 'error',
          message: extractApiErrorMessage(json, 'Could not add admin user.'),
        })
        return
      }
      setNewAdminUsername('')
      setNewAdminPassword('')
      setCreateUserStatus({ type: 'success', message: `Added admin "${json.data.user.username}".` })
      await fetchAdminUsers()
    } catch {
      setCreateUserStatus({ type: 'error', message: 'Network error while creating admin user.' })
    } finally {
      setCreatingUser(false)
    }
  }

  const handleDeleteAdminUser = async (userId: string, username: string) => {
    setUsersError(null)
    try {
      const response = await fetch(`/api/v1/admin/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      })
      const json = await response.json().catch(() => null)
      if (!response.ok || !json?.success) {
        setUsersError(json?.error?.message ?? `Could not remove ${username}.`)
        return
      }
      await fetchAdminUsers()
    } catch {
      setUsersError('Network error while removing admin user.')
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredFlagship = useMemo(() => {
    if (!data) return []
    return data.flagship.filter((item) => {
      if (provisionFilter !== 'all' && item.provisioningState !== provisionFilter) {
        return false
      }
      if (!normalizedQuery) return true
      return (
        item.fullName.toLowerCase().includes(normalizedQuery) ||
        item.rollNumber.toLowerCase().includes(normalizedQuery) ||
        item.email.toLowerCase().includes(normalizedQuery) ||
        item.ctfdUsername.toLowerCase().includes(normalizedQuery) ||
        item.mobileNumber.toLowerCase().includes(normalizedQuery) ||
        item.subject.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [data, provisionFilter, normalizedQuery])

  const filteredMiniSprints = useMemo(() => {
    if (!data) return []
    return data.miniSprints.filter((item) => {
      if (!normalizedQuery) return true
      return (
        (item.fullName ?? '').toLowerCase().includes(normalizedQuery) ||
        (item.rollNumber ?? '').toLowerCase().includes(normalizedQuery) ||
        item.email.toLowerCase().includes(normalizedQuery) ||
        item.pwnUsername.toLowerCase().includes(normalizedQuery) ||
        (item.mobileNumber ?? '').toLowerCase().includes(normalizedQuery) ||
        (item.subject ?? '').toLowerCase().includes(normalizedQuery) ||
        item.sprintTitle.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [data, normalizedQuery])

  const handleExportCsv = () => {
    if (activeTab === 'flagship') {
      const headers = [
        'Full Name',
        'Roll Number',
        'Subject',
        'Semester',
        'Mobile',
        'Email',
        'CTFd Username',
        'CTFd User ID',
        'Status',
        'Provisioning State',
        'Registered At',
      ]
      const rows = filteredFlagship.map((row) => [
        row.fullName,
        row.rollNumber,
        row.subject,
        row.semester,
        row.mobileNumber,
        row.email,
        row.ctfdUsername,
        row.ctfdUserId ?? '',
        row.status,
        row.provisioningState,
        row.registeredAt,
      ])
      downloadCsv('flagship-registrations.csv', headers, rows)
      return
    }

    if (activeTab === 'mini') {
      const headers = [
        'Sprint',
        'Full Name',
        'Roll Number',
        'Subject',
        'Semester',
        'Mobile',
        'Email',
        'pwn.college Username',
        'Status',
        'Registered At',
      ]
      const rows = filteredMiniSprints.map((row) => [
        row.sprintTitle,
        row.fullName ?? '',
        row.rollNumber ?? '',
        row.subject ?? '',
        row.semester ?? '',
        row.mobileNumber ?? '',
        row.email,
        row.pwnUsername,
        row.status,
        row.registeredAt,
      ])
      downloadCsv('mini-sprint-registrations.csv', headers, rows)
    }
  }

  if ((!hasOwner || setupUsername) && !user) {
    const activeSetupUsername = setupUsername ?? 'aayushrambo8@gmail.com'
    return (
      <main id="main-content" className="hs-admin-shell">
        <section style={{ width: 'min(460px, 100%)', margin: '40px auto 0' }}>
          <div className="hs-glass-card" style={{ padding: 'clamp(24px, 5vw, 36px)' }}>
            <p
              style={{
                color: 'var(--accent)',
                fontFamily: 'var(--font-mono)',
                fontWeight: 800,
                fontSize: '0.75rem',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                marginBottom: '8px',
              }}
            >
              First-Time Owner Setup
            </p>
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.6rem, 5vw, 2.1rem)',
                fontWeight: 800,
                margin: 0,
              }}
            >
              Set Owner Password
            </h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '8px', fontSize: '0.92rem', opacity: 0.85 }}>
              Create your password for{' '}
              <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{activeSetupUsername}</code>.
              It will be saved in the database.
            </p>

            <form
              onSubmit={handleSetupOwner}
              style={{ marginTop: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Owner Username
                </span>
                <input
                  type="text"
                  className="hs-admin-input"
                  style={{ paddingLeft: '12px', paddingRight: '12px', opacity: 0.75 }}
                  value={activeSetupUsername}
                  readOnly
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  New Password (min 8 chars)
                </span>
                <div style={{ position: 'relative' }}>
                  <Lock
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      opacity: 0.55,
                    }}
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="hs-admin-input"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Choose a strong password"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '8px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Confirm Password
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="hs-admin-input"
                  style={{ paddingLeft: '12px', paddingRight: '12px' }}
                  value={setupConfirmPassword}
                  onChange={(e) => setSetupConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  required
                />
              </label>

              {authError && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(248, 113, 113, 0.14)',
                    border: '1px solid rgba(248, 113, 113, 0.4)',
                    color: 'var(--color-red)',
                    fontSize: '0.86rem',
                  }}
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                className="hs-admin-btn hs-admin-btn-primary"
                disabled={authLoading || !passwordInput || !setupConfirmPassword}
                style={{ width: '100%', minHeight: '44px' }}
              >
                <ShieldCheck size={17} />
                {authLoading ? 'Creating Account...' : 'Create Owner Account & Sign In'}
              </button>

              {setupUsername && (
                <button
                  type="button"
                  className="hs-admin-btn"
                  onClick={() => {
                    setSetupUsername(null)
                    setPasswordInput('')
                    setSetupConfirmPassword('')
                    setAuthError(null)
                  }}
                  style={{ width: '100%', minHeight: '40px' }}
                >
                  Back to Sign In
                </button>
              )}
            </form>
          </div>
        </section>
      </main>
    )
  }

  if (!user) {
    return (
      <main id="main-content" className="hs-admin-shell">
        <section style={{ width: 'min(460px, 100%)', margin: '40px auto 0' }}>
          <div className="hs-glass-card" style={{ padding: 'clamp(24px, 5vw, 36px)' }}>
            <p
              style={{
                color: 'var(--accent)',
                fontFamily: 'var(--font-mono)',
                fontWeight: 800,
                fontSize: '0.75rem',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                marginBottom: '8px',
              }}
            >
              HackShield Operations
            </p>
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.6rem, 5vw, 2.1rem)',
                fontWeight: 800,
                margin: 0,
              }}
            >
              Admin Sign In
            </h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '8px', fontSize: '0.92rem', opacity: 0.85 }}>
              Sign in with your admin username and password to view CTF registrations.
            </p>

            <form
              onSubmit={handleLogin}
              style={{ marginTop: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Username</span>
                <div style={{ position: 'relative' }}>
                  <User
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      opacity: 0.55,
                    }}
                  />
                  <input
                    type="text"
                    className="hs-admin-input"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
                {isPendingSetupLogin && (
                  <span style={{ fontSize: '0.8rem', color: 'var(--accent)' }}>
                    First-time login for {normalizedLoginUsername} — continue to set your password.
                  </span>
                )}
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Password</span>
                <div style={{ position: 'relative' }}>
                  <Lock
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      opacity: 0.55,
                    }}
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="hs-admin-input"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required={!isPendingSetupLogin}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '8px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              {authError && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(248, 113, 113, 0.14)',
                    border: '1px solid rgba(248, 113, 113, 0.4)',
                    color: 'var(--color-red)',
                    fontSize: '0.86rem',
                  }}
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                className="hs-admin-btn hs-admin-btn-primary"
                disabled={authLoading || !usernameInput.trim() || (!isPendingSetupLogin && !passwordInput)}
                style={{ width: '100%', minHeight: '44px' }}
              >
                <ShieldCheck size={17} />
                {authLoading
                  ? 'Signing in...'
                  : isPendingSetupLogin
                    ? 'Continue to Set Password'
                    : 'Sign In'}
              </button>
            </form>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main id="main-content" className="hs-admin-shell">
      <section className="hs-admin-container">
        <div className="hs-glass-card" style={{ padding: 'clamp(18px, 4vw, 30px)' }}>
          <div className="hs-admin-header">
            <div>
              <p
                style={{
                  color: 'var(--accent)',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 800,
                  fontSize: '0.75rem',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  marginBottom: '6px',
                }}
              >
                HackShield Admin · {user.username} ({user.role})
              </p>
              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.6rem, 4vw, 2.3rem)',
                  fontWeight: 800,
                  margin: 0,
                  lineHeight: 1.1,
                }}
              >
                CTF Registrations
              </h1>
              {data && (
                <p style={{ marginTop: '6px', fontSize: '0.8rem', color: 'var(--text-secondary)', opacity: 0.72 }}>
                  Updated {formatDateTime(data.fetchedAt)}
                </p>
              )}
            </div>

            <div className="hs-admin-actions">
              <button
                type="button"
                className="hs-admin-btn"
                onClick={() => void fetchRegistrations()}
                disabled={loadingData}
              >
                <RefreshCw size={15} />
                {loadingData ? 'Refreshing...' : 'Refresh'}
              </button>
              {(activeTab === 'flagship' || activeTab === 'mini') && (
                <button
                  type="button"
                  className="hs-admin-btn"
                  onClick={handleExportCsv}
                  disabled={
                    !data ||
                    (activeTab === 'flagship' ? filteredFlagship.length === 0 : filteredMiniSprints.length === 0)
                  }
                >
                  <Download size={15} />
                  Export CSV
                </button>
              )}
              <button
                type="button"
                className="hs-admin-btn"
                onClick={() => {
                  setPasswordStatus(null)
                  setShowPasswordModal((prev) => !prev)
                }}
              >
                <KeyRound size={15} />
                Change Password
              </button>
              <button type="button" className="hs-admin-btn" onClick={handleLogout}>
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          </div>

          {showPasswordModal && (
            <form
              onSubmit={handleChangePassword}
              style={{
                marginTop: '18px',
                padding: '18px',
                borderRadius: '14px',
                border: '1px solid var(--border-strong)',
                background: 'rgba(11, 15, 20, 0.75)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Change Password</h2>
                <button
                  type="button"
                  className="hs-admin-copy-btn"
                  onClick={() => setShowPasswordModal(false)}
                  aria-label="Close change password"
                >
                  <X size={16} />
                </button>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '10px',
                }}
              >
                <input
                  type="password"
                  className="hs-admin-input"
                  style={{ paddingLeft: '12px', paddingRight: '12px' }}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  autoComplete="current-password"
                  required
                />
                <input
                  type="password"
                  className="hs-admin-input"
                  style={{ paddingLeft: '12px', paddingRight: '12px' }}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  autoComplete="new-password"
                  required
                />
                <input
                  type="password"
                  className="hs-admin-input"
                  style={{ paddingLeft: '12px', paddingRight: '12px' }}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  required
                />
              </div>

              {passwordStatus && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    fontSize: '0.85rem',
                    background:
                      passwordStatus.type === 'error' ? 'rgba(248, 113, 113, 0.14)' : 'var(--color-green-dim)',
                    border:
                      passwordStatus.type === 'error'
                        ? '1px solid rgba(248, 113, 113, 0.4)'
                        : '1px solid var(--color-green-border)',
                    color: passwordStatus.type === 'error' ? 'var(--color-red)' : 'var(--color-green)',
                  }}
                >
                  {passwordStatus.message}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="hs-admin-btn hs-admin-btn-primary" disabled={passwordSaving}>
                  {passwordSaving ? 'Saving...' : 'Update Password'}
                </button>
              </div>
            </form>
          )}

          {dataError && (
            <div
              role="alert"
              style={{
                marginTop: '16px',
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'rgba(248, 113, 113, 0.14)',
                border: '1px solid rgba(248, 113, 113, 0.4)',
                color: 'var(--color-red)',
                fontSize: '0.88rem',
              }}
            >
              {dataError}
            </div>
          )}

          <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div className="hs-admin-tabs" role="tablist" aria-label="Admin sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'flagship'}
                className="hs-admin-tab"
                data-active={activeTab === 'flagship'}
                onClick={() => setActiveTab('flagship')}
              >
                Defend The Village
                <span className="hs-admin-count-pill">{data?.stats.flagship.total ?? 0}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mini'}
                className="hs-admin-tab"
                data-active={activeTab === 'mini'}
                onClick={() => setActiveTab('mini')}
              >
                Mini-Sprints
                <span className="hs-admin-count-pill">{data?.stats.miniSprints.total ?? 0}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'writeups'}
                className="hs-admin-tab"
                data-active={activeTab === 'writeups'}
                onClick={() => setActiveTab('writeups')}
              >
                Write-ups
                <span className="hs-admin-count-pill">{data?.writeups.submitted ?? 0}</span>
              </button>
              {user.role === 'OWNER' && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'admins'}
                  className="hs-admin-tab"
                  data-active={activeTab === 'admins'}
                  onClick={() => setActiveTab('admins')}
                >
                  <Users size={15} />
                  Manage Admins
                  <span className="hs-admin-count-pill">{adminUsers.length}</span>
                </button>
              )}
            </div>

            {activeTab === 'admins' && user.role === 'OWNER' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <form
                  onSubmit={handleCreateAdminUser}
                  className="hs-admin-card"
                  style={{ gap: '12px', background: 'rgba(11, 15, 20, 0.72)' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <UserPlus size={18} color="var(--accent)" />
                    <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Add New Admin</h2>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: '10px',
                    }}
                  >
                    <input
                      type="text"
                      className="hs-admin-input"
                      style={{ paddingLeft: '12px', paddingRight: '12px' }}
                      value={newAdminUsername}
                      onChange={(e) => setNewAdminUsername(e.target.value)}
                      placeholder="Username (any handle or email)"
                      minLength={2}
                      required
                    />
                    <input
                      type="password"
                      className="hs-admin-input"
                      style={{ paddingLeft: '12px', paddingRight: '12px' }}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Initial password (min 6 chars)"
                      minLength={6}
                      required
                    />
                  </div>

                  {createUserStatus && (
                    <div
                      role="alert"
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        fontSize: '0.85rem',
                        background:
                          createUserStatus.type === 'error'
                            ? 'rgba(248, 113, 113, 0.14)'
                            : 'var(--color-green-dim)',
                        border:
                          createUserStatus.type === 'error'
                            ? '1px solid rgba(248, 113, 113, 0.4)'
                            : '1px solid var(--color-green-border)',
                        color: createUserStatus.type === 'error' ? 'var(--color-red)' : 'var(--color-green)',
                      }}
                    >
                      {createUserStatus.message}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="hs-admin-btn hs-admin-btn-primary" disabled={creatingUser}>
                      <UserPlus size={15} />
                      {creatingUser ? 'Adding...' : 'Add Admin'}
                    </button>
                  </div>
                </form>

                {usersError && (
                  <div
                    role="alert"
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(248, 113, 113, 0.14)',
                      border: '1px solid rgba(248, 113, 113, 0.4)',
                      color: 'var(--color-red)',
                      fontSize: '0.86rem',
                    }}
                  >
                    {usersError}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {loadingUsers && adminUsers.length === 0 ? (
                    <p style={{ opacity: 0.75 }}>Loading admin accounts...</p>
                  ) : (
                    adminUsers.map((admin) => (
                      <div
                        key={admin.id}
                        className="hs-admin-card"
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700 }}>{admin.username}</span>
                            <span
                              className={`hs-admin-badge ${
                                admin.role === 'OWNER' ? 'hs-admin-badge-green' : 'hs-admin-badge-neutral'
                              }`}
                            >
                              {admin.role}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.76rem', opacity: 0.72, marginTop: '4px' }}>
                            Added {formatDateTime(admin.createdAt)}
                          </div>
                        </div>

                        {admin.role !== 'OWNER' && (
                          <button
                            type="button"
                            className="hs-admin-btn"
                            onClick={() => void handleDeleteAdminUser(admin.id, admin.username)}
                            style={{ color: 'var(--color-red)' }}
                          >
                            <Trash2 size={14} />
                            Remove
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : activeTab === 'writeups' ? (
              data && <WriteupStatusPanel writeups={data.writeups} />
            ) : (
              data && (
                <>
                  {activeTab === 'flagship' ? (
                    <div className="hs-admin-stats">
                      <div className="hs-admin-stat-card">
                        <span className="hs-admin-stat-label">Total Flagship</span>
                        <span className="hs-admin-stat-value">{data.stats.flagship.total}</span>
                      </div>
                      <div className="hs-admin-stat-card">
                        <span className="hs-admin-stat-label">Emailed</span>
                        <span className="hs-admin-stat-value" style={{ color: 'var(--color-green)' }}>
                          {data.stats.flagship.emailed}
                        </span>
                      </div>
                      <div className="hs-admin-stat-card">
                        <span className="hs-admin-stat-label">Pending Provision</span>
                        <span className="hs-admin-stat-value" style={{ color: 'var(--color-orange)' }}>
                          {data.stats.flagship.pendingProvision}
                        </span>
                      </div>
                      <div className="hs-admin-stat-card">
                        <span className="hs-admin-stat-label">Needs Review</span>
                        <span
                          className="hs-admin-stat-value"
                          style={{ color: data.stats.flagship.needsReview > 0 ? 'var(--color-red)' : undefined }}
                        >
                          {data.stats.flagship.needsReview}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="hs-admin-stats">
                      <div className="hs-admin-stat-card">
                        <span className="hs-admin-stat-label">Total Mini-Sprint</span>
                        <span className="hs-admin-stat-value">{data.stats.miniSprints.total}</span>
                      </div>
                      <div className="hs-admin-stat-card">
                        <span className="hs-admin-stat-label">Active</span>
                        <span className="hs-admin-stat-value" style={{ color: 'var(--color-green)' }}>
                          {data.stats.miniSprints.active}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="hs-admin-toolbar">
                    <div className="hs-admin-search-wrap">
                      <Search
                        size={16}
                        style={{
                          position: 'absolute',
                          left: '12px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          opacity: 0.55,
                        }}
                      />
                      <input
                        type="search"
                        className="hs-admin-input"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search name, roll no, email, username, mobile..."
                        aria-label="Search registrations"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          style={{
                            position: 'absolute',
                            right: '8px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-secondary)',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>

                    {activeTab === 'flagship' && (
                      <div className="hs-admin-filter-pills" role="group" aria-label="Provisioning filter">
                        {(
                          [
                            ['all', 'All'],
                            ['emailed', 'Emailed'],
                            ['pending', 'Pending'],
                            ['needs_review', 'Needs Review'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            className="hs-admin-pill"
                            data-active={provisionFilter === key}
                            onClick={() => setProvisionFilter(key)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {activeTab === 'flagship' ? (
                    <FlagshipRegistrationList rows={filteredFlagship} />
                  ) : (
                    <MiniSprintRegistrationList rows={filteredMiniSprints} />
                  )}
                </>
              )
            )}
          </div>

          {loadingData && !data && activeTab !== 'admins' && (
            <p style={{ marginTop: '24px', color: 'var(--text-secondary)', opacity: 0.8 }}>
              Loading registrations...
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

function WriteupStatusPanel({ writeups }: { writeups: AdminRegistrationsPayload['writeups'] }) {
  return (
    <>
      <div className="hs-admin-stats">
        <div className="hs-admin-stat-card">
          <span className="hs-admin-stat-label">Total Write-ups Submitted</span>
          <span className="hs-admin-stat-value" style={{ color: 'var(--color-green)' }}>{writeups.submitted}</span>
        </div>
      </div>
      {writeups.teams.length === 0 && <p>No CTFd teams have been synced yet.</p>}
      <ul className="hs-admin-cards" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid' }}>
        {writeups.teams.map((team) => (
          <li key={team.id} className="hs-admin-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{team.name}</span>
              <span className={`hs-admin-badge hs-admin-badge-${team.submitted ? 'green' : 'neutral'}`}>
                {team.submitted ? 'Submitted' : 'Not submitted'}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

function FlagshipRegistrationList({ rows }: { rows: AdminFlagshipRegistrationItem[] }) {
  if (rows.length === 0) {
    return (
      <div
        style={{
          padding: '28px 16px',
          textAlign: 'center',
          borderRadius: '14px',
          border: '1px dashed var(--border-subtle)',
          color: 'var(--text-secondary)',
          opacity: 0.8,
        }}
      >
        No Defend The Village registrations match your current filter.
      </div>
    )
  }

  return (
    <>
      <div className="hs-admin-cards">
        {rows.map((row) => (
          <article key={row.id} className="hs-admin-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700 }}>{row.fullName}</h2>
                <p style={{ margin: '2px 0 0', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', opacity: 0.78 }}>
                  {row.rollNumber} · {row.subject} · Sem {row.semester}
                </p>
              </div>
              <ProvisionBadge state={row.provisioningState} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ opacity: 0.7 }}>CTFd:</span>
                <CopyButton value={row.ctfdUsername} label="CTFd username" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <a
                  href={`mailto:${row.email}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: 'var(--text-primary)',
                    textDecoration: 'none',
                    wordBreak: 'break-all',
                  }}
                >
                  <Mail size={14} style={{ flexShrink: 0, opacity: 0.7 }} />
                  {row.email}
                </a>
                <CopyButton value={row.email} label="email" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <a
                  href={`tel:${row.mobileNumber}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: 'var(--text-primary)',
                    textDecoration: 'none',
                  }}
                >
                  <Phone size={14} style={{ flexShrink: 0, opacity: 0.7 }} />
                  {row.mobileNumber}
                </a>
                <CopyButton value={row.mobileNumber} label="mobile number" />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '8px',
                borderTop: '1px solid var(--border-divider)',
                fontSize: '0.75rem',
                opacity: 0.72,
              }}
            >
              <span>Registered {formatDateTime(row.registeredAt)}</span>
              {row.ctfdUserId && <span>CTFd #{row.ctfdUserId}</span>}
            </div>
          </article>
        ))}
      </div>

      <div className="hs-admin-table-wrap">
        <table className="hs-admin-table">
          <thead>
            <tr>
              <th>Participant</th>
              <th>Academic</th>
              <th>CTFd Username</th>
              <th>Contact</th>
              <th>Provisioning</th>
              <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <div style={{ fontWeight: 700 }}>{row.fullName}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', opacity: 0.75 }}>
                    {row.rollNumber}
                  </div>
                </td>
                <td>
                  <div>{row.subject}</div>
                  <div style={{ fontSize: '0.76rem', opacity: 0.75 }}>Sem {row.semester}</div>
                </td>
                <td>
                  <CopyButton value={row.ctfdUsername} label="CTFd username" />
                  {row.ctfdUserId && (
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', opacity: 0.65, paddingLeft: '6px' }}>
                      ID: {row.ctfdUserId}
                    </div>
                  )}
                </td>
                <td>
                  <div>
                    <a href={`mailto:${row.email}`} style={{ color: 'var(--text-primary)', textDecoration: 'none' }}>
                      {row.email}
                    </a>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', opacity: 0.8 }}>
                    <a href={`tel:${row.mobileNumber}`} style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>
                      {row.mobileNumber}
                    </a>
                  </div>
                </td>
                <td>
                  <ProvisionBadge state={row.provisioningState} />
                </td>
                <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem', opacity: 0.8 }}>
                  {formatDateTime(row.registeredAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function MiniSprintRegistrationList({ rows }: { rows: AdminMiniSprintRegistrationItem[] }) {
  if (rows.length === 0) {
    return (
      <div
        style={{
          padding: '28px 16px',
          textAlign: 'center',
          borderRadius: '14px',
          border: '1px dashed var(--border-subtle)',
          color: 'var(--text-secondary)',
          opacity: 0.8,
        }}
      >
        No Mini-Sprint registrations match your current filter.
      </div>
    )
  }

  return (
    <>
      <div className="hs-admin-cards">
        {rows.map((row) => (
          <article key={row.id} className="hs-admin-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700 }}>
                  {row.fullName ?? row.pwnUsername}
                </h2>
                <p style={{ margin: '2px 0 0', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', opacity: 0.78 }}>
                  {row.sprintTitle}
                  {row.rollNumber ? ` · ${row.rollNumber}` : ''}
                </p>
              </div>
              <span className="hs-admin-badge hs-admin-badge-neutral">{row.status}</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ opacity: 0.7 }}>pwn.college:</span>
                <CopyButton value={row.pwnUsername} label="pwn.college username" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <a
                  href={`mailto:${row.email}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: 'var(--text-primary)',
                    textDecoration: 'none',
                    wordBreak: 'break-all',
                  }}
                >
                  <Mail size={14} style={{ flexShrink: 0, opacity: 0.7 }} />
                  {row.email}
                </a>
                <CopyButton value={row.email} label="email" />
              </div>
              {row.mobileNumber && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <a
                    href={`tel:${row.mobileNumber}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      color: 'var(--text-primary)',
                      textDecoration: 'none',
                    }}
                  >
                    <Phone size={14} style={{ flexShrink: 0, opacity: 0.7 }} />
                    {row.mobileNumber}
                  </a>
                  <CopyButton value={row.mobileNumber} label="mobile number" />
                </div>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '8px',
                borderTop: '1px solid var(--border-divider)',
                fontSize: '0.75rem',
                opacity: 0.72,
              }}
            >
              <span>Registered {formatDateTime(row.registeredAt)}</span>
              {row.subject && row.semester ? <span>{row.subject} · Sem {row.semester}</span> : null}
            </div>
          </article>
        ))}
      </div>

      <div className="hs-admin-table-wrap">
        <table className="hs-admin-table">
          <thead>
            <tr>
              <th>Participant</th>
              <th>Sprint</th>
              <th>pwn.college</th>
              <th>Contact</th>
              <th>Status</th>
              <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <div style={{ fontWeight: 700 }}>{row.fullName ?? '—'}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', opacity: 0.75 }}>
                    {row.rollNumber ?? '—'}
                    {row.subject ? ` · ${row.subject}` : ''}
                    {row.semester ? ` · Sem ${row.semester}` : ''}
                  </div>
                </td>
                <td>{row.sprintTitle}</td>
                <td>
                  <CopyButton value={row.pwnUsername} label="pwn.college username" />
                </td>
                <td>
                  <div>
                    <a href={`mailto:${row.email}`} style={{ color: 'var(--text-primary)', textDecoration: 'none' }}>
                      {row.email}
                    </a>
                  </div>
                  {row.mobileNumber && (
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', opacity: 0.8 }}>
                      <a href={`tel:${row.mobileNumber}`} style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>
                        {row.mobileNumber}
                      </a>
                    </div>
                  )}
                </td>
                <td>
                  <span className="hs-admin-badge hs-admin-badge-neutral">{row.status}</span>
                </td>
                <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem', opacity: 0.8 }}>
                  {formatDateTime(row.registeredAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
