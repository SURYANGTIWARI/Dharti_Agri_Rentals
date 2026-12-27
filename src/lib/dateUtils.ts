/**
 * Always compute calendar dates and times in India Standard Time (Asia/Kolkata),
 * never relying on browser/server UTC midnight.
 */
const IST_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const IST_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function getTodayIST(): string {
  return IST_FORMATTER.format(new Date())
}

export function getNowMinutesIST(): number {
  const parts = IST_TIME_FORMATTER.formatToParts(new Date())
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0')
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return (hour === 24 ? 0 : hour) * 60 + minute
}

export function isPastDateIST(isoDate: string): boolean {
  if (!isoDate) return true
  return isoDate < getTodayIST()
}

export function isSlotPastIST(isoDate: string, startMin: number): boolean {
  if (!isoDate) return true
  const today = getTodayIST()
  if (isoDate < today) return true
  if (isoDate > today) return false
  return getNowMinutesIST() >= startMin
}

export function addDaysIST(days: number, baseIso?: string): string {
  const iso = baseIso ?? getTodayIST()
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0))
  return IST_FORMATTER.format(dt)
}

export function formatTimeIST(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  if (Number.isNaN(d.getTime())) return String(isoOrDate)
  return d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  })
}
