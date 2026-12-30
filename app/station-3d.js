'use client'

import { useEffect, useRef, useState } from 'react'
import { Box, Rotate3d } from 'lucide-react'
import { faults, status } from '../lib/simulator.js'

const two = n => String(n).padStart(2, '0')

export default function Station3D({ station, slot }) {
  const host = useRef(null)
  const [state, setState] = useState('loading') // loading | ready | failed
  const health = status(slot)

  useEffect(() => {
    let viewer
    let cancelled = false
    async function load() {
      try {
        if (!customElements.get('model-viewer')) {
          await import('@google/model-viewer')
        }
        if (cancelled || !host.current) return
        viewer = document.createElement('model-viewer')
        viewer.setAttribute('src', '/station.glb')
        viewer.setAttribute('alt', '3D model of a battery swap station built in Pascal')
        viewer.setAttribute('camera-controls', '')
        viewer.setAttribute('camera-orbit', '35deg 62deg 55%')
        viewer.setAttribute('field-of-view', '24deg')
        viewer.setAttribute('min-camera-orbit', 'auto auto 35%')
        viewer.setAttribute('max-camera-orbit', 'auto auto 110%')
        viewer.setAttribute('auto-rotate', '')
        viewer.setAttribute('auto-rotate-delay', '2000')
        viewer.setAttribute('rotation-per-second', '12deg')
        viewer.setAttribute('shadow-intensity', '1')
        viewer.setAttribute('exposure', '1.1')
        viewer.setAttribute('loading', 'eager')
        viewer.addEventListener('load', () => !cancelled && setState('ready'))
        viewer.addEventListener('error', () => !cancelled && setState('failed'))
        host.current.replaceChildren(viewer)
      } catch {
        if (!cancelled) setState('failed')
      }
    }
    load()
    return () => { cancelled = true; viewer?.remove() }
  }, [])

  return <section className={'station-3d ' + health} aria-label="3D station model">
    <h3><Box size={19} />Station in 3D <span>Pascal model · drag to rotate</span></h3>
    <div className="station-3d-frame">
      <div ref={host} className="station-3d-host" />
      {state !== 'ready' && <div className="station-3d-fallback" role="status">
        <Rotate3d size={28} />
        {state === 'loading'
          ? 'Loading 3D station model…'
          : '3D model could not load here. The station layout: open shopfront, swap racks with battery slots, charging cabinets, service counter and waiting bench.'}
      </div>}
      <div className="station-3d-overlay" aria-live="polite">
        <strong>{station.name} · Slot {two(slot.number)}</strong>
        <span className={'health ' + health}><i />{health}</span>
        <small>{slot.fault ? faults[slot.fault].label + (slot.isolated ? ' · isolated' : '') : 'No fault on this slot'}
          {' · '}{slot.temperature}°C · {slot.voltage.toFixed(1)}V · {slot.current.toFixed(1)}A</small>
      </div>
    </div>
  </section>
}
