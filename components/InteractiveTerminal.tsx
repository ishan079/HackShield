'use client'

import { useState, useRef, useEffect, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useInView } from 'react-intersection-observer'
import { Check, Copy } from 'lucide-react'
import { useToast } from '@/context/ToastContext'
import {
  BUTTON_TAP,
  DURATIONS,
  EASE_OUT,
  ICON_MORPH_VARIANTS,
} from '@/lib/motion'
import { middleTruncate } from '@/lib/text'
import { TerminalLine } from '@/types'

const INITIAL_HISTORY: TerminalLine[] = [
  {
    type: 'system',
    text: 'HackShield Interactive Security Sandbox v2.4 (Bihta Node)',
  },
  { type: 'system', text: 'Type “help” or click one of the quick actions below.' },
  { type: 'cmd', cmd: 'cat challenge.txt' },
  {
    type: 'output',
    text: 'CIPHERTEXT: VEdWMk1HUnBaM2xmVTNScGRHVnVaSE52Ym1sbGQwMWZjSFJ3YmpFPQ==',
  },
  { type: 'output', text: 'Task: Decipher the flag to join the Hall of Fame.' },
]

const SAMPLE_FLAG = 'FLAG{H4CK_L34RN_D3F3ND_T0G3TH3R_IITP_2026}'

