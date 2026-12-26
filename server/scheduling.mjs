// Shared Indore-belt village coordinates & travel-time scheduling engine (backend)

export const INDORE_HUB_COORDS = { lat: 22.7179, lng: 75.8333 }
export const SERVICE_RADIUS_KM = 45

export const SERVICE_VILLAGES = [
  { name: 'Sanwer', nameHi: 'सांवेर', lat: 22.9739, lng: 75.8311 },
  { name: 'Depalpur', nameHi: 'देपालपुर', lat: 22.8514, lng: 75.5422 },
  { name: 'Hatod', nameHi: 'हातोद', lat: 22.7938, lng: 75.7393 },
  { name: 'Kampel', nameHi: 'कम्पेल', lat: 22.6177, lng: 76.0450 },
  { name: 'Betma', nameHi: 'बेटमा', lat: 22.6865, lng: 75.6146 },
  { name: 'Rau', nameHi: 'राऊ', lat: 22.6329, lng: 75.8086 },
  { name: 'Manglia', nameHi: 'मांगलिया', lat: 22.8146, lng: 75.9258 },
  { name: 'Kshipra', nameHi: 'क्षिप्रा', lat: 22.7100, lng: 75.9200 },
]

export const TIME_SLOTS = [
  { id: 'morning', label: '06:30 – 10:30', startMin: 390, endMin: 630 },
  { id: 'midday', label: '11:00 – 15:00', startMin: 660, endMin: 900 },
  { id: 'evening', label: '15:30 – 19:30', startMin: 930, endMin: 1170 },
]

export const MACHINE_RATES = {
  'tractor-rotavator': { name: 'Tractor + Rotavator', nameHi: 'ट्रैक्टर + रोटावेटर', rate: 1000, unit: 'hour' },
  'seed-drill': { name: 'Seed Drill', nameHi: 'सीड ड्रिल', rate: 900, unit: 'acre' },
  'combine-harvester': { name: 'Combine Harvester', nameHi: 'कंबाइन हार्वेस्टर', rate: 2000, unit: 'acre' },
  'straw-reaper': { name: 'Straw Reaper', nameHi: 'स्ट्रॉ रीपर (भूसा मशीन)', rate: null, unit: 'ask' },
}

export function getVillageNameHi(name) {
  return SERVICE_VILLAGES.find((v) => v.name === name)?.nameHi ?? name
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function getTravelMinutes(fromVillage, toVillage) {
  if (fromVillage === toVillage) return 20
  const a = SERVICE_VILLAGES.find((v) => v.name === fromVillage) ?? SERVICE_VILLAGES[0]
  const b = SERVICE_VILLAGES.find((v) => v.name === toVillage) ?? SERVICE_VILLAGES[0]
  const roadKm = haversineKm(a.lat, a.lng, b.lat, b.lng) * 1.25
  const rawMin = Math.round(((roadKm / 25) * 60 + 10) / 5) * 5
  return Math.max(25, Math.min(90, rawMin))
}

export function slotStartDateTime(dateIso, startMin) {
  // Interpret scheduled dates in IST (+05:30) for Indore agricultural operations
  const hh = String(Math.floor(startMin / 60)).padStart(2, '0')
  const mm = String(startMin % 60).padStart(2, '0')
  return new Date(`${dateIso}T${hh}:${mm}:00+05:30`)
}

/**
 * Finds ANY free operational machine + qualified operator pair for the requested
 * type, date, slot, and village — checking BOTH schedules with village travel-time buffers.
 * Returns { available: false } only when ZERO pairs are free.
 */
export function findFreePair({
  machineTypeId,
  village,
  date,
  slot,
  fleetUnits,
  operators,
  existingBookings,
  excludeBookingId = null,
}) {
  const candidateUnits = fleetUnits.filter(
    (u) => u.machine_type_id === machineTypeId && u.status !== 'Breakdown',
  )
  const candidateOps = operators.filter((o) => {
    const specs = Array.isArray(o.specializations) ? o.specializations : JSON.parse(o.specializations || '[]')
    return specs.includes(machineTypeId)
  })

  if (candidateUnits.length === 0) {
    const fallbackUnit = fleetUnits.find((u) => u.machine_type_id === machineTypeId)
    return {
      available: false,
      assignedMachineId: fallbackUnit?.id ?? '',
      assignedOperatorId: candidateOps[0]?.id ?? '',
      travelMinutes: 0,
      reason: 'All machines of this type are currently under breakdown maintenance.',
      reasonHi: 'इस प्रकार की सभी मशीनें अभी मरम्मत (ब्रेकडाउन) में हैं।',
    }
  }

  const activeSameDay = existingBookings.filter(
    (b) =>
      b.id !== excludeBookingId &&
      b.date === date &&
      (b.status === 'Confirmed' || b.status === 'In Progress'),
  )

  const overlapsWithTravel = (aStart, aEnd, bStart, bEnd, bufferMin) =>
    aStart < bEnd + bufferMin && bStart < aEnd + bufferMin

  let firstConflictMsg = ''
  let firstConflictMsgHi = ''
  let sampleTravel = 20

  for (const unit of candidateUnits) {
    const unitBookings = activeSameDay.filter((b) => b.machine_unit_id === unit.id)
    const unitConflict = unitBookings.find((b) => {
      const travel = getTravelMinutes(b.village, village)
      sampleTravel = travel
      return overlapsWithTravel(slot.startMin, slot.endMin, b.start_min, b.end_min, travel)
    })
    if (unitConflict) {
      if (!firstConflictMsg) {
        const travel = getTravelMinutes(unitConflict.village, village)
        firstConflictMsg = `${unit.code} is busy in ${unitConflict.village} (${travel} min travel time to ${village}).`
        firstConflictMsgHi = `${unit.code} ${getVillageNameHi(unitConflict.village)} में व्यस्त है (${travel} मिनट सफर सहित)।`
      }
      continue
    }

    for (const op of candidateOps) {
      const opBookings = activeSameDay.filter((b) => b.operator_id === op.id)
      const opConflict = opBookings.find((b) => {
        const travel = getTravelMinutes(b.village, village)
        return overlapsWithTravel(slot.startMin, slot.endMin, b.start_min, b.end_min, travel)
      })
      if (!opConflict) {
        const lastUnitJob = unitBookings.at(-1)
        const travel = lastUnitJob
          ? getTravelMinutes(lastUnitJob.village, village)
          : getTravelMinutes(unit.home_village, village)
        return {
          available: true,
          assignedMachineId: unit.id,
          assignedOperatorId: op.id,
          travelMinutes: travel,
        }
      }
      if (!firstConflictMsg) {
        const travel = getTravelMinutes(opConflict.village, village)
        firstConflictMsg = `Operator ${op.name} is busy in ${opConflict.village} (${travel} min travel).`
        firstConflictMsgHi = `ऑपरेटर ${op.name_hi} ${getVillageNameHi(opConflict.village)} में व्यस्त हैं (${travel} मिनट सफर सहित)।`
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
      'No free machine and qualified operator pair is available including village travel time.',
    reasonHi:
      firstConflictMsgHi ||
      'गाँव के सफर के समय सहित कोई खाली मशीन और ऑपरेटर जोड़ी उपलब्ध नहीं है।',
  }
}

export function addDaysISO(baseOffsetDays = 0) {
  const now = new Date()
  now.setDate(now.getDate() + baseOffsetDays)
  return now.toISOString().slice(0, 10)
}
