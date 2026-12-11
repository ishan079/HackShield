'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { WRITEUP_CHUNK_BYTES, WRITEUP_MAX_BYTES, writeupFilename } from '@/lib/flagship-writeup'
import '../minecraft-ctf.css'

const API = '/api/v1/ctf/flagship/writeups'

async function checkResponse(response: Response) {
  if (response.ok) return
  const payload = await response.json().catch(() => null)
  throw new Error(payload?.error ?? 'Submission failed. Please try again.')
}

export default function WriteupForm() {
  const [teamName, setTeamName] = useState('')
  const [pending, setPending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [message, setMessage] = useState('')
  const submitting = useRef(false)
  const expectedFilename = teamName.trim() ? writeupFilename(teamName) : 'team_name.pdf'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || submitted) return
    const data = new FormData(event.currentTarget)
    const file = data.get('file')
    if (!(file instanceof File) || !file.size || file.size > WRITEUP_MAX_BYTES) {
      setMessage('Choose a PDF no larger than 12 MiB.')
      return
    }
    if (file.name !== expectedFilename) {
      setMessage(`Name your PDF exactly ${expectedFilename}.`)
      return
    }

    submitting.current = true
    setPending(true)
    setMessage('')
    let uploadId: string | undefined
    try {
      const start = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leaderName: data.get('leaderName'),
          rollNumber: data.get('rollNumber'),
          teamName: data.get('teamName'),
          filename: file.name,
          size: file.size,
        }),
      })
      await checkResponse(start)
      const draft = await start.json()
      if (typeof draft.uploadId !== 'string') throw new Error('The upload could not start. Please try again.')
      uploadId = draft.uploadId
      const headers = { 'X-Writeup-Upload': draft.uploadId }
      for (let offset = 0; offset < file.size; offset += WRITEUP_CHUNK_BYTES) {
        const result = await fetch(API, {
          method: 'PUT',
          headers: { ...headers, 'X-Writeup-Part': String(offset / WRITEUP_CHUNK_BYTES) },
          body: file.slice(offset, offset + WRITEUP_CHUNK_BYTES),
        })
        await checkResponse(result)
      }

      const result = await fetch(API, { method: 'PATCH', headers })
      await checkResponse(result)
      if ((await result.json()).submitted !== true) throw new Error('The submission could not be confirmed.')
      setSubmitted(true)
      setMessage('Your write-up was submitted successfully.')
    } catch (error) {
      if (uploadId) {
        await fetch(API, { method: 'DELETE', headers: { 'X-Writeup-Upload': uploadId } }).catch(() => {})
      }
      setMessage(error instanceof Error ? error.message : 'Submission failed. Please try again.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <main id="main-content" className="mc-ctf-page">
      <section className="mc-auth-shell" aria-labelledby="mc-auth-heading">
        <div className="mc-auth-container">
          <Link href="/ctf/defendthevillage" className="mc-auth-back">Back to Defend The Village</Link>
          <div className="mc-auth-card">
            <h1 id="mc-auth-heading" className="mc-minecraft-subhead mc-auth-title">Submit your write-up</h1>
            <p id="writeup-rules" className="mc-auth-intro">
              PDF files only, up to 12 MiB. The filename must be exactly <code>team_name.pdf</code>,
              using your CTFd team name with spaces replaced by underscores.
              {teamName.trim() && <> Your filename is <code>{expectedFilename}</code>.</>}
            </p>
            <form onSubmit={submit} className="mc-auth-form">
              <fieldset disabled={pending || submitted} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
                <div className="mc-auth-field">
                  <label className="mc-auth-label" htmlFor="writeup-leader">Team leader name</label>
                  <input className="mc-auth-input" id="writeup-leader" name="leaderName" autoComplete="name" maxLength={150} required />
                </div>
                <div className="mc-auth-field">
                  <label className="mc-auth-label" htmlFor="writeup-roll">Team leader roll number</label>
                  <input className="mc-auth-input" id="writeup-roll" name="rollNumber" maxLength={100} required />
                </div>
                <div className="mc-auth-field">
                  <label className="mc-auth-label" htmlFor="writeup-team">Team name</label>
                  <input className="mc-auth-input" id="writeup-team" name="teamName" value={teamName} onChange={(event) => setTeamName(event.target.value)} maxLength={150} required />
                </div>
                <div className="mc-auth-field">
                  <label className="mc-auth-label" htmlFor="writeup-file">Write-up PDF</label>
                  <input className="mc-auth-input" id="writeup-file" name="file" type="file" accept=".pdf,application/pdf" aria-describedby="writeup-rules" required />
                </div>
                <button type="submit" className="mc-btn-primary">{pending ? 'Submitting…' : 'Submit write-up'}</button>
              </fieldset>
            </form>
            {message && (
              <p
                className={`mc-auth-status ${submitted ? 'success' : 'error'}`}
                role={submitted ? 'status' : 'alert'}
                style={submitted ? { color: 'var(--color-green)', background: 'rgba(34, 197, 94, 0.12)', borderColor: 'var(--color-green)' } : undefined}
              >
                {message}
              </p>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
