import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { TripStop } from './types'

export function TripMap({ stops, onPick }: { stops: TripStop[]; onPick?: (id: string) => void }) {
  const host = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!host.current) return
    const map = L.map(host.current, { scrollWheelZoom: false })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map)
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const layer = L.layerGroup().addTo(map)
    const points: L.LatLngExpression[] = []
    stops.forEach((stop, index) => {
      if (stop.lat == null || stop.lng == null) return
      const point: L.LatLngExpression = [stop.lat, stop.lng]
      points.push(point)
      const icon = L.divIcon({
        className: 'trip-pin',
        html: `<span>${index + 1}</span>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      })
      const marker = L.marker(point, { icon, title: stop.name }).addTo(layer)
      marker.bindPopup(`<strong>${index + 1}. ${stop.name}</strong><br>${stop.location}`)
      marker.on('click', () => onPick?.(stop.id))
    })
    if (points.length > 1) L.polyline(points, { color: '#ff5a36', weight: 4 }).addTo(layer)
    if (points.length === 1) map.setView(points[0]!, 6)
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [24, 24] })
    return () => {
      layer.remove()
    }
  }, [stops, onPick])

  return <div ref={host} className="trip-map" role="application" aria-label="Interactive route map with numbered stops" />
}
