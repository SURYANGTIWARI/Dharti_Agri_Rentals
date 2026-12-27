import type {
  BookingRecord,
  FleetUnit,
  MachineTypeId,
  Operator,
  TimeSlotOption,
} from '@/types/farmer'

export interface ServiceVillage {
  name: string
  nameHi: string
  lat: number
  lng: number
}

// Verified Indore-belt service villages (Madhya Pradesh, India)
export const INDORE_HUB_COORDS = { lat: 22.7179, lng: 75.8333 } as const
export const SERVICE_RADIUS_KM = 45

export const SERVICE_VILLAGES: ServiceVillage[] = [
  { name: 'Sanwer', nameHi: 'सांवेर', lat: 22.9739, lng: 75.8311 },
  { name: 'Depalpur', nameHi: 'देपालपुर', lat: 22.8514, lng: 75.5422 },
  { name: 'Hatod', nameHi: 'हातोद', lat: 22.7938, lng: 75.7393 },
  { name: 'Kampel', nameHi: 'कम्पेल', lat: 22.6177, lng: 76.0450 },
  { name: 'Betma', nameHi: 'बेटमा', lat: 22.6865, lng: 75.6146 },
  { name: 'Rau', nameHi: 'राऊ', lat: 22.6329, lng: 75.8086 },
  { name: 'Manglia', nameHi: 'मांगलिया', lat: 22.8146, lng: 75.9258 },
  { name: 'Kshipra', nameHi: 'क्षिप्रा', lat: 22.7100, lng: 75.9200 },
]

export const INDORE_VILLAGES = SERVICE_VILLAGES.map((v) => v.name)

