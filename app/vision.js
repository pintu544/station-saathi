import { ImagePlus, ScanText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { decodePhoto, visionLimit } from '../lib/photos.js'

const reviews = new WeakMap()

async function analyze(file, mode, signal) {
  if (file.size > visionLimit) return { error: 'too-large' }
  try {
    const response = await fetch('/api/vision?mode=' + mode, {
      method: 'POST', body: file, headers: { 'Content-Type': file.type },
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    })
    const result = await response.json()
    if (!response.ok) return { error: result.error || 'unavailable' }
    if (mode === 'ocr' && typeof result.text === 'string' && result.text.trim()) return result
    if (mode === 'evidence' && typeof result.related === 'boolean' &&
        Array.isArray(result.tags) && result.tags.every(tag => typeof tag === 'string')) return result
  } catch { /* Keep local evidence and drafts intact. */ }
  return { error: 'unavailable' }
}

function useUpload() {
  const current = useRef(null)
  useEffect(() => () => current.current?.abort(), [])
  return current
}

export function EvidenceCheck({ photo, label, setBusy }) {
  const [result, setResult] = useState(() => reviews.get(photo))
  const [loading, setLoading] = useState(false)
  const upload = useUpload()
  async function check() {
    const controller = upload.current = new AbortController()
    setLoading(true)
    setBusy(true)
    const data = await analyze(photo.file, 'evidence', controller.signal)
    if (controller.signal.aborted) return
    if (!data.error) reviews.set(photo, data)
    setResult(data)
    setBusy(false)
    setLoading(false)
  }
  const problems = {
    'not-configured': 'Azure Vision is not configured.',
    'invalid-image': 'Azure Vision could not read this photo.',
    'too-large': 'Azure Vision checks require a photo up to 4 MB.',
  }
  return <>
    {setBusy && (!result || result.error) && <button type="button" className="analyze" onClick={check}
      aria-label={'Check ' + label.toLowerCase() + ' with Azure Vision'}>Check with Azure Vision</button>}
    <small role="status" className="vision-result">{loading ? 'Checking photo with Azure Vision…'
      : result?.error ? (problems[result.error] || 'Azure Vision unavailable.') + ' Review locally.'
      : result && <>Azure Vision · {result.related ? 'Possible equipment match' : 'Equipment unclear'}
        {result.tags.length > 0 && ' · ' + result.tags.join(', ')}. Verify the photo manually.</>}</small>
  </>
}

const issues = {
  'not-configured': 'Azure Vision उपलब्ध नहीं है। रिपोर्ट लिखें।',
  'invalid-image': 'फ़ोटो पढ़ी नहीं जा सकी। दूसरी फ़ोटो चुनें।',
  'too-large': '4 MB तक की फ़ोटो चुनें।',
  'too-much-text': 'बहुत ज़्यादा टेक्स्ट है। केवल रिपोर्ट का फ़ोटो चुनें।',
  'empty-text': 'कोई टेक्स्ट नहीं मिला। साफ़ फ़ोटो चुनें या रिपोर्ट लिखें।',
}

export function OcrInput({ disabled, busy, setBusy, onText }) {
  const [notice, setNotice] = useState('')
  const input = useRef(null)
  const [filename, setFilename] = useState('')
  const upload = useUpload()
  async function read() {
    const file = input.current.files[0]
    if (!file) return setNotice('पहले एक फ़ोटो चुनें।')
    if (file.size > visionLimit) return setNotice(issues['too-large'])
    const controller = upload.current = new AbortController()
    setBusy(true)
    let result
    try {
      await decodePhoto(file)
      if (controller.signal.aborted) return
      result = await analyze(file, 'ocr', controller.signal)
    } catch { result = { error: 'invalid-image' } }
    if (controller.signal.aborted) return
    setBusy(false)
    if (result.error) return setNotice(issues[result.error] || 'Azure Vision से जवाब नहीं मिला। फिर कोशिश करें या रिपोर्ट लिखें।')
    input.current.value = ''
    setFilename('')
    onText(result.text.trim())
    setNotice('टेक्स्ट जोड़ दिया है। दर्ज करने से पहले रिपोर्ट जाँचें।')
  }
  return <div className="speech ocr">
    <h2><ScanText size={20} />फ़ोटो से रिपोर्ट पढ़ें</h2>
    <p id="ocr-help">JPEG, PNG या WebP · 4 MB तक। पढ़ने के लिए फ़ोटो Azure Vision को भेजी जाएगी।</p>
    <div className="voice-actions">
      <label htmlFor="ocr"><ImagePlus size={18} />फ़ोटो चुनें
        <input type="file" name="ocr" id="ocr" ref={input} accept="image/jpeg,image/png,image/webp"
          aria-describedby="ocr-help" disabled={busy} onChange={event => {
            setFilename(event.target.files[0]?.name ?? '')
            setNotice('')
          }} />
      </label>
      {busy ? <button type="button" onClick={() => {
        upload.current.abort()
        setBusy(false)
        setNotice('रद्द किया। रिपोर्ट नहीं बदली।')
      }}>पढ़ना रद्द करें</button>
        : <button type="button" disabled={disabled} onClick={read}>फ़ोटो भेजें और पढ़ें</button>}
    </div>
    {filename && <p className="file-name" dir="auto">{filename}</p>}
    <p role="status">{busy ? 'Azure Vision फ़ोटो पढ़ रहा है…' : notice}</p>
  </div>
}
