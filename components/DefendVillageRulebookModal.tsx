'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileText, LoaderCircle, X } from 'lucide-react'

interface DefendVillageRulebookModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function DefendVillageRulebookModal({
  isOpen,
  onClose,
}: DefendVillageRulebookModalProps) {
  const [mounted, setMounted] = useState(false)
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [renderedPages, setRenderedPages] = useState<string[]>([])
  const [loadError, setLoadError] = useState(false)

  useEffect(() => setMounted(true), [])
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen) return

    let cancelled = false
    let loadingTask: { destroy: () => Promise<void> | void } | undefined
    setPageCount(null)
    setRenderedPages([])
    setLoadError(false)

    const renderRulebook = async () => {
      try {
        // Loading this only in the browser keeps PDF.js out of the server bundle.
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url,
        ).toString()

        const task = pdfjs.getDocument('/rulebooks/defend-the-village-rulebook.pdf')
        loadingTask = task
        const pdf = await task.promise
        if (cancelled) return
        setPageCount(pdf.numPages)

        const isMobile = window.innerWidth < 768
        const scale = isMobile ? 1.25 : 1.7
        const quality = isMobile ? 0.85 : 0.92

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber)
          if (cancelled) return
          const viewport = page.getViewport({ scale })
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d', { alpha: false })
          if (!context) throw new Error('Canvas is unavailable')
          canvas.width = Math.ceil(viewport.width)
          canvas.height = Math.ceil(viewport.height)
          await page.render({ canvas, canvasContext: context, viewport }).promise
          const dataUrl = canvas.toDataURL('image/jpeg', quality)
          canvas.width = 0
          canvas.height = 0
          ;(page as { cleanup?: () => void }).cleanup?.()
          if (cancelled) return
          setRenderedPages((current) => [...current, dataUrl])
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Unable to render Defend The Village rulebook', error)
          setLoadError(true)
        }
      }
    }

    void renderRulebook()
    return () => {
      cancelled = true
      void loadingTask?.destroy()
    }
  }, [isOpen])

  if (!mounted || !isOpen) return null

  return createPortal(
    <div className="mc-rulebook-overlay" role="presentation" onMouseDown={onClose}>
      <section
        className="mc-rulebook-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="defend-village-rulebook-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="mc-rulebook-header">
          <div>
            <p className="mc-rulebook-kicker"><FileText size={14} aria-hidden="true" /> Defend The Village</p>
            <h2 id="defend-village-rulebook-title">Official Rulebook</h2>
          </div>
          <button type="button" className="mc-rulebook-close" onClick={onClose} aria-label="Close rulebook"><X size={20} /></button>
        </header>
        <div className="mc-rulebook-pages" aria-label="Defend The Village Rulebook">
          {!renderedPages.length && !loadError && <p className="mc-rulebook-loading"><LoaderCircle size={18} aria-hidden="true" /> Rendering rulebook…</p>}
          {renderedPages.map((source, index) => <img key={index} className="mc-rulebook-page" src={source} alt={`Rulebook page ${index + 1}`} />)}
          {loadError && <p className="mc-rulebook-loading error">The rulebook could not be displayed. Please close and try again.</p>}
        </div>
        {pageCount && <p className="mc-rulebook-page-count">{pageCount} pages · Scroll to read</p>}
      </section>
    </div>,
    document.body
  )
}
