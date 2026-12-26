import { useState } from 'react'
import { AlertTriangle, CalendarClock, CloudRain, MessageCircle, PhoneCall, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { MACHINE_LISTINGS, TODAY_ISO } from '@/data/farmerDemoData'
import { TIME_SLOTS, formatShortDate, getVillageDisplayName } from '@/lib/scheduling'
import { fieldDisplayName, statusLabel } from '@/lib/farmerTranslations'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

export function AdminHomePage() {
  const { lang } = useAuth()
  const isHi = lang === 'hi'
  const { bookings, fleetUnits, operators, requests, farmers, rainReschedule, dismissRequest } = useAdmin()
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | string>('all')

  const todayJobs = bookings.filter((b) => b.date === TODAY_ISO)
  const upcomingJobs = bookings.filter((b) => b.date > TODAY_ISO)
  const queueJobs = bookings.filter((b) => b.status === 'Queued').sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  const breakdowns = fleetUnits.filter((u) => u.status === 'Breakdown')
  const pendingReqs = requests.filter((r) => r.status === 'Pending')

  const scheduleRows = dateFilter === 'all'
    ? bookings.filter((b) => b.date >= TODAY_ISO).sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
    : dateFilter === 'today'
      ? todayJobs
      : bookings.filter((b) => b.date === dateFilter)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-green-900">
            {isHi ? 'एडमिन कंट्रोल होम' : 'Admin Home'}
          </h1>
          <p className="text-sm text-green-700">
            {isHi
              ? `आज के ${todayJobs.length} काम · आने वाले ${upcomingJobs.length} · कुल ${farmers.length} किसान`
              : `${todayJobs.length} jobs today · ${upcomingJobs.length} upcoming · ${farmers.length} registered farmers`}
          </p>
        </div>
        <Button type="button" size="lg" onClick={() => void rainReschedule(dateFilter !== 'all' && dateFilter !== 'today' ? dateFilter : TODAY_ISO)} className="h-11 bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-2">
          <CloudRain className="size-4" />
          <span>{isHi ? 'एक-टैप बारिश रीशेड्यूल' : 'One-Tap Rain Reschedule'}</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'आज के काम' : "Today's Jobs"}</p><p className="text-2xl font-bold text-green-900 tabular-nums">{todayJobs.length}</p></CardContent></Card>
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'आने वाली बुकिंग' : 'Upcoming Bookings'}</p><p className="text-2xl font-bold text-green-900 tabular-nums">{upcomingJobs.length}</p></CardContent></Card>
        <Card className="border-amber-200 bg-amber-50/50 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-amber-800">{isHi ? 'कतार (FCFS)' : 'Fair Queue'}</p><p className="text-2xl font-bold text-amber-900 tabular-nums">{queueJobs.length}</p></CardContent></Card>
        <Card className={`py-4 gap-1 ${breakdowns.length > 0 ? 'border-red-300 bg-red-50/60' : 'border-green-200'}`}><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'ब्रेकडाउन अलर्ट' : 'Breakdown Alerts'}</p><p className={`text-2xl font-bold tabular-nums ${breakdowns.length > 0 ? 'text-red-700' : 'text-green-900'}`}>{breakdowns.length}</p></CardContent></Card>
      </div>

      {/* Breakdown Alerts Banner */}
      {breakdowns.length > 0 && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex flex-wrap items-center gap-3 text-sm text-red-900">
          <AlertTriangle className="size-5 text-red-600 shrink-0" />
          <strong>{isHi ? 'ब्रेकडाउन अलर्ट:' : 'Active Breakdowns:'}</strong>
          <span>{breakdowns.map((b) => `${b.code} (${isHi ? b.labelHi : b.label})`).join(', ')}</span>
        </div>
      )}

      {/* Schedule (Shows ALL Today + Upcoming by default so new farmer bookings ALWAYS appear!) */}
      <Card className="border-green-200">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="size-5 text-green-700" />
              <CardTitle className="text-lg text-green-900">{isHi ? 'आज और आने वाले काम' : 'Today & Upcoming Schedule'}</CardTitle>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setDateFilter('all')} className={`h-9 rounded-full px-3 text-xs font-semibold cursor-pointer ${dateFilter === 'all' ? 'bg-green-600 text-white' : 'border border-green-200 bg-white text-green-900'}`}>{isHi ? 'आज + आने वाले' : 'Today + Upcoming'}</button>
              <button type="button" onClick={() => setDateFilter('today')} className={`h-9 rounded-full px-3 text-xs font-semibold cursor-pointer ${dateFilter === 'today' ? 'bg-green-600 text-white' : 'border border-green-200 bg-white text-green-900'}`}>{isHi ? 'केवल आज' : 'Today Only'}</button>
              <Input type="date" value={dateFilter === 'all' || dateFilter === 'today' ? '' : dateFilter} onChange={(e) => setDateFilter(e.target.value || 'all')} className="h-9 w-auto bg-white text-xs" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {scheduleRows.length === 0 ? (
            <p className="text-sm text-green-700">{isHi ? 'कोई बुकिंग नहीं मिली।' : 'No bookings found for this filter.'}</p>
          ) : (
            <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {scheduleRows.slice(0, 18).map((b) => {
                const unit = fleetUnits.find((u) => u.id === b.machineUnitId)
                const op = operators.find((o) => o.id === b.operatorId)
                const m = MACHINE_LISTINGS.find((x) => x.id === b.machineTypeId)
                const slot = TIME_SLOTS.find((s) => s.id === b.slotId)?.label ?? ''
                return (
                  <div key={b.id} className="rounded-xl border border-green-200 bg-white p-3 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-mono font-bold text-green-900">{unit?.code ?? b.machineUnitId} · {b.id}</span>
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${b.status === 'Queued' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>{statusLabel(b.status, lang)}</span>
                    </div>
                    <p className="font-semibold text-sm text-green-900">{b.farmerLabel}</p>
                    <p className="text-green-700">{isHi ? m?.nameHi : m?.name} · {fieldDisplayName(b.fieldName, lang)} ({getVillageDisplayName(b.village, lang)})</p>
                    <p className="text-green-700 tabular-nums">{formatShortDate(b.date, lang)} · {slot} · {isHi ? op?.nameHi : op?.name}</p>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Queue */}
        <Card className="border-green-200">
          <CardHeader><div className="flex items-center gap-2"><Users className="size-5 text-green-700" /><CardTitle className="text-lg text-green-900">{isHi ? 'निष्पक्ष कतार (FCFS)' : 'Fair Queue (FCFS)'}</CardTitle></div></CardHeader>
          <CardContent className="space-y-2">
            {queueJobs.length === 0 ? <p className="text-sm text-green-700">{isHi ? 'कतार खाली है।' : 'Queue is empty.'}</p> : queueJobs.map((q, i) => (
              <div key={q.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-sm">
                <div className="flex items-center gap-2.5"><span className="size-6 rounded-full bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center">{i + 1}</span><div><p className="font-semibold text-green-900">{q.farmerLabel}</p><p className="text-xs text-green-700">{formatShortDate(q.date, lang)} · {getVillageDisplayName(q.village, lang)}</p></div></div>
                <span className="font-mono text-xs">{q.id}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* New Requests */}
        <Card className="border-green-200">
          <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? `नए अनुरोध (${pendingReqs.length})` : `New Call/WhatsApp Requests (${pendingReqs.length})`}</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {requests.map((r) => (
              <div key={r.id} className="rounded-lg border border-green-100 bg-green-50/40 p-3 space-y-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-green-900 inline-flex items-center gap-1.5">
                    {r.channel === 'WhatsApp' ? <MessageCircle className="size-4 text-green-600" /> : <PhoneCall className="size-4 text-blue-600" />}
                    {isHi ? r.farmerNameHi : r.farmerName} ({getVillageDisplayName(r.village, lang)})
                  </span>
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">{r.channel}</span>
                </div>
                <CardDescription className="text-xs">{isHi ? r.noteHi : r.note}</CardDescription>
                {r.status === 'Pending' && (
                  <Button size="sm" variant="outline" onClick={() => void dismissRequest(r.id)} className="h-7 text-xs">{isHi ? 'हटाएं' : 'Dismiss'}</Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
