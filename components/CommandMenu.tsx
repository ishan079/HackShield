'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  Compass,
  Copy,
  Flag,
  Moon,
  Search,
  Sparkles,
  Sun,
  Terminal,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import {
  BUTTON_TAP,
  DURATIONS,
  EASE_EXIT,
  EASE_OUT,
  NO_BOUNCE_SPRING,
} from '@/lib/motion'
import { middleTruncate } from '@/lib/text'

interface CommandEntry {
  id: string
  group: 'Navigate' | 'Actions' | 'Resources'
  label: string
  hint?: string
  shortcut?: string
  keywords: string
  icon: React.ReactNode
  run: () => void
}

export const OPEN_COMMAND_MENU_EVENT = 'hackshield:open-command-menu'

export function triggerCommandMenu() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_MENU_EVENT))
  }
}

export default function CommandMenu() {
  const router = useRouter()
  const { theme, toggleTheme } = useTheme()
  const { showToast } = useToast()
  const isDark = theme === 'dark'

  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsOpen((prev) => !prev)
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault()
        setIsOpen(false)
      }
    }
    const onCustomOpen = () => setIsOpen(true)

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(OPEN_COMMAND_MENU_EVENT, onCustomOpen)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(OPEN_COMMAND_MENU_EVENT, onCustomOpen)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    setQuery('')
    setActiveIndex(0)
    const timer = setTimeout(() => inputRef.current?.focus(), 20)
    return () => clearTimeout(timer)
  }, [isOpen])

  const entries: CommandEntry[] = useMemo(
    () => [
      {
        id: 'nav-home',
        group: 'Navigate',
        label: 'Go to Home',
        hint: '/',
        keywords: 'home landing hero pillars terminal',
        icon: <Compass size={16} aria-hidden="true" />,
        run: () => router.push('/', { transitionTypes: ['nav-back'] }),
      },
      {
        id: 'nav-programs',
        group: 'Navigate',
        label: 'Explore Programs & 6-Week Pathway',
        hint: '/programs',
        keywords: 'programs bootcamp curriculum weeks roadmap',
        icon: <Sparkles size={16} aria-hidden="true" />,
        run: () => router.push('/programs', { transitionTypes: ['nav-forward'] }),
      },
      {
        id: 'nav-ctf',
        group: 'Navigate',
        label: 'Open Flagship CTF Hub',
        hint: '/ctf',
        keywords: 'ctf flagship tournament disciplines countdown',
        icon: <Flag size={16} aria-hidden="true" />,
        run: () => router.push('/ctf', { transitionTypes: ['nav-forward'] }),
      },
      {
        id: 'nav-mini-ctf',
        group: 'Navigate',
        label: 'Open Monthly Mini CTF Arena',
        hint: '/ctf?type=mini',
        keywords: 'mini ctf sprint pwn.college arena',
        icon: <Terminal size={16} aria-hidden="true" />,
        run: () => router.push('/ctf?type=mini', { transitionTypes: ['nav-forward'] }),
      },
      {
        id: 'nav-leaderboard',
        group: 'Navigate',
        label: 'View Mini CTF Leaderboard',
        hint: '/leaderboard',
        keywords: 'leaderboard top 10 rankings solves',
        icon: <Trophy size={16} aria-hidden="true" />,
        run: () => router.push('/leaderboard', { transitionTypes: ['nav-forward'] }),
      },
      {
        id: 'nav-resources',
        group: 'Navigate',
        label: 'Browse Security Toolkit & Resources',
        hint: '/resources',
        keywords: 'resources tryhackme htb portswigger ghidra cyberchef',
        icon: <BookOpen size={16} aria-hidden="true" />,
        run: () => router.push('/resources', { transitionTypes: ['nav-forward'] }),
      },
      {
        id: 'nav-about',
        group: 'Navigate',
        label: 'Meet Organizers & Club Principles',
        hint: '/about',
        keywords: 'about team organizers leads principles vision',
        icon: <Users size={16} aria-hidden="true" />,
        run: () => router.push('/about', { transitionTypes: ['nav-forward'] }),
      },
      {
        id: 'act-theme',
        group: 'Actions',
        label: isDark ? 'Switch to light mode' : 'Switch to dark mode',
        shortcut: 'Theme',
        keywords: 'theme dark light appearance contrast',
        icon: isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />,
        run: () => {
          const nextMode = isDark ? 'light' : 'dark'
          toggleTheme()
          showToast({
            title: `Switched to ${nextMode} mode`,
            variant: 'undo',
            onUndo: () => toggleTheme(),
          })
        },
      },
      {
        id: 'act-copy-email',
        group: 'Actions',
        label: 'Copy coordinator email',
        hint: middleTruncate('aayush_25s12res03@iitp.ac.in', 24),
        keywords: 'copy email contact coordinator aayush',
        icon: <Copy size={16} aria-hidden="true" />,
        run: () => {
          navigator.clipboard?.writeText('aayush_25s12res03@iitp.ac.in').catch(() => {})
          showToast({
            title: 'Coordinator email copied',
            description: 'aayush_25s12res03@iitp.ac.in',
            variant: 'success',
          })
        },
      },
      {
        id: 'res-pwn',
        group: 'Resources',
        label: 'Open PortSwigger Web Academy',
        hint: middleTruncate('https://portswigger.net/web-security', 26),
        keywords: 'portswigger web xss sqli burp',
        icon: <BookOpen size={16} aria-hidden="true" />,
        run: () => window.open('https://portswigger.net/web-security', '_blank', 'noopener,noreferrer'),
      },
      {
        id: 'res-cyberchef',
        group: 'Resources',
        label: 'Launch CyberChef',
        hint: middleTruncate('https://gchq.github.io/CyberChef', 26),
        keywords: 'cyberchef decode base64 hex crypto',
        icon: <Terminal size={16} aria-hidden="true" />,
        run: () => window.open('https://gchq.github.io/CyberChef', '_blank', 'noopener,noreferrer'),
      },
    ],
    [isDark, router, showToast, toggleTheme]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return entries
    return entries.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        (item.hint ?? '').toLowerCase().includes(q)
    )
  }, [entries, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  const executeEntry = (entry: CommandEntry | undefined) => {
    if (!entry) return
    setIsOpen(false)
    entry.run()
  }

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      )
    } else if (event.key === 'Enter' && filtered[activeIndex]) {
      event.preventDefault()
      executeEntry(filtered[activeIndex])
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: DURATIONS.dropdownExit, ease: EASE_EXIT } }}
          transition={{ duration: DURATIONS.dropdownEnter, ease: EASE_OUT }}
          onMouseDown={() => setIsOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1300,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: 'max(12vh, calc(env(safe-area-inset-top, 0px) + 56px))',
            paddingLeft: '16px',
            paddingRight: '16px',
            background: 'rgba(6, 10, 16, 0.62)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Command menu"
            className="hs-command-dialog"
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.95,
              y: -8,
              transition: { duration: DURATIONS.dropdownExit, ease: EASE_EXIT },
            }}
            transition={{ duration: DURATIONS.dropdownEnter, ease: EASE_OUT }}
            onMouseDown={(event) => event.stopPropagation()}
            style={{
              width: 'min(100%, 580px)',
              borderRadius: '22px',
              background: isDark ? 'rgba(14, 20, 28, 0.96)' : 'rgba(255, 255, 255, 0.96)',
              border: '1px solid var(--border-subtle)',
              borderTop: '1.5px solid var(--border-specular)',
              boxShadow: 'var(--shadow-card-hover)',
              overflow: 'hidden',
              transformOrigin: '50% 0%',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '14px 18px',
                borderBottom: '1px solid var(--border-divider)',
              }}
            >
              <Search size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <label
                  htmlFor="hs-command-input"
                  style={{
                    display: 'block',
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                    marginBottom: '2px',
                  }}
                >
                  Quick command search
                </label>
                <input
                  ref={inputRef}
                  id="hs-command-input"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onInputKeyDown}
                  placeholder="Jump to a page, toggle theme, or launch a tool…"
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    fontSize: '0.96rem',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <motion.button
                type="button"
                whileTap={BUTTON_TAP}
                onClick={() => setIsOpen(false)}
                aria-label="Close command menu"
                className="hs-hit-slop"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  background: 'var(--tag-bg)',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                }}
              >
                <X size={15} aria-hidden="true" />
              </motion.button>
            </div>

            <div
              role="listbox"
              aria-label="Command results"
              style={{
                maxHeight: 'min(52vh, 380px)',
                overflowY: 'auto',
                padding: '8px',
              }}
            >
              {filtered.length === 0 ? (
                <div
                  style={{
                    padding: '32px 20px',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                    No commands matching “{query}”.
                  </p>
                  <motion.button
                    type="button"
                    whileTap={BUTTON_TAP}
                    onClick={() => setQuery('')}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '9999px',
                      background: 'var(--accent)',
                      color: 'var(--text-on-accent)',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                    }}
                  >
                    Clear search
                  </motion.button>
                </div>
              ) : (
                filtered.map((entry, idx) => {
                  const isSelected = idx === activeIndex
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => executeEntry(entry)}
                      style={{
                        position: 'relative',
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 14px',
                        borderRadius: '12px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                        zIndex: 1,
                      }}
                    >
                      {isSelected && (
                        <motion.div
                          layoutId="cmd-active-item"
                          transition={NO_BOUNCE_SPRING}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: '12px',
                            background: 'var(--accent-dim)',
                            border: '1px solid var(--accent-subtle)',
                            zIndex: -1,
                          }}
                        />
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '30px',
                            height: '30px',
                            borderRadius: '8px',
                            background: isSelected ? 'var(--accent)' : 'var(--tag-bg)',
                            color: isSelected ? 'var(--text-on-accent)' : 'var(--accent)',
                            flexShrink: 0,
                            transition: 'background 0.15s ease, color 0.15s ease',
                          }}
                        >
                          {entry.icon}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '0.9rem',
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {entry.label}
                          </div>
                          {entry.hint ? (
                            <div
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: '0.72rem',
                                color: 'var(--text-muted)',
                              }}
                            >
                              {entry.hint}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.72rem',
                          color: 'var(--text-muted)',
                          flexShrink: 0,
                        }}
                      >
                        <span>{entry.group}</span>
                        {isSelected && <ArrowRight size={13} color="var(--accent)" aria-hidden="true" />}
                      </span>
                    </button>
                  )
                })
              )}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                padding: '10px 18px',
                borderTop: '1px solid var(--border-divider)',
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span>
                  <kbd className="hs-kbd">↑</kbd> <kbd className="hs-kbd">↓</kbd> navigate
                </span>
                <span>
                  <kbd className="hs-kbd">↵</kbd> select
                </span>
              </div>
              <span>
                <kbd className="hs-kbd">Esc</kbd> close
              </span>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
