import { useEffect, useRef, useState } from 'react'
import { Square, Volume2 } from 'lucide-react'
import { warningText } from '../lib/warnings.js'

const unavailable = 'Sarvam उपलब्ध नहीं है।'
const playbackError = 'आवाज़ नहीं चल सकी। फिर कोशिश करें।'

function dispose(job) {
  if (!job) return
  clearTimeout(job.timer)
  job.controller.abort()
  if (job.audio) {
    job.audio.onended = job.audio.onerror = null
    job.audio.pause()
    job.audio.removeAttribute('src')
  }
  if (job.url) URL.revokeObjectURL(job.url)
  if (job.speech) {
    job.speech.onstart = job.speech.onend = job.speech.onerror = null
    window.speechSynthesis.cancel()
  }
}

export default function WarningPlayer({ prompt, disabled, onBusy }) {
  const current = useRef(null)
  const [source, setSource] = useState('')
  const [fallback, setFallback] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => () => {
    const job = current.current
    current.current = null
    dispose(job)
    if (job) onBusy?.(false)
  }, [onBusy])

  function finish(job, status, failed = false) {
    if (!job || current.current !== job) return
    current.current = null
    dispose(job)
    setSource('')
    onBusy?.(false)
    const browser = Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance)
    if (failed) setFallback(browser)
    setMessage(failed && !browser ? status + ' ब्राउज़र में आवाज़ उपलब्ध नहीं है। संदेश पढ़ें।' : status)
  }

  function start(source) {
    const job = { controller: new AbortController() }
    current.current = job
    setSource(source)
    onBusy?.(true)
    setMessage(source + ' की आवाज़ तैयार हो रही है…')
    job.timer = setTimeout(() => finish(job, playbackError, true), 20000)
    return job
  }

  function playing(job, source) {
    if (current.current !== job) return
    job.started = true
    clearTimeout(job.timer)
    job.timer = setTimeout(() => finish(job, playbackError, true), 45000)
    setMessage(source + ' से चेतावनी चल रही है।')
  }

  async function play() {
    if (current.current || disabled) return
    const job = start('Sarvam')
    try {
      const response = await fetch('/api/sarvam/tts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: job.controller.signal, body: JSON.stringify(prompt),
      })
      if (!response.ok || response.headers.get('content-type') !== 'audio/wav') {
        return finish(job, unavailable, true)
      }
      const clip = await response.blob()
      if (current.current !== job) return
      job.url = URL.createObjectURL(clip)
      const audio = job.audio = new Audio(job.url)
      audio.onended = () => finish(job, 'Sarvam की चेतावनी पूरी हुई।')
      audio.onerror = () => finish(job, playbackError, true)
      await audio.play()
      playing(job, 'Sarvam')
    } catch {
      finish(job, job.audio ? playbackError : unavailable, true)
    }
  }

  function speak() {
    if (current.current || disabled) return
    const job = start('ब्राउज़र')
    try {
      const speech = job.speech = new SpeechSynthesisUtterance(warningText(prompt))
      speech.lang = 'hi-IN'
      speech.onstart = () => playing(job, 'ब्राउज़र')
      speech.onend = () => finish(job, job.started ? 'ब्राउज़र की चेतावनी पूरी हुई।' : playbackError, !job.started)
      speech.onerror = () => finish(job, 'ब्राउज़र में हिंदी नहीं चल सकी। संदेश पढ़ें या फिर कोशिश करें।', true)
      window.speechSynthesis.speak(speech)
    } catch {
      finish(job, playbackError, true)
    }
  }

  function stop() {
    finish(current.current, 'चेतावनी रोकी गई।')
  }

  const stopLabel = <><Square size={15} />आवाज़ रोकें</>
  return <div className="warning-player">
    <div className="voice-actions">
      {source !== 'ब्राउज़र' && <button type="button" disabled={disabled} onClick={source ? stop : play}>
        {source ? stopLabel : <><Volume2 size={18} />{fallback ? 'Sarvam फिर आज़माएँ' : 'चेतावनी सुनें'}</>}
      </button>}
      {fallback && source !== 'Sarvam' && <button type="button" disabled={disabled} onClick={source ? stop : speak}>
        {source ? stopLabel : 'ब्राउज़र से सुनें'}
      </button>}
    </div>
    <div role="status">{disabled ? 'सुनने के लिए पहले रिकॉर्डिंग पूरी करें।' : message}</div>
  </div>
}
