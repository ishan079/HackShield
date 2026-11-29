// @vitest-environment jsdom

import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}))

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn() }),
}))

import Navbar from '@/components/Navbar'

describe('Navbar registration status', () => {
  afterEach(() => cleanup())

  it('keeps the desktop Register control in place and shows the closed-registration notice', async () => {
    const user = userEvent.setup()
    render(<Navbar />)

    await user.click(
      screen.getByRole('button', { name: 'Registration is currently unavailable' })
    )

    expect(screen.getByRole('dialog')).toHaveTextContent(
      'No current event registrations are active.'
    )
    expect(screen.getByRole('button', { name: 'Got it' })).toHaveFocus()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('widens the header and adds padding when the page is scrolled', () => {
    const { container } = render(<Navbar />)
    const header = container.querySelector('header')
    const headerContent = header?.firstElementChild as HTMLElement

    expect(header?.style.maxWidth).toBe('1280px')

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 100 })
    fireEvent.scroll(window)

    expect(header?.style.width).toContain('min(1040px, 100% - 32px)')
    expect(header?.style.maxWidth).toBe('1040px')
    expect(headerContent.style.padding).toBe('0px 20px 0px 24px')
    expect(headerContent.style.gap).toBe('16px')

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
    fireEvent.scroll(window)

    expect(header?.style.maxWidth).toBe('1280px')
  })

  it('shows the same notice from the mobile Register control', async () => {
    const user = userEvent.setup()
    render(<Navbar />)

    await user.click(screen.getByLabelText('Toggle navigation menu'))
    await user.click(screen.getByRole('button', { name: /^Register/ }))

    expect(screen.getByRole('dialog')).toHaveTextContent(
      'No current event registrations are active.'
    )
  })
})
