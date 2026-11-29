'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Sun, Moon } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import {
  BUTTON_TAP,
  DURATIONS,
  EASE_EXIT,
  EASE_IN_OUT,
  EASE_OUT,
  HANDHELD_SPRING,
  ICON_MORPH_VARIANTS,
  NO_BOUNCE_SPRING,
  getTriggerTransformOrigin,
} from '@/lib/motion'
import { NavLinkItem } from '@/types'

const NAV_LINKS: NavLinkItem[] = [
  { to: '/', label: 'Home' },
  { to: '/programs', label: 'Programs' },
  { to: '/ctf', label: 'CTF' },
  { to: '/ctf/defendthevillage', label: 'Defend The Village' },
  { to: '/resources', label: 'Resources' },
  { to: '/about', label: 'About' },
]

const ShieldLogo = ({ size = 28 }: { size?: number }) => (
  <Image
    src="/favicon.svg"
    alt="HackShield Logo"
    width={size}
    height={size}
    style={{
      width: `${size}px`,
      height: `${size}px`,
      objectFit: 'contain',
      flexShrink: 0,
      display: 'block',
      filter: 'drop-shadow(0 2px 8px rgba(168, 85, 247, 0.36))',
      transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
    }}
    priority
  />
)

export default function Navbar() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const [scrolled, setScrolled] = useState(false)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [registrationNoticeOpen, setRegistrationNoticeOpen] = useState(false)
  const [noticeOrigin, setNoticeOrigin] = useState('center center')
  const [themeKnobStretched, setThemeKnobStretched] = useState(false)
  const registrationNoticeCloseRef = useRef<HTMLButtonElement>(null)
  const pathname = usePathname()

  const openRegistrationNotice = (triggerEl?: HTMLElement | null) => {
    setNoticeOrigin(getTriggerTransformOrigin(triggerEl))
    setMobileMenuOpen(false)
    setRegistrationNoticeOpen(true)
  }

  const handleThemeToggle = () => {
    setThemeKnobStretched(true)
    setTimeout(() => setThemeKnobStretched(false), 180)
    toggleTheme()
  }

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileMenuOpen])

  useEffect(() => {
    if (!registrationNoticeOpen) return

    registrationNoticeCloseRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRegistrationNoticeOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [registrationNoticeOpen])

  return (
    <>
      <div
        className="hs-nav-wrapper"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 999,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          pointerEvents: 'none',
          viewTransitionName: 'site-header',
          padding: scrolled
            ? 'calc(env(safe-area-inset-top, 0px) + 14px) calc(env(safe-area-inset-right, 0px) + 16px) 0 calc(env(safe-area-inset-left, 0px) + 16px)'
            : 'env(safe-area-inset-top, 0px) calc(env(safe-area-inset-right, 0px) + 24px) 0 calc(env(safe-area-inset-left, 0px) + 24px)',
          gap: scrolled ? '10px' : '16px',
          maxWidth: '100vw',
          boxSizing: 'border-box',
          transition: 'padding 0.38s cubic-bezier(0.16, 1, 0.3, 1), gap 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <button
          type="button"
          onClick={(e) => openRegistrationNotice(e.currentTarget)}
          className="hs-register-overlay-btn"
          aria-label="Registration is currently unavailable"
          style={{
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            height: scrolled ? '44px' : '48px',
            padding: scrolled ? '0 16px' : '0 20px',
            borderRadius: '9999px',
            background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)',
            color: '#ffffff',
            fontSize: scrolled ? '0.84rem' : '0.88rem',
            fontWeight: 700,
            letterSpacing: '0.01em',
            textDecoration: 'none',
            border: isDark
              ? '1px solid rgba(255, 255, 255, 0.28)'
              : '1px solid rgba(255, 255, 255, 0.45)',
            boxShadow: scrolled
              ? '0 8px 24px -2px rgba(168, 85, 247, 0.55), 0 3px 10px -2px rgba(126, 34, 206, 0.5), inset 0 1px 1px 0 rgba(255, 255, 255, 0.65)'
              : '0 6px 20px -2px rgba(168, 85, 247, 0.45), inset 0 1px 1px 0 rgba(255, 255, 255, 0.55)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            transition:
              'height 0.38s cubic-bezier(0.16, 1, 0.3, 1), padding 0.38s cubic-bezier(0.16, 1, 0.3, 1), font-size 0.38s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.38s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.38s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            cursor: 'pointer',
            appearance: 'none',
            flexShrink: 0,
            userSelect: 'none',
            whiteSpace: 'nowrap',
            fontFamily: 'inherit',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              lineHeight: 1,
            }}
          >
            Register
          </span>
          <span
            className="hs-register-arrow"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: scrolled ? '20px' : '22px',
              height: scrolled ? '20px' : '22px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.25)',
              boxShadow:
                'inset 0 1px 1px 0 rgba(255, 255, 255, 0.5), 0 1px 2px rgba(0, 0, 0, 0.15)',
              color: '#ffffff',
              fontSize: '0.82rem',
              fontWeight: 800,
              lineHeight: 1,
              transition:
                'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), width 0.38s cubic-bezier(0.16, 1, 0.3, 1), height 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            ↗
          </span>
        </button>

        <header
          style={{
            pointerEvents: 'auto',
            width: scrolled ? 'min(1040px, calc(100% - 32px))' : '100%',
            maxWidth: scrolled ? '1040px' : '1280px',
            height: scrolled ? '54px' : '76px',
            borderRadius: scrolled ? '9999px' : '0px',
            overflow: 'hidden',
            backgroundColor: scrolled
              ? isDark
                ? 'rgba(13, 18, 25, 0.82)'
                : 'rgba(255, 255, 255, 0.90)'
              : 'transparent',
            backdropFilter: scrolled ? 'blur(16px)' : 'blur(0px)',
            WebkitBackdropFilter: scrolled ? 'blur(16px)' : 'blur(0px)',
            borderTop: scrolled
              ? isDark
                ? '1px solid rgba(255, 255, 255, 0.16)'
                : '1px solid rgba(255, 255, 255, 0.95)'
              : '1px solid transparent',
            borderLeft: scrolled
              ? isDark
                ? '1px solid rgba(255, 255, 255, 0.12)'
                : '1px solid rgba(0, 0, 0, 0.08)'
              : '1px solid transparent',
            borderRight: scrolled
              ? isDark
                ? '1px solid rgba(255, 255, 255, 0.12)'
                : '1px solid rgba(0, 0, 0, 0.08)'
              : '1px solid transparent',
            borderBottom: scrolled
              ? isDark
                ? '1px solid rgba(255, 255, 255, 0.12)'
                : '1px solid rgba(0, 0, 0, 0.08)'
              : '1px solid transparent',
            boxShadow: scrolled
              ? isDark
                ? '0 20px 48px -10px rgba(0, 0, 0, 0.75), 0 8px 20px -4px rgba(0, 0, 0, 0.4), inset 0 1px 1px 0 rgba(255, 255, 255, 0.22)'
                : '0 16px 40px -10px rgba(0, 0, 0, 0.08), 0 4px 14px -2px rgba(0, 0, 0, 0.03), inset 0 1px 1px 0 rgba(255, 255, 255, 1)'
              : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            flex: '1 1 auto',
            transition: [
              'width 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              'max-width 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              'height 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              'border-radius 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              'background-color 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              'border-color 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              'box-shadow 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              'backdrop-filter 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              '-webkit-backdrop-filter 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
            ].join(', '),
            willChange: 'width, max-width, height, border-radius, box-shadow',
          }}
        >
          <div
            className="hs-nav-content"
            style={{
              width: '100%',
              maxWidth: scrolled ? '100%' : '1280px',
              height: '100%',
              padding: scrolled ? '0 20px 0 24px' : '0 32px',
              gap: scrolled ? '16px' : '24px',
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
              transition:
                'padding 0.38s cubic-bezier(0.16, 1, 0.3, 1), gap 0.38s cubic-bezier(0.16, 1, 0.3, 1), max-width 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <Link
              href="/"
              transitionTypes={['nav-back']}
              className="hs-nav-brand"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: scrolled ? '8px' : '10px',
                textDecoration: 'none',
                cursor: 'pointer',
                userSelect: 'none',
                flexShrink: 0,
                transition: 'gap 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <ShieldLogo size={30} />
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                }}
              >
                <span
                  className="hs-nav-brand-name"
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.18rem',
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    color: 'var(--text-primary)',
                    lineHeight: 1.15,
                  }}
                >
                  HackShield
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.62rem',
                    fontWeight: 600,
                    letterSpacing: '0.14em',
                    color: 'var(--text-muted)',
                    textTransform: 'uppercase',
                    marginTop: scrolled ? '0px' : '2px',
                    maxHeight: scrolled ? '0px' : '16px',
                    opacity: scrolled ? 0 : 1,
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    transition:
                      'max-height 0.38s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), margin-top 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  className="hs-brand-sub"
                >
                  IIT PATNA CET·CYBERSECURITY CLUB
                </span>
              </div>
            </Link>

            <nav
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                position: 'relative',
              }}
              className="hs-desktop-nav"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {NAV_LINKS.map((link, idx) => {
                const isActive =
                  link.to === '/'
                    ? pathname === '/'
                    : link.to === '/ctf'
                    ? pathname === '/ctf'
                    : pathname.startsWith(link.to)

                return (
                  <Link
                    key={link.to}
                    href={link.to}
                    transitionTypes={['nav-forward']}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    style={{
                      position: 'relative',
                      padding: scrolled ? '6px 10px' : '6px 12px',
                      whiteSpace: 'nowrap',
                      fontSize: '0.88rem',
                      fontWeight: isActive ? 700 : 500,
                      color: isActive
                        ? 'var(--text-primary)'
                        : hoveredIdx === idx
                        ? 'var(--text-primary)'
                        : 'var(--text-secondary)',
                      textDecoration: 'none',
                      letterSpacing: '0.01em',
                      transition:
                        'color 0.2s cubic-bezier(0.4, 0, 0.2, 1), padding 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
                      display: 'inline-flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '9999px',
                      zIndex: 1,
                    }}
                  >
                    {hoveredIdx === idx && (
                      <motion.div
                        layoutId="nav-hover-pill"
                        transition={NO_BOUNCE_SPRING}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: '9999px',
                          background: isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(0, 0, 0, 0.05)',
                          border: isDark
                            ? '1px solid rgba(255, 255, 255, 0.12)'
                            : '1px solid rgba(255, 255, 255, 0.85)',
                          boxShadow: isDark
                            ? 'inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 2px 8px rgba(0, 0, 0, 0.2)'
                            : 'inset 0 1px 1px rgba(255, 255, 255, 0.95), 0 2px 8px rgba(0, 0, 0, 0.04)',
                          backdropFilter: 'blur(16px)',
                          WebkitBackdropFilter: 'blur(16px)',
                          zIndex: -1,
                        }}
                      />
                    )}

                    <span className="hs-reserve-bold" data-text={link.label}>
                      {link.label}
                    </span>

                    {isActive && (
                      <motion.div
                        layoutId="nav-active-indicator"
                        transition={NO_BOUNCE_SPRING}
                        style={{
                          position: 'absolute',
                          bottom: '3px',
                          width: '16px',
                          height: '2px',
                          borderRadius: '2px',
                          background: 'var(--accent)',
                          boxShadow: '0 0 8px var(--accent-glow)',
                        }}
                      />
                    )}
                  </Link>
                )
              })}
            </nav>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexShrink: 0,
              }}
            >
              <motion.button
                type="button"
                onClick={handleThemeToggle}
                whileTap={BUTTON_TAP}
                aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
                title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
                className="hs-hit-slop"
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isDark
                    ? scrolled
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.05)'
                    : scrolled
                    ? 'rgba(255, 255, 255, 0.75)'
                    : 'rgba(0, 0, 0, 0.04)',
                  border: isDark
                    ? '1px solid rgba(255, 255, 255, 0.14)'
                    : '1px solid rgba(0, 0, 0, 0.08)',
                  boxShadow: isDark
                    ? 'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 2px 8px rgba(0, 0, 0, 0.25)'
                    : 'inset 0 1px 1px rgba(255, 255, 255, 1), 0 2px 6px rgba(0, 0, 0, 0.04)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  transition:
                    'border-color 0.2s ease, color 0.2s ease, background-color 0.3s ease',
                  flexShrink: 0,
                  outline: 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--accent)'
                  e.currentTarget.style.color = 'var(--accent)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = isDark
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(0, 0, 0, 0.08)'
                  e.currentTarget.style.color = 'var(--text-primary)'
                }}
              >
                <motion.div
                  animate={{
                    scaleX: themeKnobStretched ? 1.12 : 1,
                    scaleY: themeKnobStretched ? 0.92 : 1,
                  }}
                  transition={NO_BOUNCE_SPRING}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    {isDark ? (
                      <motion.div
                        key="sun"
                        variants={ICON_MORPH_VARIANTS}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Sun size={16} />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="moon"
                        variants={ICON_MORPH_VARIANTS}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Moon size={16} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </motion.button>

              <a
                href="https://chat.whatsapp.com/Kk4EPaNeHkp8oNQZ8O0ZR7"
                target="_blank"
                rel="noopener noreferrer"
                className="hs-join-btn hs-pressable"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  height: '36px',
                  padding: '0 6px 0 14px',
                  borderRadius: '9999px',
                  background:
                    'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)',
                  color: '#ffffff',
                  fontSize: '0.83rem',
                  fontWeight: 700,
                  letterSpacing: '0.01em',
                  textDecoration: 'none',
                  boxShadow:
                    '0 4px 16px var(--accent-glow), inset 0 1px 1px 0 rgba(255, 255, 255, 0.45)',
                  transition:
                    'transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease',
                  cursor: 'pointer',
                  flexShrink: 0,
                  userSelect: 'none',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.02)'
                  e.currentTarget.style.boxShadow =
                    '0 6px 22px var(--accent-glow), inset 0 1px 1px 0 rgba(255, 255, 255, 0.6)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)'
                  e.currentTarget.style.boxShadow =
                    '0 4px 16px var(--accent-glow), inset 0 1px 1px 0 rgba(255, 255, 255, 0.45)'
                }}
              >
                <span>Join the Club</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: 'rgba(255, 255, 255, 0.25)',
                    boxShadow:
                      'inset 0 1px 1px 0 rgba(255, 255, 255, 0.5), 0 1px 2px rgba(0, 0, 0, 0.1)',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    lineHeight: 1,
                    transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  className="hs-join-arrow"
                >
                  ↗
                </span>
              </a>

              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="hs-mobile-toggle hs-hit-slop"
                style={{
                  display: 'none',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  background: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(255, 255, 255, 0.65)',
                  border: isDark
                    ? '1px solid rgba(255, 255, 255, 0.14)'
                    : '1px solid rgba(0, 0, 0, 0.08)',
                  boxShadow: isDark
                    ? 'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 2px 8px rgba(0, 0, 0, 0.25)'
                    : 'inset 0 1px 1px rgba(255, 255, 255, 1), 0 2px 6px rgba(0, 0, 0, 0.04)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  cursor: 'pointer',
                  gap: '4px',
                  padding: 0,
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    width: '16px',
                    height: '2px',
                    background: 'var(--text-primary)',
                    borderRadius: '1px',
                    transition: 'all 0.25s ease',
                    transform: mobileMenuOpen
                      ? 'rotate(45deg) translate(4px, 4px)'
                      : 'none',
                  }}
                />
                <span
                  style={{
                    width: '16px',
                    height: '2px',
                    background: 'var(--text-primary)',
                    borderRadius: '1px',
                    transition: 'all 0.25s ease',
                    opacity: mobileMenuOpen ? 0 : 1,
                  }}
                />
                <span
                  style={{
                    width: '16px',
                    height: '2px',
                    background: 'var(--text-primary)',
                    borderRadius: '1px',
                    transition: 'all 0.25s ease',
                    transform: mobileMenuOpen
                      ? 'rotate(-45deg) translate(4px, -4px)'
                      : 'none',
                  }}
                />
              </button>
            </div>
          </div>
        </header>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: DURATIONS.exit, ease: EASE_EXIT } }}
              transition={{ duration: DURATIONS.enter, ease: EASE_OUT }}
              onClick={() => setMobileMenuOpen(false)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.45)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                zIndex: 1000,
              }}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%', transition: { duration: DURATIONS.exit, ease: EASE_EXIT } }}
              transition={HANDHELD_SPRING}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={{ left: 0.08, right: 0.45 }}
              onDragEnd={(_, info) => {
                if (info.offset.x > 85 || info.velocity.x > 360) {
                  setMobileMenuOpen(false)
                }
              }}
              style={{
                position: 'fixed',
                top: 0,
                right: 0,
                bottom: 0,
                width: '300px',
                background: isDark
                  ? 'rgba(14, 20, 27, 0.92)'
                  : 'rgba(255, 255, 255, 0.94)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                borderLeft: isDark
                  ? '1px solid rgba(255, 255, 255, 0.12)'
                  : '1px solid rgba(0, 0, 0, 0.08)',
                boxShadow: '-12px 0 45px rgba(0, 0, 0, 0.35)',
                zIndex: 1001,
                padding:
                  'calc(env(safe-area-inset-top, 0px) + 28px) calc(env(safe-area-inset-right, 0px) + 24px) calc(env(safe-area-inset-bottom, 0px) + 28px) 24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                touchAction: 'pan-y',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '32px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <ShieldLogo size={30} />
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '1.2rem',
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                      }}
                    >
                      HackShield
                    </span>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={BUTTON_TAP}
                    onClick={() => setMobileMenuOpen(false)}
                    className="hs-hit-slop"
                    aria-label="Close menu"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '50%',
                      color: 'var(--text-primary)',
                      width: '34px',
                      height: '34px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      fontSize: '1.1rem',
                    }}
                  >
                    ✕
                  </motion.button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  {NAV_LINKS.map((link, idx) => {
                    const isActive =
                      link.to === '/'
                        ? pathname === '/'
                        : link.to === '/ctf'
                        ? pathname === '/ctf'
                        : pathname.startsWith(link.to)

                    return (
                      <motion.div
                        key={link.to}
                        initial={{ opacity: 0, x: 14 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: DURATIONS.enter,
                          ease: EASE_OUT,
                          delay: idx * 0.03,
                        }}
                      >
                        <Link
                          href={link.to}
                          transitionTypes={['nav-forward']}
                          onClick={() => setMobileMenuOpen(false)}
                          style={{
                            padding: '12px 18px',
                            borderRadius: '9999px',
                            fontSize: '1rem',
                            fontWeight: isActive ? 700 : 500,
                            color: isActive
                              ? 'var(--accent)'
                              : 'var(--text-primary)',
                            background: isActive
                              ? 'var(--accent-dim)'
                              : 'transparent',
                            textDecoration: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            transition: 'all 0.2s ease',
                          }}
                        >
                          <span>{link.label}</span>
                          {isActive && (
                            <span
                              style={{
                                color: 'var(--accent)',
                                fontSize: '0.8rem',
                              }}
                            >
                              ●
                            </span>
                          )}
                        </Link>
                      </motion.div>
                    )
                  })}
                </div>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <motion.button
                  type="button"
                  whileTap={BUTTON_TAP}
                  onClick={(e) => openRegistrationNotice(e.currentTarget)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    width: '100%',
                    padding: '12px',
                    borderRadius: '9999px',
                    background:
                      'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)',
                    color: '#ffffff',
                    fontWeight: 700,
                    textDecoration: 'none',
                    fontSize: '0.95rem',
                    boxShadow: '0 4px 16px rgba(168, 85, 247, 0.45)',
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  <span>Register</span>
                  <span>↗</span>
                </motion.button>
                <a
                  href="https://chat.whatsapp.com/Kk4EPaNeHkp8oNQZ8O0ZR7"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="hs-pressable"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    width: '100%',
                    padding: '12px',
                    borderRadius: '9999px',
                    background: 'var(--accent)',
                    color: '#ffffff',
                    fontWeight: 700,
                    textDecoration: 'none',
                    fontSize: '0.95rem',
                    boxShadow: '0 4px 16px var(--accent-glow)',
                  }}
                >
                  <span>Join the Community</span>
                  <span>↗</span>
                </a>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {registrationNoticeOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: DURATIONS.exit, ease: EASE_EXIT } }}
            transition={{ duration: DURATIONS.enter, ease: EASE_OUT }}
            onMouseDown={() => setRegistrationNoticeOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1100,
              display: 'grid',
              placeItems: 'center',
              padding: '24px',
              background: 'rgba(0, 0, 0, 0.56)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="registration-notice-title"
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{
                opacity: 0,
                scale: 0.95,
                y: 6,
                transition: { duration: DURATIONS.exit, ease: EASE_EXIT },
              }}
              transition={{ duration: DURATIONS.enter, ease: EASE_OUT }}
              onMouseDown={(event) => event.stopPropagation()}
              style={{
                transformOrigin: noticeOrigin,
                width: 'min(100%, 460px)',
                padding: '32px',
                borderRadius: '24px',
                textAlign: 'left',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                boxShadow: 'var(--shadow-layered-lg)',
              }}
            >
              <p
                style={{
                  margin: '0 0 10px',
                  color: 'var(--accent)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                }}
              >
                REGISTRATION STATUS
              </p>
              <h2
                id="registration-notice-title"
                style={{ margin: '0 0 12px', lineHeight: 1.2 }}
              >
                No current event registrations are active.
              </h2>
              <p
                style={{
                  margin: '0 0 24px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.65,
                  fontWeight: 400,
                }}
              >
                Please check back when the next HackShield event is announced.
              </p>
              <motion.button
                ref={registrationNoticeCloseRef}
                type="button"
                whileTap={BUTTON_TAP}
                onClick={() => setRegistrationNoticeOpen(false)}
                className="hs-hit-slop"
                style={{
                  border: 'none',
                  borderRadius: '9999px',
                  padding: '12px 22px',
                  background: 'var(--accent)',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontWeight: 700,
                }}
              >
                Got it
              </motion.button>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .hs-register-overlay-btn:hover {
          transform: scale(1.03);
          box-shadow: 0 10px 28px -2px rgba(168, 85, 247, 0.7), inset 0 1px 1px 0 rgba(255, 255, 255, 0.75) !important;
        }
        .hs-register-overlay-btn:hover .hs-register-arrow {
          transform: translate(2px, -2px);
        }
        .hs-register-overlay-btn:active {
          transform: scale(0.97) !important;
        }
        .hs-join-btn:hover .hs-join-arrow {
          transform: translate(2px, -2px);
        }
        .hs-join-btn:active {
          transform: scale(0.97) !important;
        }
        @media (max-width: 1280px) {
          .hs-desktop-nav {
            display: none !important;
          }
          .hs-join-btn {
            display: none !important;
          }
          .hs-mobile-toggle {
            display: flex !important;
          }
        }
        @media (max-width: 640px) {
          .hs-nav-wrapper {
            padding: calc(env(safe-area-inset-top, 0px) + 10px) 12px 0 !important;
            gap: 8px !important;
          }
          .hs-register-overlay-btn {
            height: 38px !important;
            padding: 0 12px !important;
            font-size: 0.80rem !important;
            gap: 5px !important;
          }
          .hs-register-arrow {
            width: 18px !important;
            height: 18px !important;
            font-size: 0.72rem !important;
          }
        }
        @media (max-width: 500px) {
          .hs-brand-sub {
            display: none !important;
          }
        }
        @media (max-width: 360px) {
          .hs-nav-content {
            padding: 0 8px !important;
            gap: 8px !important;
          }
          .hs-nav-brand {
            gap: 6px !important;
          }
          .hs-nav-brand-name {
            font-size: 0.9rem !important;
          }
        }
        @media (max-width: 420px) {
          .hs-register-overlay-btn {
            height: 34px !important;
            padding: 0 10px !important;
            font-size: 0.76rem !important;
          }
          .hs-register-arrow {
            display: none !important;
          }
        }
      `}</style>
    </>
  )
}
