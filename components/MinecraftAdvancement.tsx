'use client'

import { useEffect } from 'react'
import { Award, X } from 'lucide-react'

export interface AdvancementData {
  id: string
  title: string
  subtitle: string
}

const SFX_STORAGE_KEY = 'hackshield-sfx'

export function isSfxEnabled(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(SFX_STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    // Ignore storage errors in private mode.
  }
}

/**
 * Plays a subtle two-note Minecraft-inspired chime using Web Audio API.
 * Safe no-op in SSR, muted state, reduced-motion environments, or blocked audio.
 */
export function playMinecraftAdvancementSfx(): void {
  if (typeof window === 'undefined') return
  if (!isSfxEnabled()) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return

    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const notes = [659.25, 987.77] // E5 -> B5

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now + idx * 0.09)

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09)
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.09 + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.24)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.09)
      osc.stop(now + idx * 0.09 + 0.26)
    })

    setTimeout(() => {
      void ctx.close().catch(() => {})
    }, 500)
  } catch {
    // Ignore audio context failures when autoplay/audio is unavailable.
  }
}

export default function MinecraftAdvancement({
  advancement,
  onDismiss,
}: {
  advancement: AdvancementData | null
  onDismiss: () => void
}) {
  useEffect(() => {
    if (!advancement) return
    const timer = setTimeout(onDismiss, 4500)
    return () => clearTimeout(timer)
  }, [advancement, onDismiss])

  if (!advancement) return null

  return (
    <aside
      className="mc-advancement-toast"
      aria-live="polite"
      aria-label={`Advancement Made: ${advancement.title}`}
    >
      <div className="mc-advancement-icon" aria-hidden="true">
        <Award size={20} color="#facc15" />
      </div>
      <div className="mc-advancement-copy">
        <div className="mc-advancement-kicker">Advancement Made!</div>
        <div className="mc-advancement-title">{advancement.title}</div>
        <div className="mc-advancement-sub">{advancement.subtitle}</div>
      </div>
      <button
        type="button"
        className="mc-advancement-close"
        aria-label="Dismiss advancement"
        onClick={onDismiss}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </aside>
  )
}
