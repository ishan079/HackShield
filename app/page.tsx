'use client'

import { motion } from 'framer-motion'
import BinaryRainTree from '@/components/BinaryRainTree'
import Hero from '@/components/Hero'
import Pillars from '@/components/Pillars'
import CTFBanner from '@/components/CTFBanner'
import ProgramsSection from '@/components/ProgramsSection'
import SponsorsSection from '@/components/SponsorsSection'
import StatsSection from '@/components/StatsSection'
import InteractiveTerminal from '@/components/InteractiveTerminal'
import CTASection from '@/components/CTASection'

export default function HomePage() {
  return (
    <motion.main
      id="main-content"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      style={{
        position: 'relative',
        zIndex: 1,
        background: 'transparent',
        minHeight: '100vh',
        overflowX: 'hidden',
        color: 'var(--text-primary)',
        transition: 'color 0.35s ease',
      }}
    >
      <BinaryRainTree />

      <div style={{ position: 'relative', zIndex: 2 }}>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxSizing: 'border-box',
          }}
          className="hs-hero-screen"
        >
          <Hero />

          <div
            style={{
              maxWidth: 1280,
              margin: '0 auto',
              padding: '0 24px 24px',
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            <Pillars />
          </div>
        </div>

        <div
          style={{ maxWidth: 1280, margin: '80px auto', padding: '0 24px' }}
        >
          <CTFBanner />
        </div>

        <div
          style={{ maxWidth: 1280, margin: '40px auto', padding: '0 24px' }}
        >
          <ProgramsSection />
        </div>

        <div
          style={{ maxWidth: 1280, margin: '50px auto', padding: '0 24px' }}
        >
          <SponsorsSection />
        </div>

        <div
          style={{ maxWidth: 1280, margin: '60px auto', padding: '0 24px' }}
        >
          <StatsSection />
        </div>

        <div
          style={{ maxWidth: 1280, margin: '40px auto', padding: '0 24px' }}
        >
          <InteractiveTerminal />
        </div>

        <div>
          <CTASection />
        </div>
      </div>

      <style jsx global>{`
        .hs-cta-screen {
          min-height: auto;
          margin: 20px auto 0;
        }
        @media (min-width: 769px) {
          .hs-cta-screen {
            min-height: calc(100vh - 250px) !important;
            margin: 0 auto !important;
          }
        }
        @supports (min-height: 100dvh) {
          .hs-hero-screen {
            min-height: 100dvh !important;
          }
          @media (min-width: 769px) {
            .hs-cta-screen {
              min-height: calc(100dvh - 250px) !important;
            }
          }
        }
      `}</style>
    </motion.main>
  )
}

