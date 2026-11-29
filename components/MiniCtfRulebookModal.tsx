'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ExternalLink, FileText, X } from 'lucide-react'
import {
  BUTTON_TAP,
  DURATIONS,
  EASE_EXIT,
  EASE_OUT,
  HANDHELD_SPRING,
} from '@/lib/motion'

export const MINI_CTF_DECLARATION =
  'I have read and agree to the HackShield Mini CTF pwn.college Rulebook. I will use my own pwn.college account, submit my correct username, work only on authorised challenge environments, and not share flags or solutions during the event.'

interface MiniCtfRulebookModalProps {
  isOpen: boolean
  onClose: () => void
  triggerOrigin?: string
}

export default function MiniCtfRulebookModal({
  isOpen,
  onClose,
  triggerOrigin = 'center center',
}: MiniCtfRulebookModalProps) {
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isMounted) return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="mini-ctf-rulebook-overlay"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: DURATIONS.exit, ease: EASE_EXIT } }}
          transition={{ duration: DURATIONS.enter, ease: EASE_OUT }}
          onMouseDown={onClose}
        >
          <motion.section
            className="mini-ctf-rulebook-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mini-ctf-rulebook-title"
            aria-describedby="mini-ctf-rulebook-intro"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.95,
              y: 12,
              transition: { duration: DURATIONS.exit, ease: EASE_EXIT },
            }}
            transition={HANDHELD_SPRING}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 380) {
                onClose()
              }
            }}
            onMouseDown={(event) => event.stopPropagation()}
            style={{ transformOrigin: triggerOrigin }}
          >
            <div
              aria-hidden="true"
              style={{
                width: '40px',
                height: '4px',
                borderRadius: '999px',
                background: 'var(--border-subtle)',
                margin: '10px auto 0',
                flexShrink: 0,
              }}
            />
            <header className="mini-ctf-rulebook-header">
              <div>
                <p className="mini-ctf-rulebook-kicker">
                  <FileText size={14} aria-hidden="true" /> HackShield Mini CTF
                </p>
                <h2 id="mini-ctf-rulebook-title">pwn.college Rulebook</h2>
              </div>
              <motion.button
                type="button"
                whileTap={BUTTON_TAP}
                className="mini-ctf-rulebook-close hs-hit-slop"
                onClick={onClose}
                aria-label="Close rulebook"
              >
                <X size={19} aria-hidden="true" />
              </motion.button>
            </header>

            <div className="mini-ctf-rulebook-content">
              <p id="mini-ctf-rulebook-intro" className="mini-ctf-rulebook-lede">
                This Mini CTF is a learning activity in a private pwn.college dojo.
                There are no prizes. By registering, you agree to these rules and
                the pwn.college ground rules.
              </p>

              <section>
                <h3>Before you register</h3>
                <ol>
                  <li>
                    Create a pwn.college account at{' '}
                    <a href="https://pwn.college/register" target="_blank" rel="noreferrer">
                      pwn.college/register <ExternalLink size={13} aria-hidden="true" />
                    </a>{' '}
                    if you do not already have one.
                  </li>
                  <li>
                    Enter your pwn.college username exactly as it appears on your
                    account. Do not enter a display name, email address, or profile URL.
                  </li>
                  <li>
                    Use your active <code>@iitp.ac.in</code> institute email. One
                    institute email and one pwn.college username can each register once.
                  </li>
                </ol>
              </section>

              <section>
                <h3>Join the HackShield dojo</h3>
                <ol>
                  <li>Sign in to your pwn.college account.</li>
                  <li>
                    Open the{' '}
                    <a
                      href="https://pwn.college/dojo/hackshield-iitp~13f8a31b/join/WeAreThePeople"
                      target="_blank"
                      rel="noreferrer"
                    >
                      HackShield dojo invitation <ExternalLink size={13} aria-hidden="true" />
                    </a>
                    .
                  </li>
                  <li>
                    Confirm that HackShield appears in your joined dojos, then open
                    it and begin the assigned challenges.
                  </li>
                  <li>Make sure you have completed the registration process.</li>
                </ol>
                <p className="mini-ctf-rulebook-note">
                  Keep the invitation link within the intended participant group.
                </p>
              </section>

              <section>
                <h3>Using pwn.college</h3>
                <ul>
                  <li>
                    Use the in-browser Terminal, VS Code workspace, or Desktop.
                    SSH setup is not required.
                  </li>
                  <li>
                    Read a challenge, start it, work only in its supplied environment,
                    and submit its flag in the dojo interface.
                  </li>
                  <li>
                    If an environment stops working, use its <strong>Restart</strong>{' '}
                    option instead of attempting to repair platform infrastructure.
                  </li>
                </ul>
              </section>

              <section>
                <h3>Rules of participation</h3>
                <ul>
                  <li>Work only on HackShield challenges and authorised environments.</li>
                  <li>Follow the pwn.college ground rules as well as these event rules.</li>
                  <li>
                    Do not share flags, direct solutions, walkthroughs, or live
                    answers while the Mini CTF is active.
                  </li>
                  <li>Use your own account and do not share accounts or credentials.</li>
                  <li>If you have not registered in the Mini CTF, please do so before attempting any challenges as we cannot record your participation officially even if you have most scores.</li>
                  <li>We “Hackshield” reserve the right to any alteration in this rulebook and all the decisions and judgement will be final.</li>
                </ul>
              </section>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
