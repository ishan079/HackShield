import type { Transition } from 'framer-motion'

/**
 * HackShield Motion System
 *
 * Principles enforced:
 * - Ease-out for entrances
 * - Ease-in-out for on-screen movements
 * - Exits ~20% shorter than entrances
 * - Popovers/modals start at scale 0.95 (never 0)
 * - No spring bounce on everyday UI transitions
 * - Handheld/drag gestures use spring physics (never tweened)
 * - List rows stagger at 30ms; details settle with follow-through
 * - All everyday interactions resolve well within the 400ms Doherty threshold
 */

export const EASE_OUT = [0.16, 1, 0.3, 1] as const
export const EASE_IN_OUT = [0.4, 0, 0.2, 1] as const
export const EASE_EXIT = [0.4, 0, 1, 1] as const

export const DURATIONS = {
  /** Fast high-frequency controls (nav hover, icon swaps) */
  frequent: 0.14,
  /** Dropdowns: 150-250ms enter, ~20% shorter exit */
  dropdownEnter: 0.19,
  dropdownExit: 0.15,
  /** Standard UI transitions & popovers */
  enter: 0.24,
  exit: 0.19,
  /** Larger card/section reveals */
  sectionEnter: 0.36,
  sectionExit: 0.28,
  /** Stagger intervals */
  staggerRow: 0.03,
  staggerDetail: 0.045,
} as const

/** Critically damped spring (zero bounce) for everyday layoutId & shared elements */
export const NO_BOUNCE_SPRING: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 42,
  mass: 0.8,
}

/** Spring physics reserved for handheld drag & rubber-band boundaries */
export const HANDHELD_SPRING: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 34,
  mass: 0.85,
}

/** Tactile press feedback */
export const BUTTON_TAP = { scale: 0.97 } as const

/** Cross-fade icons with scale and blur */
export const ICON_MORPH_VARIANTS = {
  initial: { opacity: 0, scale: 0.72, filter: 'blur(4px)' },
  animate: {
    opacity: 1,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: DURATIONS.dropdownEnter, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    scale: 0.72,
    filter: 'blur(4px)',
    transition: { duration: DURATIONS.dropdownExit, ease: EASE_EXIT },
  },
} as const

/** Compute CSS transform-origin relative to a popover/modal center from a trigger element */
export function getTriggerTransformOrigin(
  triggerEl: HTMLElement | null | undefined
): string {
  if (!triggerEl || typeof window === 'undefined') return 'center center'
  const rect = triggerEl.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const vw = window.innerWidth || 1
  const vh = window.innerHeight || 1
  const pctX = Math.max(5, Math.min(95, (cx / vw) * 100))
  const pctY = Math.max(5, Math.min(95, (cy / vh) * 100))
  return `${pctX.toFixed(1)}% ${pctY.toFixed(1)}%`
}