export default function InteractiveTerminal() {
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.15 })
  const { showToast } = useToast()

  const [inputVal, setInputVal] = useState('')
  const [history, setHistory] = useState<TerminalLine[]>(INITIAL_HISTORY)
  const [isDecrypting, setIsDecrypting] = useState(false)
  const [copiedFlag, setCopiedFlag] = useState(false)
  const terminalBodyRef = useRef<HTMLDivElement | null>(null)
  const hasMountedRef = useRef(false)

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }
    if (terminalBodyRef.current) {
      terminalBodyRef.current.scrollTop = terminalBodyRef.current.scrollHeight
    }
  }, [history])

  const handleCopyFlag = async () => {
    try {
      await navigator.clipboard?.writeText(SAMPLE_FLAG)
      setCopiedFlag(true)
      setTimeout(() => setCopiedFlag(false), 1600)
      showToast({
        title: 'Flag copied',
        description: SAMPLE_FLAG,
        variant: 'success',
      })
    } catch {
      showToast({
        title: 'Copy unavailable in browser',
        variant: 'info',
      })
    }
  }

  const handleCommand = (cmdStr: string) => {
    const raw = cmdStr.trim()
    const cmd = raw.toLowerCase()
    if (!raw) return

    const newHistory: TerminalLine[] = [...history, { type: 'cmd', cmd: raw }]

    switch (cmd) {
      case 'help':
        newHistory.push({
          type: 'output',
          text: 'AVAILABLE COMMANDS: cat challenge.txt | decrypt | solve | whoami | clear',
        })
        break
      case 'cat challenge.txt':
        newHistory.push({
          type: 'output',
          text: 'CIPHERTEXT: VEdWMk1HUnBaM2xmVTNScGRHVnVaSE52Ym1sbGQwMWZjSFJ3YmpFPQ==\nClue: Dual base64 layer with IIT Patna salt.',
        })
        break
      case 'decrypt':
      case 'solve':
        setIsDecrypting(true)
        newHistory.push({
          type: 'system',
          text: '[*] Initializing cryptographic permutation matrices...',
        })
        setTimeout(() => {
          setHistory((prev) => [
            ...prev,
            { type: 'system', text: '[*] Bypassing padding oracles... OK' },
            {
              type: 'success',
              text: `[✓] SUCCESS! ${SAMPLE_FLAG}`,
            },
            {
              type: 'output',
              text: 'Welcome to the inner circle. Submit this at our next Rookie CTF!',
            },
          ])
          setIsDecrypting(false)
          showToast({
            title: 'Challenge decrypted',
            description: 'Flag unlocked in sandbox terminal.',
            variant: 'success',
          })
        }, 360)
        break
      case 'whoami':
        newHistory.push({
          type: 'output',
          text: 'uid=1000(guest_researcher) gid=1000(hackshield_community) groups=1000(hackshield),4(adm),27(sudo)',
        })
        break
      case 'clear': {
        const snapshot = [...history]
        setHistory([])
        setInputVal('')
        showToast({
          title: 'Terminal buffer cleared',
          variant: 'undo',
          onUndo: () => setHistory(snapshot),
        })
        return
      }
      default:
        newHistory.push({
          type: 'error',
          text: `bash: command not found: ${raw}. Type “help” for options.`,
        })
    }

    setHistory(newHistory)
    setInputVal('')
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    handleCommand(inputVal)
  }

  return (
    <motion.section
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: DURATIONS.sectionEnter, ease: EASE_OUT }}
      style={{
        width: '100%',
        maxWidth: '1280px',
        margin: '20px auto 60px',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          borderRadius: '28px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderTop: '1.5px solid var(--border-specular)',
          borderBottom: '1px solid var(--border-bottom)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div
          style={{
            padding: '12px 18px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '0' }}>
            <span
              style={{
                width: '11px',
                height: '11px',
                borderRadius: '50%',
                background: '#ff5f56',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                width: '11px',
                height: '11px',
                borderRadius: '50%',
                background: '#ffbd2e',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                width: '11px',
                height: '11px',
                borderRadius: '50%',
                background: '#27c93f',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span
              title="guest@hackshield-iitp: ~/challenges/crypto/challenge.txt"
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
                marginLeft: '8px',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              {middleTruncate('guest@hackshield-iitp: ~/challenges/crypto/challenge.txt', 42)}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            {[
              { label: 'cat challenge.txt', action: 'cat challenge.txt' },
              { label: 'Decrypt Flag ⚡', action: 'decrypt' },
              { label: 'whoami', action: 'whoami' },
            ].map((btn) => (
              <motion.button
                key={btn.action}
                type="button"
                whileTap={BUTTON_TAP}
                onClick={() => handleCommand(btn.action)}
                disabled={isDecrypting}
                className="hs-hit-slop"
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: '0.72rem',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: 'var(--accent-dim)',
                  color: 'var(--accent)',
                  border: '1px solid var(--border-subtle)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  transition: 'background 0.2s ease, color 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--accent)'
                  e.currentTarget.style.color = '#ffffff'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--accent-dim)'
                  e.currentTarget.style.color = 'var(--accent)'
                }}
              >
                {btn.label}
              </motion.button>
            ))}

            <motion.button
              type="button"
              whileTap={BUTTON_TAP}
              onClick={() => handleCommand('clear')}
              disabled={isDecrypting || history.length === 0}
              className="hs-hit-slop"
              style={{
                marginLeft: '12px',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '0.72rem',
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'transparent',
                color: 'var(--text-muted)',
                border: '1px solid var(--border-subtle)',
                cursor: history.length === 0 ? 'default' : 'pointer',
                fontWeight: 600,
                opacity: history.length === 0 ? 0.5 : 1,
                transition: 'border-color 0.2s ease, color 0.2s ease',
              }}
              onMouseEnter={(e) => {
                if (history.length > 0) {
                  e.currentTarget.style.borderColor = 'var(--color-red)'
                  e.currentTarget.style.color = 'var(--color-red)'
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-subtle)'
                e.currentTarget.style.color = 'var(--text-muted)'
              }}
            >
              clear
            </motion.button>
          </div>
        </div>

        <div
          ref={terminalBodyRef}
          style={{
            padding: '24px',
            minHeight: '220px',
            maxHeight: '340px',
            overflowY: 'auto',
            overflowX: 'hidden',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '0.86rem',
            lineHeight: 1.7,
            wordBreak: 'break-word',
            overflowWrap: 'anywhere',
          }}
        >
          {history.map((line, idx) => (
            <div key={idx} style={{ marginBottom: '6px', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
              {line.type === 'system' && (
                <span style={{ color: 'var(--text-muted)' }}>{line.text}</span>
              )}
              {line.type === 'cmd' && (
                <div>
                  <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
                    guest@iitp:~$
                  </span>{' '}
                  <span style={{ color: 'var(--text-primary)' }}>
                    {line.cmd}
                  </span>
                </div>
              )}
              {line.type === 'output' && (
                <div
                  style={{
                    color: 'var(--text-secondary)',
                    paddingLeft: '14px',
                    wordBreak: 'break-word',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {line.text}
                </div>
              )}
              {line.type === 'success' && (
                <div
                  className="hs-success-pulse"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                    color: 'var(--color-green)',
                    fontWeight: 700,
                    padding: '4px 10px 4px 14px',
                    borderRadius: '8px',
                    textShadow: '0 0 10px var(--color-green-glow)',
                    wordBreak: 'break-word',
                    overflowWrap: 'anywhere',
                  }}
                >
                  <span>{line.text}</span>
                  <motion.button
                    type="button"
                    whileTap={BUTTON_TAP}
                    onClick={handleCopyFlag}
                    aria-label="Copy decrypted flag"
                    className="hs-hit-slop"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      fontSize: '0.72rem',
                      gap: '5px',
                    }}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      {copiedFlag ? (
                        <motion.span
                          key="copied"
                          variants={ICON_MORPH_VARIANTS}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          style={{ display: 'inline-flex', color: 'var(--color-green)' }}
                        >
                          <Check size={13} aria-hidden="true" />
                        </motion.span>
                      ) : (
                        <motion.span
                          key="copy"
                          variants={ICON_MORPH_VARIANTS}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          style={{ display: 'inline-flex' }}
                        >
                          <Copy size={13} aria-hidden="true" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                    <span>{copiedFlag ? 'Copied' : 'Copy'}</span>
                  </motion.button>
                </div>
              )}
              {line.type === 'error' && (
                <div style={{ color: 'var(--color-red)', paddingLeft: '14px', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                  {line.text}
                </div>
              )}
            </div>
          ))}

          <form
            onSubmit={onSubmit}
            style={{ display: 'flex', alignItems: 'center', marginTop: '10px' }}
          >
            <label
              htmlFor="terminal-cmd-input"
              style={{
                color: 'var(--accent)',
                fontWeight: 700,
                marginRight: '8px',
              }}
            >
              guest@iitp:~$
            </label>
            <input
              id="terminal-cmd-input"
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="type help, decrypt, whoami..."
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '0.86rem',
                color: 'var(--text-primary)',
              }}
            />
          </form>
        </div>
      </div>
    </motion.section>
  )
}

