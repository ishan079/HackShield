'use client'

import React, { createContext, useCallback, useContext, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Info, RotateCcw, X } from 'lucide-react'
import {
  BUTTON_TAP,
  DURATIONS,
  EASE_EXIT,
  EASE_OUT,
  HANDHELD_SPRING,
} from '@/lib/motion'

export type ToastVariant = 'info' | 'success' | 'undo'

export interface ToastOptions {
  title: string
  description?: string
  variant?: ToastVariant
  undoLabel?: string
  onUndo?: () => void
  durationMs?: number
}

interface ToastEntry extends ToastOptions {
  id: string
  variant: ToastVariant
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => string
  dismissToast: (id: string) => void
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => '',
  dismissToast: () => {},
})

export function useToast(): ToastContextValue {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id)
    if (existingTimer) {
      clearTimeout(existingTimer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (options: ToastOptions) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      const variant: ToastVariant =
        options.variant ?? (options.onUndo ? 'undo' : 'info')
      const durationMs = options.durationMs ?? (options.onUndo ? 5200 : 3400)

      setToasts((prev) => [...prev.slice(-2), { ...options, id, variant }])

      const timer = setTimeout(() => {
        dismissToast(id)
      }, durationMs)
      timersRef.current.set(id, timer)

      return id
    },
    [dismissToast]
  )

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        style={{
          position: 'fixed',
          right: 'calc(env(safe-area-inset-right, 0px) + 20px)',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
          zIndex: 1200,
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          width: 'min(380px, calc(100vw - 32px))',
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => {
            const isSuccess = toast.variant === 'success'
            return (
              <motion.div
                key={toast.id}
                layout
                role="status"
                initial={{ opacity: 0, scale: 0.95, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: 0.95,
                  x: 36,
                  transition: { duration: DURATIONS.exit, ease: EASE_EXIT },
                }}
                transition={{ duration: DURATIONS.enter, ease: EASE_OUT }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0.14, right: 0.45 }}
                dragTransition={{ bounceStiffness: 380, bounceDamping: 34 }}
                onDragEnd={(_event, info) => {
                  if (info.offset.x > 75 || info.velocity.x > 360) {
                    dismissToast(toast.id)
                  }
                }}
                className={isSuccess ? 'hs-success-pulse' : undefined}
                style={{
                  pointerEvents: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 14px 12px 16px',
                  borderRadius: '16px',
                  background: 'var(--bg-glass)',
                  border: isSuccess
                    ? '1px solid var(--color-green-border)'
                    : '1px solid var(--border-subtle)',
                  borderTop: '1.5px solid var(--border-specular)',
                  boxShadow: 'var(--shadow-card)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  color: 'var(--text-primary)',
                  cursor: 'grab',
                  touchAction: 'pan-y',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: '2px',
                      color: isSuccess ? 'var(--color-green)' : 'var(--accent)',
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  >
                    {isSuccess ? <CheckCircle2 size={17} /> : <Info size={17} />}
                  </span>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.88rem',
                        fontWeight: 600,
                        lineHeight: 1.3,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {toast.title}
                    </div>
                    {toast.description ? (
                      <div
                        style={{
                          fontSize: '0.79rem',
                          lineHeight: 1.45,
                          color: 'var(--text-secondary)',
                          marginTop: '3px',
                        }}
                      >
                        {toast.description}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexShrink: 0,
                  }}
                >
                  {toast.onUndo ? (
                    <motion.button
                      type="button"
                      whileTap={BUTTON_TAP}
                      transition={HANDHELD_SPRING}
                      onClick={() => {
                        toast.onUndo?.()
                        dismissToast(toast.id)
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        minHeight: '32px',
                        borderRadius: '9999px',
                        background: 'var(--accent-dim)',
                        border: '1px solid var(--accent)',
                        color: 'var(--accent)',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      <span>{toast.undoLabel ?? 'Undo'}</span>
                    </motion.button>
                  ) : null}

                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    className="hs-hit-slop"
                    onClick={() => dismissToast(toast.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
