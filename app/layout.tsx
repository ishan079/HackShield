import type { Metadata, Viewport } from 'next'
import './globals.css'
import { ThemeProvider } from '@/context/ThemeContext'
import { ToastProvider } from '@/context/ToastContext'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import GrainOverlay from '@/components/GrainOverlay'
import MouseSpotlight from '@/components/MouseSpotlight'
import CommandMenu from '@/components/CommandMenu'
import { ViewTransitionSlot } from '@/components/ViewTransitionSlot'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  title: 'HackShield — IIT Patna | Cybersecurity Club & Community',
  description:
    'HackShield — Official Cybersecurity Club & Community at IIT Patna. Learn, compete in CTFs, build security tools, and defend together.',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/favicon.svg',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var theme = localStorage.getItem('hackshield-theme') || 'dark';
                document.documentElement.setAttribute('data-theme', theme);
              } catch(e) {}
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <ThemeProvider>
          <ToastProvider>
            <div
              style={{
                position: 'relative',
                minHeight: '100vh',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                transition: 'background-color 0.28s cubic-bezier(0.16, 1, 0.3, 1), color 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <a href="#main-content" className="hs-skip-link">
                Skip to main content
              </a>
              <GrainOverlay />
              <MouseSpotlight />
              <Navbar />
              <CommandMenu />
              <ViewTransitionSlot>{children}</ViewTransitionSlot>
              <Footer />
            </div>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}


