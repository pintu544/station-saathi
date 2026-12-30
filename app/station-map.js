import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { mapLayout, mapSize } from '../lib/station-map.js'
import { prioritySlot, status } from '../lib/simulator.js'

const position = ({ x, y }) => ({ left: x / mapSize * 100 + '%', top: y / mapSize * 100 + '%' })

function Tiles({ tiles }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <p role="status">Street tiles unavailable. Pins still work.</p>
  return tiles.map(tile => <img key={tile.src} alt="" width="256" height="256"
    style={position(tile)} src={tile.src} onError={() => setFailed(true)} />)
}

function Route({ route: { from, to } }) {
  return <svg className="route-line" viewBox={`0 0 ${mapSize} ${mapSize}`} aria-hidden="true">
    <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="white" strokeWidth="10" />
    <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#1149ba" strokeWidth="6" />
    <circle cx={from.x} cy={from.y} r="10" fill="#1149ba" stroke="white" strokeWidth="3" />
  </svg>
}

export default function StationMap({ stations, selected, slot, choose, mode, setMode }) {
  const closeUp = mode === 'route'
  const { tiles, pins, route } = mapLayout(stations, slot.incident, closeUp)
  function control(station, item = prioritySlot(station)) {
    return {
      'aria-label': [station.name, station.id, status(item)].join(', '),
      'aria-pressed': station === selected,
      onClick: () => choose(station, item),
    }
  }
  return <section className="station-map panel" aria-label="Delhi station map">
    <div className="map-layout">
      <div className="map-surface">
        <Tiles key={tiles[0].src} tiles={tiles} />
        {route && <Route route={route} />}
        {pins.map(pin => <button key={pin.station.id} {...control(pin.station, closeUp ? slot : undefined)}
          className={'map-pin ' + status(closeUp ? slot : prioritySlot(pin.station))} style={position(pin)}>
          <MapPin fill="currentColor" strokeWidth={1.5} />
          {pin.station.id.slice(-2)}
        </button>)}
        <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
      </div>
      <div className="map-index">
        {stations.map(station => {
          const health = status(prioritySlot(station))
          return <button key={station.id} className={health} {...control(station)}>
            <span>{station.id.slice(-2)}</span>
            <strong>{station.name}</strong>
            <small>{health}</small>
          </button>
        })}
      </div>
    </div>
    <div className="map-caption">
      {route ? <>
        <span><b>{route.name} → {selected.name}</b> · {route.distance.toFixed(1)} km · Simulated direct route</span>
        <button onClick={() => setMode(closeUp ? 'map' : 'route')}>{closeUp ? 'Show station pins' : 'Zoom to route'}</button>
      </> : <span>Simulated Delhi stations · Select a pin to inspect a station.</span>}
    </div>
  </section>
}
