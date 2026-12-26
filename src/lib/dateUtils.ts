/**
 * Always compute calendar dates in India Standard Time (Asia/Kolkata),
 * never relying on browser/server UTC midnight.
 */
const IST_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function getTodayIST(): string {
  return IST_FORMATTER.format(new Date())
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
