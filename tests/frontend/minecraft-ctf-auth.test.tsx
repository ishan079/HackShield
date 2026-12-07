// @vitest-environment jsdom

import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn() }) }))
vi.mock('@/lib/api', () => ({
  api: { preRegisterFlagship: vi.fn().mockResolvedValue({ success: true, data: { registrationId: 'test-registration', ctfdUsername: 'test.participant', status: 'REGISTERED', registeredAt: '2026-11-28T00:00:00.000Z' } }) },
}))
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: vi.fn(() => ({
    destroy: vi.fn(),
    promise: Promise.resolve({
      numPages: 1,
      getPage: vi.fn().mockResolvedValue({
        getViewport: vi.fn(() => ({ width: 100, height: 140 })),
        render: vi.fn(() => ({ promise: Promise.resolve() })),
      }),
    }),
  })),
}))
vi.mock('framer-motion', async () => {
  const ReactModule = await import('react')
  const components = new Map<string, React.ComponentType<Record<string, unknown>>>()
  const motion = new Proxy({}, { get: (_target, tag: string) => {
    const existing = components.get(tag)
    if (existing) return existing
    const component = ReactModule.forwardRef<HTMLElement, Record<string, unknown>>(({ children, initial: _initial, animate: _animate, exit: _exit, transition: _transition, layoutId: _layoutId, ...props }, ref) => ReactModule.createElement(tag, { ...props, ref }, children as React.ReactNode))
    components.set(tag, component)
    return component
  } })
  return { motion, MotionConfig: ({ children }: { children: React.ReactNode }) => <>{children}</>, AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</> }
})

import MinecraftCTFAuthPage from '@/app/ctf/defendthevillage/auth/page'

describe('Defend The Village registration page', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn())
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,test')
  })
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('shows only registration and enforces client-side contact and username rules', async () => {
    const user = userEvent.setup()
    render(<MinecraftCTFAuthPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Defend The Village' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign In' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Already have an account\? Log in/i })).toHaveAttribute('href', '/ctf/defendthevillage/login')
    expect(screen.getByRole('link', { name: /Join CTF Discord/i })).toHaveAttribute('href', 'https://discord.gg/UuKzmhJ2s')
    expect(screen.getByLabelText('CTFd Username')).toHaveAttribute('maxLength', '64')
    expect(screen.getByLabelText('Mobile Number')).toHaveAttribute('maxLength', '10')
    expect(screen.getByRole('button', { name: 'Submit Registration' })).toBeDisabled()
    expect(screen.getByLabelText(/I have read the rulebook/i)).toBeDisabled()

    await user.type(screen.getByLabelText('Full Name'), 'Test Participant')
    await user.type(screen.getByLabelText('Roll No.'), '2401CS01')
    await user.selectOptions(screen.getByLabelText('Subject'), 'BSc CSDA')
    await user.selectOptions(screen.getByLabelText('Semester'), '3')
    await user.type(screen.getByLabelText('Institute Email'), 'participant@iitp.ac.in')
    await user.type(screen.getByLabelText('CTFd Username'), 'bad name')
    await user.tab()
    expect(screen.getByRole('alert')).toHaveTextContent('spaces are not allowed')
    expect(screen.getByLabelText('CTFd Username')).toHaveAttribute('aria-invalid', 'true')
    await user.type(screen.getByLabelText('Mobile Number'), '9876543210')
    await user.click(screen.getByRole('button', { name: 'Submit Registration' }))
    expect(screen.getByRole('alert')).toHaveTextContent('spaces are not allowed')

    await user.clear(screen.getByLabelText('CTFd Username'))
    await user.type(screen.getByLabelText('CTFd Username'), 'test.participant')
    await user.click(screen.getByRole('button', { name: 'View Official Rulebook' }))
    expect(screen.getByRole('dialog', { name: 'Official Rulebook' })).toBeInTheDocument()
    expect(document.querySelector('.mc-rulebook-pages')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close rulebook' }))
    await user.click(screen.getByLabelText(/I have read the rulebook/i))
    expect(screen.getByRole('button', { name: 'Submit Registration' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Submit Registration' }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Registration complete for test.participant. The organizers will send your CTFd credentials to participant@iitp.ac.in once your account is provisioned.'
    )
  })

  it('displays duplicate username unavailability message below the CTFd Username field', async () => {
    const { api } = await import('@/lib/api')
    vi.mocked(api.preRegisterFlagship).mockResolvedValueOnce({
      success: false,
      error: {
        code: 'ALREADY_REGISTERED',
        message: 'This username is not available. Please choose another.',
        details: [{ field: 'ctfdUsername', issue: 'This username is not available. Please choose another.' }],
      },
      timestamp: '2026-12-05T00:00:00.000Z',
    })

    const user = userEvent.setup()
    render(<MinecraftCTFAuthPage />)

    await user.type(screen.getByLabelText('Full Name'), 'Test Participant')
    await user.type(screen.getByLabelText('Roll No.'), '2401CS01')
    await user.selectOptions(screen.getByLabelText('Subject'), 'BSc CSDA')
    await user.selectOptions(screen.getByLabelText('Semester'), '3')
    await user.type(screen.getByLabelText('Institute Email'), 'participant@iitp.ac.in')
    await user.type(screen.getByLabelText('CTFd Username'), 'taken.user')
    await user.type(screen.getByLabelText('Mobile Number'), '9876543210')
    await user.click(screen.getByRole('button', { name: 'View Official Rulebook' }))
    await user.click(screen.getByRole('button', { name: 'Close rulebook' }))
    await user.click(screen.getByLabelText(/I have read the rulebook/i))
    await user.click(screen.getByRole('button', { name: 'Submit Registration' }))

    expect(screen.getByRole('alert')).toHaveTextContent('This username is not available. Please choose another.')
    expect(screen.getByLabelText('CTFd Username')).toHaveAttribute('aria-invalid', 'true')
  })
})
