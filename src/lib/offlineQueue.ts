export interface OfflineOperatorSubmission {
  clientSubmissionId: string
  bookingId: string
  machineUnitId: string
  startMeter: number
  endMeter: number
  completedAcres: number
  dieselLitres: number
  dieselCost: number
  waitingMinutes: number
  waitingReason: string
  photoUrl: string
  photoCaption: string
  queuedAt: string
}

const STORAGE_KEY = 'dharti_operator_offline_queue_v1'

export function readOfflineQueue(): OfflineOperatorSubmission[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function writeOfflineQueue(items: OfflineOperatorSubmission[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // ignore storage quota errors cleanly
  }
}

export function enqueueOfflineSubmission(item: OfflineOperatorSubmission): OfflineOperatorSubmission[] {
  const current = readOfflineQueue()
  // Deduplicate by clientSubmissionId OR same pending bookingId
  if (current.some((x) => x.clientSubmissionId === item.clientSubmissionId)) {
    return current
  }
  const next = [...current.filter((x) => x.bookingId !== item.bookingId), item]
  writeOfflineQueue(next)
  return next
}

export function removeOfflineSubmission(clientSubmissionId: string): OfflineOperatorSubmission[] {
  const next = readOfflineQueue().filter((x) => x.clientSubmissionId !== clientSubmissionId)
  writeOfflineQueue(next)
  return next
}
