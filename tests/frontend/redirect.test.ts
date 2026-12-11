// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import React from 'react'
import { describe, expect, it } from 'vitest'
import nextConfig from '@/next.config.mjs'

import RegisterPage from '@/app/register/page'

describe('Site redirects', () => {
  it('redirects registration and invite links before pages render', async () => {
    const config = nextConfig('phase-production-build')
    expect(config.redirects).toBeDefined()

    const redirects = await config.redirects!()
    expect(redirects).toEqual([
      {
        source: '/ctf',
        has: [
          {
            type: 'query',
            key: 'register',
            value: 'mini-14',
          },
        ],
        destination: '/ctf?type=mini',
        permanent: false,
      },
      {
        source: '/register',
        destination: 'https://hackshield.stciitphybrid.in/ctf/defendthevillage/auth',
        permanent: false,
      },
      {
        source: '/discord',
        destination: 'https://discord.gg/UuKzmhJ2s',
        permanent: false,
      },
      {
        source: '/ctf/defendthevillage/whatsapp',
        destination: 'https://chat.whatsapp.com/C3hXmT45qch1U9zGO223t0?mode=gi_t',
        permanent: false,
      },
    ])
  })

  it('shows the closed-registration status for legacy /register visits', () => {
    render(React.createElement(RegisterPage))
    expect(
      screen.getByRole('heading', { name: 'No current event registrations are active.' })
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Return home' })).toHaveAttribute('href', '/')
  })
})
