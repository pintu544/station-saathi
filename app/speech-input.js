import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Square, Send } from 'lucide-react'
import { maxAudioBytes, recordingTypes } from '../lib/recording.js'

const denied = 'माइक की अनुमति नहीं मिली। अनुमति दें या नीचे लिखें।'
const micError = 'माइक चालू नहीं हुआ। माइक जाँचें या नीचे लिखें।'
const empty = 'आवाज़ समझ नहीं आई। फिर बोलें या नीचे लिखें।'
const service = 'Sarvam से जवाब नहीं मिला। फिर कोशिश करें या नीचे लिखें।'
const badClip = 'रिकॉर्डिंग सही नहीं है। फिर बोलें या नीचे लिखें।'
const large = 'रिकॉर्डिंग 4 MB से बड़ी है। छोटा संदेश रिकॉर्ड करें।'

function recognitionAPI() {
  return window.SpeechRecognition || window.webkitSpeechRecognition
}

function release(stream) {
  stream?.getTracks().forEach(track => track.stop())
}

function dispose(job) {
  if (!job) return
  clearTimeout(job.timer)
  job.controller.abort()
  if (job.recorder?.state === 'recording') job.recorder.stop()
  release(job.stream)
  job.speech?.abort()
}

export default function SpeechInput({ onResult, setListening, disabled }) {
  const session = useRef(null)
  const mic = useRef(null)
  const [browser, setBrowser] = useState(false)
  const [format, setFormat] = useState('')
  const [provider, setProvider] = useState('Sarvam की जाँच हो रही है…')
  const [phase, setPhase] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setBrowser(Boolean(recognitionAPI()))
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    let active = true
    async function check() {
      try {
        const response = await fetch('/api/sarvam', { signal: controller.signal })
        const config = response.ok && await response.json()
        if (!active) return
        if (typeof config?.configured !== 'boolean') throw new Error()
        if (!config.configured) return setProvider('Sarvam की कुंजी उपलब्ध नहीं है।')
        const type = navigator.mediaDevices?.getUserMedia &&
          recordingTypes.find(type => window.MediaRecorder?.isTypeSupported?.(type))
        if (!type) return setProvider('इस ब्राउज़र में Sarvam रिकॉर्डिंग उपलब्ध नहीं है।')
        setProvider('भेजने पर रिकॉर्डिंग Sarvam को जाएगी। अधिकतम 25 सेकंड।')
        setFormat(type)
      } catch {
        if (active) setProvider('Sarvam की स्थिति नहीं मिली।')
      } finally {
        clearTimeout(timer)
      }
    }
    check()
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
      const job = session.current
      session.current = null
      dispose(job)
    }
  }, [])

  function begin(state, message) {
    const job = { controller: new AbortController() }
    session.current = job
    setListening(true)
    setPhase(state)
    setNotice(message)
    return job
  }

  function finish(job, message, result) {
    if (!job || job !== session.current) return
    session.current = null
    dispose(job)
    setListening(false)
    setPhase('')
    setNotice(message)
    if (result) onResult(result)
  }

  function dictate() {
    if (disabled || session.current) return
    const job = begin('browser-starting', 'माइक चालू हो रहा है…')
    try {
      const Recognition = recognitionAPI()
      const speech = job.speech = new Recognition()
      speech.lang = 'hi-IN'
      speech.continuous = false
      speech.interimResults = false
      speech.onstart = () => {
        if (session.current !== job) return
        setPhase('browser')
        setNotice('ब्राउज़र सुन रहा है…')
      }
      speech.onresult = event => {
        const result = event.results?.[event.resultIndex ?? 0]?.[0]?.transcript?.trim()
        finish(job, result ? 'ब्राउज़र ने लिखा है। रिपोर्ट जाँच लें।' : empty, result)
      }
      speech.onerror = event => finish(job, event.error === 'not-allowed' ? denied : empty)
      speech.onend = () => finish(job, empty)
      speech.start()
      job.timer = setTimeout(() => finish(job, empty), 25000)
    } catch {
      finish(job, micError)
    }
  }

  async function upload(job) {
    if (session.current !== job || job.sending) return
    job.sending = true
    setPhase('sending')
    setNotice('Sarvam आपकी रिपोर्ट लिख रहा है…')
    const body = new FormData()
    body.set('file', job.clip, 'report.' + format.slice(6))
    job.timer = setTimeout(() => finish(job, service), 20000)
    try {
      const response = await fetch('/api/sarvam/stt', { method: 'POST', body, signal: job.controller.signal })
      const data = await response.json()
      if (!response.ok) {
        const reason = data?.error === 'empty' ? empty : response.status === 413 ? large :
          response.status === 415 ? badClip : service
        return finish(job, reason)
      }
      const text = typeof data?.transcript === 'string' && data.transcript.trim()
      finish(job, text ? 'Sarvam ने लिखा है। रिपोर्ट जाँच लें।' : empty, text)
    } catch {
      finish(job, service)
    }
  }

  function stop(job, send) {
    if (!job || job !== session.current || job.recorder.state !== 'recording') return
    clearTimeout(job.timer)
    job.send = send
    setPhase('stopping')
    setNotice('रिकॉर्डिंग रुक रही है…')
    job.recorder.stop()
    release(job.stream)
  }

  async function record() {
    if (disabled || session.current) return
    const job = begin('permission', 'माइक की अनुमति दें।')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (session.current !== job) return release(stream)
      job.stream = stream
      const recorder = job.recorder = new MediaRecorder(stream, { mimeType: format })
      const chunks = []
      let size = 0
      recorder.ondataavailable = ({ data }) => {
        if (session.current !== job || !data.size) return
        size += data.size
        if (size > maxAudioBytes) return finish(job, large)
        chunks.push(data)
      }
      recorder.onerror = () => finish(job, micError)
      recorder.onstop = () => {
        if (session.current !== job) return
        clearTimeout(job.timer)
        release(stream)
        if (job.send === undefined || !size) return finish(job, badClip)
        job.clip = new Blob(chunks, { type: format })
        if (job.send) return upload(job)
        setPhase('ready')
        setNotice('25 सेकंड पूरे हुए। रिकॉर्डिंग भेजें या रद्द करें।')
      }
      recorder.start(1000)
      job.timer = setTimeout(() => stop(job, false), 25000)
      setPhase('recording')
      setNotice('रिकॉर्डिंग चालू है। 25 सेकंड में रुक जाएगी।')
    } catch (error) {
      finish(job, error.name === 'NotAllowedError' ? denied : micError)
    }
  }

  const dictating = phase === 'browser-starting' || phase === 'browser'
  const capturing = phase === 'recording' || phase === 'browser'
  const canSpeak = Boolean(format || browser)
  const recording = phase === 'recording'
  const ready = phase === 'ready'
  const pending = phase && !recording && !ready
  const action = recording ? 'रोकें और भेजें' : ready ? 'रिकॉर्डिंग भेजें'
    : format ? 'हिंदी में रिकॉर्ड करें' : 'ब्राउज़र से बोलें'

  function activate() {
    if (pending) return
    if (recording) return stop(session.current, true)
    if (ready) return upload(session.current)
    if (format) record()
    else dictate()
  }

  return <div className="speech recorder" data-capturing={capturing}>
    <div className="mic-row">
      {canSpeak ? <button ref={mic} className="mic-action" type="button" disabled={disabled}
        aria-disabled={Boolean(pending)} aria-describedby={dictating || !format ? 'browser-note' : 'sarvam-note'}
        onKeyDown={event => {
          // Holding Enter to start a recording must never also send it.
          if (event.key === 'Enter' && event.repeat) event.preventDefault()
        }}
        onClick={activate}>
        <span className="mic-disc">
          {recording ? <Square size={34} fill="currentColor" /> :
            ready || phase === 'sending' ? <Send size={38} /> : <Mic size={48} />}
        </span>
        {pending ? <span className="sr-only">{notice}</span> : action}
      </button> : <span className="mic-disc"><MicOff size={40} /></span>}
      <div className="mic-info">
        <p role="status">{notice}</p>
        {phase && <button type="button" onClick={() => {
          finish(session.current, 'रद्द किया। रिपोर्ट नहीं बदली।')
          mic.current.focus()
        }}>रद्द करें</button>}
        {(format || !browser) && <p id="sarvam-note">{provider}{!format && ' आप नीचे लिख सकते हैं।'}</p>}
        {browser && (!phase || dictating) && <>
          {format && !phase && <button type="button" disabled={disabled} aria-describedby="browser-note" onClick={() => {
            mic.current.focus()
            dictate()
          }}>ब्राउज़र से बोलें</button>}
          <p id="browser-note">ब्राउज़र आपकी आवाज़ ऑनलाइन सेवा को भेज सकता है।</p>
        </>}
        {!format && browser && <p id="sarvam-note">{provider} आप नीचे लिख सकते हैं।</p>}
      </div>
    </div>
  </div>
}