export function getVillageDisplayName(name: string, lang: 'en' | 'hi'): string {
  const found = SERVICE_VILLAGES.find((v) => v.name === name)
  if (!found) return name
  return lang === 'hi' ? found.nameHi : found.name
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export interface NearestVillageMatch {
  village: ServiceVillage
  distanceKm: number
  distanceFromHubKm: number
  withinServiceArea: boolean
}

export function findNearestServiceVillage(lat: number, lng: number): NearestVillageMatch {
  let nearest = SERVICE_VILLAGES[0]
  let bestDist = Number.POSITIVE_INFINITY
  for (const v of SERVICE_VILLAGES) {
    const d = haversineKm(lat, lng, v.lat, v.lng)
    if (d < bestDist) {
      bestDist = d
      nearest = v
    }
  }
  const distFromHub = haversineKm(lat, lng, INDORE_HUB_COORDS.lat, INDORE_HUB_COORDS.lng)
  return {
    village: nearest,
    distanceKm: Math.round(bestDist * 10) / 10,
    distanceFromHubKm: Math.round(distFromHub * 10) / 10,
    withinServiceArea: distFromHub <= SERVICE_RADIUS_KM,
  }
}

export const REGULAR_TIME_SLOTS: TimeSlotOption[] = [
  { id: 'morning', label: '06:30 – 10:30', startMin: 390, endMin: 630 },
  { id: 'midday', label: '11:00 – 15:00', startMin: 660, endMin: 900 },
  { id: 'evening', label: '15:30 – 19:30', startMin: 930, endMin: 1170 },
]

export const FULL_DAY_SLOT: TimeSlotOption = {
  id: 'full-day',
  label: 'Full Day (06:30–19:30)',
  startMin: 390,
  endMin: 1170,
}

export const TIME_SLOTS: TimeSlotOption[] = [
  ...REGULAR_TIME_SLOTS,
  FULL_DAY_SLOT,
]

export function getSlotLabel(slotId: string, lang: 'en' | 'hi' = 'en'): string {
  if (slotId === 'full-day') {
    return lang === 'hi' ? 'पूरा दिन (06:30–19:30)' : FULL_DAY_SLOT.label
  }
  return TIME_SLOTS.find((s) => s.id === slotId)?.label ?? slotId
}

export function getSlotEstimateHours(slotId: string): number {
  return slotId === 'full-day' ? 9 : 3
}

export function estimateMachineAmount(
  rate: number | null,
  unit: 'hour' | 'acre' | 'ask',
  acres: number,
  slotId: string,
): number | null {
  if (rate === null || unit === 'ask') return null
  if (unit === 'hour') return rate * getSlotEstimateHours(slotId)
  return Math.round(rate * acres)
}

export function getTravelMinutes(fromVillage: string, toVillage: string): number {
  if (fromVillage === toVillage) return 20 // local turn-around & fueling buffer
  const a = SERVICE_VILLAGES.find((v) => v.name === fromVillage) ?? SERVICE_VILLAGES[0]
  const b = SERVICE_VILLAGES.find((v) => v.name === toVillage) ?? SERVICE_VILLAGES[0]
  const roadKm = haversineKm(a.lat, a.lng, b.lat, b.lng) * 1.25
  // Rural tractor/harvester road speed (~25 km/h) + 10 min loading buffer, rounded to 5 min
  const rawMin = Math.round(((roadKm / 25) * 60 + 10) / 5) * 5
  return Math.max(25, Math.min(90, rawMin))
}

export interface SlotCheckResult {
  available: boolean
  assignedMachineId: string
  assignedOperatorId: string
  travelMinutes: number
  reason?: string
  reasonHi?: string
  conflictingBookingId?: string
}

/**
 * Checks every existing active booking for time overlaps including village travel buffer
 * on BOTH machines AND operators. Never allows double-booking either resource.
 */
export function checkSlotAvailability(params: {
  machineTypeId: MachineTypeId
  village: string
  date: string
  slot: TimeSlotOption
  fleetUnits: FleetUnit[]
  operators: Operator[]
  existingBookings: BookingRecord[]
}): SlotCheckResult {
  const { machineTypeId, village, date, slot, fleetUnits, operators, existingBookings } = params

  const candidateUnits = fleetUnits.filter(
    (u) => u.machineTypeId === machineTypeId && u.status !== 'Breakdown',
  )
  const candidateOps = operators.filter((o) => o.specializations.includes(machineTypeId))

  if (candidateUnits.length === 0) {
    return {
      available: false,
      assignedMachineId: fleetUnits.find((u) => u.machineTypeId === machineTypeId)?.id ?? '',
      assignedOperatorId: candidateOps[0]?.id ?? '',
      travelMinutes: 0,
      reason: 'Machine is currently under breakdown maintenance. Waiting farmers have been notified.',
      reasonHi: 'मशीन अभी मरम्मत (ब्रेकडाउन) में है। प्रतीक्षा कर रहे किसानों को SMS से सूचित कर दिया गया है।',
    }
  }

  const activeSameDay = existingBookings.filter(
    (b) => b.date === date && (b.status === 'Confirmed' || b.status === 'In Progress'),
  )

  const overlapsWithTravel = (aStart: number, aEnd: number, bStart: number, bEnd: number, bufferMin: number) =>
    aStart < bEnd + bufferMin && bStart < aEnd + bufferMin

  let firstConflictMsg = ''
  let firstConflictMsgHi = ''
  let firstConflictId: string | undefined
  let sampleTravel = 20

  for (const unit of candidateUnits) {
    const unitBookings = activeSameDay.filter((b) => b.machineUnitId === unit.id)
    const unitConflict = unitBookings.find((b) => {
      const travel = getTravelMinutes(b.village, village)
      sampleTravel = travel
      return overlapsWithTravel(slot.startMin, slot.endMin, b.startMin, b.endMin, travel)
    })
    if (unitConflict) {
      if (!firstConflictMsg) {
        const travel = getTravelMinutes(unitConflict.village, village)
        firstConflictMsg = `${unit.code} is busy in ${unitConflict.village} (${TIME_SLOTS.find((s) => s.id === unitConflict.slotId)?.label ?? ''}) plus ${travel} min travel time to ${village}.`
        firstConflictMsgHi = `${unit.code} ${getVillageDisplayName(unitConflict.village, 'hi')} में व्यस्त है (${travel} मिनट आने-जाने के समय सहित)।`
        firstConflictId = unitConflict.id
      }
      continue
    }

    for (const op of candidateOps) {
      const opBookings = activeSameDay.filter((b) => b.operatorId === op.id)
      const opConflict = opBookings.find((b) => {
        const travel = getTravelMinutes(b.village, village)
        return overlapsWithTravel(slot.startMin, slot.endMin, b.startMin, b.endMin, travel)
      })
      if (!opConflict) {
        const lastSameDay = unitBookings.at(-1)
        const travel = lastSameDay
          ? getTravelMinutes(lastSameDay.village, village)
          : getTravelMinutes(unit.homeVillage, village)
        return {
          available: true,
          assignedMachineId: unit.id,
          assignedOperatorId: op.id,
          travelMinutes: travel,
        }
      } else if (!firstConflictMsg) {
        const travel = getTravelMinutes(opConflict.village, village)
        firstConflictMsg = `Operator ${op.name} is busy in ${opConflict.village} plus ${travel} min travel time.`
        firstConflictMsgHi = `ऑपरेटर ${op.nameHi} ${getVillageDisplayName(opConflict.village, 'hi')} में व्यस्त हैं (${travel} मिनट सफर सहित)।`
        firstConflictId = opConflict.id
      }
    }
  }

  return {
    available: false,
    assignedMachineId: candidateUnits[0]?.id ?? '',
    assignedOperatorId: candidateOps[0]?.id ?? '',
    travelMinutes: sampleTravel,
    reason:
      firstConflictMsg ||
      'No machine and operator are free for this slot including village travel time.',
    reasonHi:
      firstConflictMsgHi ||
      'इस समय और गाँव के बीच आने-जाने के समय के साथ कोई मशीन/ऑपरेटर उपलब्ध नहीं है।',
    conflictingBookingId: firstConflictId,
  }
}

export function computeQueuePositions(bookings: BookingRecord[]): Record<string, number> {
  const map: Record<string, number> = {}
  const queued = bookings
    .filter((b) => b.status === 'Queued')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  const bucketCounts = new Map<string, number>()
  for (const item of queued) {
    const key = `${item.date}_${item.machineTypeId}`
    const nextPos = (bucketCounts.get(key) ?? 0) + 1
    bucketCounts.set(key, nextPos)
    map[item.id] = nextPos
  }
  return map
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export type CropSeason = 'rabi' | 'kharif' | 'zaid'

export function getSeasonForDate(iso: string): CropSeason {
  const d = new Date(iso)
  const month = Number.isNaN(d.getTime()) ? new Date().getMonth() + 1 : d.getMonth() + 1
  if (month >= 11 || month <= 2) return 'rabi'
  if (month >= 6 && month <= 10) return 'kharif'
  return 'zaid'
}

export function formatShortDate(iso: string, lang: 'en' | 'hi' = 'en'): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
