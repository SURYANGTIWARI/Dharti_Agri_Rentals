import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { FleetUnit } from '@/types/farmer'
import type { MachineLocationRow } from '@/store/AdminContext'

export function LiveFleetMap({
  fleetUnits,
  locations,
  lang,
  operatorByUnit,
  activeJobByUnit,
}: {
  fleetUnits: FleetUnit[]
  locations: MachineLocationRow[]
  lang: 'en' | 'hi'
  operatorByUnit: Record<string, string>
  activeJobByUnit: Record<string, string>
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef<Map<string, L.Marker>>(new Map())

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: [22.76, 75.81], // Indore agricultural belt
      zoom: 10,
      scrollWheelZoom: false,
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map)
    mapRef.current = map
    const markers = markersRef.current
    return () => {
      markers.clear()
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const isHi = lang === 'hi'

    // Deterministic radial spread so co-located village markers never stack invisibly on top of each other
    const displayCoords = new Map<string, [number, number]>()
    const sorted = [...locations].sort((a, b) => a.machineUnitId.localeCompare(b.machineUnitId))
    for (let i = 0; i < sorted.length; i++) {
      const loc = sorted[i]
      let lat = loc.lat
      let lng = loc.lng
      const nearby = sorted.filter((o, idx) => idx < i && Math.abs(o.lat - loc.lat) < 0.045 && Math.abs(o.lng - loc.lng) < 0.065)
      if (nearby.length > 0) {
        const angle = (nearby.length * 137.5 * Math.PI) / 180
        lat += Math.sin(angle) * 0.032 * Math.ceil(nearby.length / 2)
        lng += Math.cos(angle) * 0.055 * Math.ceil(nearby.length / 2)
      }
      displayCoords.set(loc.machineUnitId, [lat, lng])
    }

    for (const loc of sorted) {
      const unit = fleetUnits.find((u) => u.id === loc.machineUnitId)
      if (!unit) continue
      const activeJob = activeJobByUnit[unit.id]
      const isDown = unit.status === 'Breakdown'
      const isActive = !isDown && Boolean(activeJob)
      const bg = isDown ? '#dc2626' : isActive ? '#d97706' : '#16a34a'
      const coords = displayCoords.get(unit.id) ?? [loc.lat, loc.lng]

      const icon = L.divIcon({
        className: 'dharti-map-marker',
        html: `<div style="background:${bg};color:#fff;font-size:9px;font-weight:700;padding:1.5px 5px;border-radius:999px;border:1.5px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.28);white-space:nowrap;line-height:1.25;">${unit.code}</div>`,
        iconSize: [48, 18],
        iconAnchor: [24, 9],
      })

      const opName = operatorByUnit[unit.id] ?? (isHi ? 'तय नहीं' : 'Unassigned')
      const jobText = activeJob ?? (isHi ? 'स्टैंडबाय' : 'Standby')
      const simTag = loc.isSimulated
        ? `<span style="display:inline-block;margin-top:4px;background:#fef3c7;color:#92400e;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;">${isHi ? 'Simulated (डेमो)' : 'Simulated'}</span>`
        : `<span style="display:inline-block;margin-top:4px;background:#dcfce7;color:#166534;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;">Live GPS</span>`

      const popupHtml = `
        <div style="font-size:12px;line-height:1.4;min-width:170px;">
          <strong>${unit.code} · ${isHi ? unit.labelHi : unit.label}</strong><br/>
          ${isHi ? 'स्थिति' : 'Status'}: <strong>${isDown ? 'Breakdown' : isActive ? 'Active' : 'Operational'}</strong><br/>
          ${isHi ? 'ऑपरेटर' : 'Operator'}: ${opName}<br/>
          ${isHi ? 'काम' : 'Job'}: ${jobText}<br/>
          ${isHi ? 'गति' : 'Speed'}: ${isActive ? loc.speedKmh.toFixed(1) : '0.0'} km/h<br/>
          ${isHi ? 'अपडेट' : 'Updated'}: ${new Date(loc.updatedAt).toLocaleTimeString('en-IN')}<br/>
          ${simTag}
        </div>
      `

      const existing = markersRef.current.get(unit.id)
      if (existing) {
        existing.setLatLng(coords).setIcon(icon).setPopupContent(popupHtml)
      } else {
        const marker = L.marker(coords, { icon }).addTo(map).bindPopup(popupHtml)
        markersRef.current.set(unit.id, marker)
      }
    }
  }, [fleetUnits, locations, lang, operatorByUnit, activeJobByUnit])

  return (
    <div
      ref={containerRef}
      aria-label="Live fleet OpenStreetMap view"
      className="h-[360px] sm:h-[420px] w-full rounded-xl border border-green-200 overflow-hidden z-0"
    />
  )
}
