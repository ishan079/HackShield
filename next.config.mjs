import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js'

export default function nextConfig(phase) {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    devIndicators: false,
    async redirects() {
      return [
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
      ]
    },
  }
}
