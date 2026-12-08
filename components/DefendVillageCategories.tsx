'use client'

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  Binary,
  Bot,
  Globe,
  HelpCircle,
  Lock,
  Radio,
  Search,
  Shield,
  Terminal,
} from 'lucide-react'

type TrackFilter = 'offensive' | 'defensive' | 'misc'

interface DisciplineItem {
  name: string
  tag: string
  track: TrackFilter
  accent: string
  accentBg: string
  desc: string
  topics: string[]
  icon: ReactNode
}

const LIGHT_WOOD_SIGNS = ['pale-oak', 'bamboo', 'cherry', 'jungle'] as const
const DARK_WOOD_SIGNS = ['dark-oak', 'mangrove', 'crimson', 'warped', 'acacia', 'poplar'] as const

const CTF_DISCIPLINES: DisciplineItem[] = [
  {
    name: 'Web Security',
    tag: 'WEB',
    track: 'offensive',
    accent: '#34d399',
    accentBg: 'rgba(52, 211, 153, 0.12)',
    desc: 'Exploit web applications from authentication flaws to server-side request smuggling.',
    topics: ['SQLi', 'SSRF', 'OAuth', 'JWT'],
    icon: <Globe size={20} color="#34d399" />,
  },
  {
    name: 'PWN',
    tag: 'PWN',
    track: 'offensive',
    accent: '#fb7185',
    accentBg: 'rgba(251, 113, 133, 0.12)',
    desc: 'Binary exploitation and memory corruption challenges targeting compiled services.',
    topics: ['Stack Overflow', 'ROP', 'Heap', 'Format String'],
    icon: <Terminal size={20} color="#fb7185" />,
  },
  {
    name: 'Reverse Engineering',
    tag: 'REV',
    track: 'offensive',
    accent: '#fb923c',
    accentBg: 'rgba(251, 146, 60, 0.12)',
    desc: 'Dissect ELF/PE binaries, defeat anti-debugging checks, and recover hidden logic.',
    topics: ['Ghidra', 'IDA Pro', 'x86/ARM', 'Unpacking'],
    icon: <Binary size={20} color="#fb923c" />,
  },
  {
    name: 'Cryptography',
    tag: 'CRYPTO',
    track: 'misc',
    accent: '#c084fc',
    accentBg: 'rgba(192, 132, 252, 0.14)',
    desc: 'Analyze flawed cipher implementations, number theory shortcuts, and oracle leaks.',
    topics: ['RSA', 'ECC', 'Padding Oracle', 'Block Ciphers'],
    icon: <Lock size={20} color="#c084fc" />,
  },
  {
    name: 'Digital Forensics & Steganography',
    tag: 'FORENSICS',
    track: 'defensive',
    accent: '#38bdf8',
    accentBg: 'rgba(56, 189, 248, 0.12)',
    desc: 'Inspect captured memory, network traffic, and embedded artifacts to reconstruct events.',
    topics: ['Volatility', 'PCAP', 'Disk Carving', 'Stego'],
    icon: <Search size={20} color="#38bdf8" />,
  },
  {
    name: 'OSINT & Recon',
    tag: 'OSINT',
    track: 'defensive',
    accent: '#fbbf24',
    accentBg: 'rgba(251, 191, 36, 0.12)',
    desc: 'Open-source intelligence gathering, geolocation, and public footprint correlation.',
    topics: ['Geolocation', 'Metadata', 'DNS', 'Footprinting'],
    icon: <Radio size={20} color="#fbbf24" />,
  },
  {
    name: 'AI Security',
    tag: 'AI',
    track: 'offensive',
    accent: '#a78bfa',
    accentBg: 'rgba(167, 139, 250, 0.14)',
    desc: 'Security risks in modern AI applications, agent tool boundaries, and model behavior.',
    topics: ['Prompt Injection', 'Guardrails', 'Extraction'],
    icon: <Bot size={20} color="#a78bfa" />,
  },
  {
    name: 'SOC & Defence',
    tag: 'SOC',
    track: 'defensive',
    accent: '#60a5fa',
    accentBg: 'rgba(96, 165, 250, 0.12)',
    desc: 'Real-world defense, alert triage, and incident timeline reconstruction from telemetry.',
    topics: ['SIEM Logs', 'Detection', 'Triage', 'Hardening'],
    icon: <Shield size={20} color="#60a5fa" />,
  },
  {
    name: 'Misc.',
    tag: 'MISC',
    track: 'misc',
    accent: '#e879f9',
    accentBg: 'rgba(232, 121, 249, 0.12)',
    desc: 'Restricted shell escapes, scripting puzzles, and cross-domain problem solving.',
    topics: ['Pyjail', 'Scripting', 'Protocols'],
    icon: <HelpCircle size={20} color="#e879f9" />,
  },
]

interface DefendVillageCategoriesProps {
  isLowPerf: boolean
  ease: readonly [number, number, number, number]
  cardFloatHandlers: Record<string, unknown>
}

export default function DefendVillageCategories({
  isLowPerf,
  ease,
  cardFloatHandlers,
}: DefendVillageCategoriesProps) {
  return (
    <section
      id="categories"
      style={{ marginTop: '72px' }}
      aria-labelledby="mc-categories-heading"
    >
      <motion.div
        className="mc-section-head"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.45, ease }}
      >
        <div>
          <div className="mc-kicker">Challenge Domains</div>
          <h2 id="mc-categories-heading" className="mc-section-title">
            CTF Categories
          </h2>
        </div>
      </motion.div>

      <div className="mc-disciplines-grid">
        {CTF_DISCIPLINES.map((item, idx) => (
          <motion.article
            key={item.tag}
            className="mc-discipline-card mc-wall-sign"
            data-wood-light={LIGHT_WOOD_SIGNS[idx % LIGHT_WOOD_SIGNS.length]}
            data-wood-dark={DARK_WOOD_SIGNS[idx % DARK_WOOD_SIGNS.length]}
            data-sign-accent={idx % 2 === 0 ? 'amethyst' : 'glowstone'}
            initial={{ opacity: 0, y: isLowPerf ? 8 : 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            {...cardFloatHandlers}
            viewport={{ once: true, amount: 0.12 }}
            transition={{
              duration: 0.4,
              delay: isLowPerf ? 0 : Math.min(idx * 0.03, 0.2),
              ease,
            }}
          >
            <div>
              <div className="mc-discipline-head">
                <div
                  className="mc-discipline-icon"
                  style={{ background: item.accentBg }}
                >
                  {item.icon}
                </div>
                <span
                  className="mc-discipline-tag"
                  style={{
                    color: item.accent,
                    background: item.accentBg,
                    border: `1px solid ${item.accent}3d`,
                  }}
                >
                  {item.tag}
                </span>
              </div>

              <h3
                className="mc-minecraft-subhead"
                style={{
                  fontSize: 'calc(15px * 1.618)',
                  color: 'var(--mc-text-primary)',
                  margin: '0 0 8px',
                }}
              >
                {item.name}
              </h3>

              <p
                style={{
                  fontSize: '15px',
                  lineHeight: 1.62,
                  color: 'var(--mc-text-muted)',
                  margin: 0,
                }}
              >
                {item.desc}
              </p>
            </div>

            <div className="mc-topic-row">
              {item.topics.map((topic) => (
                <span key={topic} className="mc-topic-chip">
                  {topic}
                </span>
              ))}
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  )
}
