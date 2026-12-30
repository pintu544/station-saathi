import { locations } from '../fixtures/stations.js'

const tileSize = 256
export const mapSize = 2 * tileSize
const radians = Math.PI / 180

// Web Mercator world pixels. The overview spans four tiles around Delhi.
function project(id, zoom) {
  const [lat, lon] = locations[id]
  const size = tileSize * 2 ** zoom
  return {
    x: size * (lon + 180) / 360,
    y: size * (1 - Math.asinh(Math.tan(lat * radians)) / Math.PI) / 2,
  }
}

export function activeJob(incident) {
  return incident?.job && !incident.hazard && ['OnSite', 'Verifying'].includes(incident.state)
    ? incident.job : null
}

export function mapLayout(stations, incident, focusRoute) {
  const job = activeJob(incident)
  const showRoute = job && stations.some(s => s.id === incident.stationId)
  const closeUp = focusRoute && showRoute
  const zoom = closeUp ? 13 : 11
  let left = 1462 * tileSize
  let top = 853 * tileSize
  const local = point => ({ x: point.x - left, y: point.y - top })

  let route = null
  if (showRoute) {
    const [lat, , direction] = locations[incident.stationId]
    const end = project(incident.stationId, zoom)
    const pixels = job.distance * tileSize * 2 ** zoom / (40075 * Math.cos(lat * radians))
    const start = {
      x: end.x + pixels * Math.cos(direction * radians),
      y: end.y + pixels * Math.sin(direction * radians),
    }
    if (closeUp) {
      left = Math.round((start.x + end.x - mapSize) / 2)
      top = Math.round((start.y + end.y - mapSize) / 2)
    }
    route = { from: local(start), to: local(end), name: job.name, distance: job.distance }
  }

  const tiles = []
  for (let x = Math.floor(left / tileSize); x * tileSize < left + mapSize; x++) {
    for (let y = Math.floor(top / tileSize); y * tileSize < top + mapSize; y++) {
      tiles.push({
        src: `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`,
        ...local({ x: x * tileSize, y: y * tileSize }),
      })
    }
  }
  const pins = stations.filter(s => !closeUp || s.id === incident.stationId)
    .map(station => ({ station, ...local(project(station.id, zoom)) }))
  return { tiles, pins, route }
}
