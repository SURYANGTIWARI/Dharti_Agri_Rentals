import { useState } from 'react'
import { AlertTriangle, CalendarClock, CloudRain, MessageCircle, Mic, PhoneCall, PhoneMissed, Plus, Users } from 'lucide-react'
import { DayAvailabilityBoard } from '@/components/DayAvailabilityBoard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { MACHINE_LISTINGS } from '@/data/farmerDemoData'
import { addDaysIST, getTodayIST, isPastDateIST, isSlotPastIST } from '@/lib/dateUtils'
import { INDORE_VILLAGES, TIME_SLOTS, computeQueuePositions, formatShortDate, getSlotLabel, getVillageDisplayName } from '@/lib/scheduling'
import { cropLabel, fieldDisplayName, statusLabel } from '@/lib/farmerTranslations'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'
import type { MachineTypeId } from '@/types/farmer'

export function AdminHomePage() {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const isOwner = user?.role === 'owner'
  const todayIso = getTodayIST()
  const {
    bookings, fleetUnits, operators, requests, farmers, groupAgreedRates,
    rainReschedule, dismissRequest, convertRequestToBooking, createServiceRequest, createGroupBooking, setGroupAgreedRate,
  } = useAdmin()
  const [selectedDate, setSelectedDate] = useState<string>(todayIso)
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | string>('all')
  const [confirmRainOpen, setConfirmRainOpen] = useState(false)
  const [rainBusy, setRainBusy] = useState(false)
  const [showNewReq, setShowNewReq] = useState(false)
  const [newReq, setNewReq] = useState({
    channel: 'Missed Call' as 'Call' | 'WhatsApp' | 'Missed Call' | 'Voice Note',
    farmerName: '',
    phone: '',
    village: 'Sanwer',
    machineTypeId: 'tractor-rotavator' as MachineTypeId,
    crop: 'Wheat',
    voiceNoteUrl: '',
    acres: '3',
    preferredDate: addDaysIST(1, todayIso),
    slotId: 'morning',
    note: '',
  })
  const [grp, setGrp] = useState({
    sarpanchName: '',
    village: 'Sanwer',
    machineTypeId: 'combine-harvester' as MachineTypeId,
    groupSize: '5',
    totalAcres: '18',
    bookingDate: addDaysIST(2, todayIso),
    slotId: 'morning',
    agreedRate: '',
  })
  const channelLabel = (ch: string) => {
    if (!isHi) return ch
    if (ch === 'Missed Call') return 'मिस्ड कॉल'
    if (ch === 'Voice Note') return 'वॉइस नोट'
    if (ch === 'Call') return 'कॉल'
    return ch
  }
  const displayFarmerLabel = (farmerId: string, fallback: string) => {
    if (!isHi) return fallback
    const f = farmers.find((x) => x.id === farmerId)
    return f?.nameHi ?? fallback
  }

  const ownerSetGroupRate = groupAgreedRates[grp.machineTypeId] ?? 0
  const hasGroupRate = ownerSetGroupRate > 0
  const todayJobs = bookings.filter((b) => b.date === todayIso)
  const upcomingJobs = bookings.filter((b) => b.date > todayIso)
  const queuePositions = computeQueuePositions(bookings)
  const queueJobs = bookings
    .filter((b) => b.status === 'Queued')
    .sort((a, b) => a.date.localeCompare(b.date) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  const breakdowns = fleetUnits.filter((u) => u.status === 'Breakdown')
  const pendingReqs = requests.filter((r) => r.status === 'Pending')

  const rainDate = selectedDate
  const rainNextDate = addDaysIST(1, rainDate)
  const rainCandidates = bookings.filter((b) => b.date === rainDate && b.status === 'Confirmed')

  const scheduleRows = dateFilter === 'all'
    ? bookings.filter((b) => b.date >= todayIso).sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
    : dateFilter === 'today'
      ? todayJobs
      : bookings.filter((b) => b.date === selectedDate)

  const handleSelectDate = (next: string) => {
    const val = next || todayIso
    setSelectedDate(val)
    setDateFilter(val)
  }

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
        <Button type="button" size="lg" onClick={() => setConfirmRainOpen(true)} className="h-11 bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-2">
          <CloudRain className="size-4" />
          <span>{isHi ? 'एक-टैप बारिश रीशेड्यूल' : 'One-Tap Rain Reschedule'}</span>
        </Button>
      </div>

      {/* Confirmation dialog before moving any booking */}
      {confirmRainOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rain-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <Card className="w-full max-w-md border-amber-300 bg-white shadow-xl">
            <CardHeader>
              <div className="flex items-center gap-2">
                <CloudRain className="size-5 text-amber-600 shrink-0" />
                <CardTitle id="rain-confirm-title" className="text-lg text-green-900">
                  {isHi ? 'बारिश रीशेड्यूल की पुष्टि करें' : 'Confirm Rain Reschedule'}
                </CardTitle>
              </div>
              <CardDescription className="text-sm text-green-800 pt-1">
                {isHi
                  ? `${formatShortDate(rainDate, lang)} (${rainDate}) की पक्की बुकिंग को ${formatShortDate(rainNextDate, lang)} (${rainNextDate}) पर शिफ्ट किया जाएगा।`
                  : `Move confirmed bookings from ${formatShortDate(rainDate, lang)} (${rainDate}) to ${formatShortDate(rainNextDate, lang)} (${rainNextDate}).`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-sm text-amber-950">
                <p>
                  {isHi ? 'चयनित तारीख:' : 'Selected date:'} <strong className="tabular-nums">{formatShortDate(rainDate, lang)} ({rainDate})</strong>
                </p>
                <p className="mt-1">
                  {isHi ? 'रीशेड्यूल होने वाली पक्की बुकिंग:' : 'Confirmed bookings to move:'} <strong className="tabular-nums">{rainCandidates.length}</strong>
                </p>
                {rainCandidates.length === 0 && (
                  <p className="mt-1.5 text-xs text-amber-800">
                    {isHi ? 'इस तारीख पर कोई पक्की बुकिंग नहीं है।' : 'There are no confirmed bookings on this date.'}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={rainBusy}
                  onClick={() => setConfirmRainOpen(false)}
                  className="h-10 border-green-300 text-green-900"
                >
                  {isHi ? 'रद्द करें' : 'Cancel'}
                </Button>
                <Button
                  type="button"
                  disabled={rainBusy || rainCandidates.length === 0}
                  onClick={async () => {
                    setRainBusy(true)
                    try {
                      await rainReschedule(rainDate)
                      setConfirmRainOpen(false)
                    } finally {
                      setRainBusy(false)
                    }
                  }}
                  className="h-10 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                >
                  {isHi
                    ? `हाँ, ${rainCandidates.length} बुकिंग रीशेड्यूल करें`
                    : `Confirm & Move ${rainCandidates.length} Booking${rainCandidates.length === 1 ? '' : 's'}`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'आज के काम' : "Today's Jobs"}</p><p className="text-2xl font-bold text-green-900 tabular-nums">{todayJobs.length}</p></CardContent></Card>
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'आने वाली बुकिंग' : 'Upcoming Bookings'}</p><p className="text-2xl font-bold text-green-900 tabular-nums">{upcomingJobs.length}</p></CardContent></Card>
        <Card className="border-amber-200 bg-amber-50/50 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-amber-800">{isHi ? 'कतार' : 'Fair Queue'}</p><p className="text-2xl font-bold text-amber-900 tabular-nums">{queueJobs.length}</p></CardContent></Card>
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

      {/* Staff/Owner Day Availability Board with Village Travel Time */}
      <DayAvailabilityBoard
        defaultDate={todayIso}
        selectedDate={selectedDate}
        onDateChange={handleSelectDate}
        fleetUnits={fleetUnits}
        operators={operators}
        bookings={bookings}
        lang={lang}
      />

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
              <button type="button" onClick={() => { setSelectedDate(todayIso); setDateFilter('today') }} className={`h-9 rounded-full px-3 text-xs font-semibold cursor-pointer ${dateFilter === 'today' ? 'bg-green-600 text-white' : 'border border-green-200 bg-white text-green-900'}`}>{isHi ? 'केवल आज' : 'Today Only'}</button>
              <Input type="date" value={selectedDate} onChange={(e) => handleSelectDate(e.target.value)} aria-label={isHi ? 'शेड्यूल तारीख' : 'Schedule date'} className="h-9 w-auto bg-white text-xs" />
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
                const slot = getSlotLabel(b.slotId, lang)
                return (
                  <div key={b.id} className="rounded-xl border border-green-200 bg-white p-3 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-mono font-bold text-green-900">
                        {unit?.code ?? b.machineUnitId}
                        {b.tractorUnitId ? `+${b.tractorUnitId}` : ''} · {b.id}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${b.status === 'Queued' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>{statusLabel(b.status, lang)}</span>
                    </div>
                    <p className="font-semibold text-sm text-green-900">{displayFarmerLabel(b.farmerId, b.farmerLabel)}</p>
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
        {/* Queue — matches Farmer get_fair_queue() partition (date + machine_type) */}
        <Card className="border-green-200">
          <CardHeader>
            <div className="flex items-center gap-2"><Users className="size-5 text-green-700" /><CardTitle className="text-lg text-green-900">{isHi ? 'निष्पक्ष कतार' : 'Fair Queue'}</CardTitle></div>
            <CardDescription className="text-xs">{isHi ? 'तारीख और मशीन के अनुसार पहले आओ, पहले पाओ क्रम (किसान डैशबोर्ड जैसा ही)।' : 'Ranked by request time per date & machine (matches Farmer view exactly).'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {queueJobs.length === 0 ? <p className="text-sm text-green-700">{isHi ? 'कतार खाली है।' : 'Queue is empty.'}</p> : queueJobs.map((q) => (
              <div key={q.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="size-6 rounded-full bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                    {queuePositions[q.id] ?? 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-green-900 truncate">{displayFarmerLabel(q.farmerId, q.farmerLabel)}</p>
                    <p className="text-xs text-green-700">{formatShortDate(q.date, lang)} · {getVillageDisplayName(q.village, lang)} · {isHi ? MACHINE_LISTINGS.find((m) => m.id === q.machineTypeId)?.nameHi : MACHINE_LISTINGS.find((m) => m.id === q.machineTypeId)?.name}</p>
                  </div>
                </div>
                <span className="font-mono text-xs shrink-0">{q.id}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* New Requests (Call / WhatsApp / Missed Call -> Convert to Booking!) */}
        <Card className="border-green-200">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-lg text-green-900">{isHi ? `अनुरोध इनबॉक्स (${pendingReqs.length})` : `Call / WhatsApp / Voice Note (${pendingReqs.length})`}</CardTitle>
              <Button type="button" size="sm" variant="outline" onClick={() => setShowNewReq((v) => !v)} className="h-8 text-xs gap-1 border-green-300 text-green-900">
                <Plus className="size-3.5" />{isHi ? 'अनुरोध जोड़ें' : 'Log Request'}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {showNewReq && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newReq.farmerName.trim() || !newReq.phone.trim()) return
                  void createServiceRequest({
                    ...newReq,
                    farmerName: newReq.farmerName.trim(),
                    phone: newReq.phone.trim(),
                    acres: Math.max(0.5, Number(newReq.acres) || 1),
                  })
                  setNewReq((s) => ({ ...s, farmerName: '', phone: '', note: '', voiceNoteUrl: '' }))
                  setShowNewReq(false)
                }}
                className="rounded-lg border border-green-200 bg-white p-3 space-y-2 text-xs"
              >
                <div className="grid grid-cols-2 gap-2">
                  <select value={newReq.channel} onChange={(e) => setNewReq((s) => ({ ...s, channel: e.target.value as 'Call' | 'WhatsApp' | 'Missed Call' | 'Voice Note' }))} className="h-9 rounded-md border border-input bg-white px-2">
                    <option value="Missed Call">{channelLabel('Missed Call')}</option>
                    <option value="Voice Note">{channelLabel('Voice Note')}</option>
                    <option value="Call">{channelLabel('Call')}</option>
                    <option value="WhatsApp">{channelLabel('WhatsApp')}</option>
                  </select>
                  <select value={newReq.village} onChange={(e) => setNewReq((s) => ({ ...s, village: e.target.value }))} className="h-9 rounded-md border border-input bg-white px-2">
                    {INDORE_VILLAGES.map((v) => <option key={v} value={v}>{getVillageDisplayName(v, lang)}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input required value={newReq.farmerName} onChange={(e) => setNewReq((s) => ({ ...s, farmerName: e.target.value }))} placeholder={isHi ? 'किसान का नाम' : 'Farmer name'} className="h-9 bg-white text-xs" />
                  <Input required value={newReq.phone} onChange={(e) => setNewReq((s) => ({ ...s, phone: e.target.value }))} placeholder="+91 98..." className="h-9 bg-white text-xs" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={newReq.machineTypeId} onChange={(e) => setNewReq((s) => ({ ...s, machineTypeId: e.target.value as MachineTypeId }))} className="h-9 rounded-md border border-input bg-white px-2">
                    {MACHINE_LISTINGS.map((m) => <option key={m.id} value={m.id}>{isHi ? m.nameHi : m.name}</option>)}
                  </select>
                  <select value={newReq.crop} onChange={(e) => setNewReq((s) => ({ ...s, crop: e.target.value }))} className="h-9 rounded-md border border-input bg-white px-2">
                    {['Wheat', 'Soybean', 'Chana', 'Garlic', 'Onion', 'Potato'].map((c) => <option key={c} value={c}>{cropLabel(c, lang)}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="date"
                    min={todayIso}
                    value={newReq.preferredDate}
                    onChange={(e) => {
                      const nextDate = e.target.value
                      setNewReq((s) => {
                        const curr = TIME_SLOTS.find((t) => t.id === s.slotId)
                        const nextSlot =
                          curr && !isSlotPastIST(nextDate, curr.startMin)
                            ? s.slotId
                            : (TIME_SLOTS.find((t) => !isSlotPastIST(nextDate, t.startMin))?.id ?? 'morning')
                        return { ...s, preferredDate: nextDate, slotId: nextSlot }
                      })
                    }}
                    className="h-9 bg-white text-xs"
                  />
                  <select
                    value={newReq.slotId}
                    onChange={(e) => setNewReq((s) => ({ ...s, slotId: e.target.value }))}
                    aria-label={isHi ? 'समय स्लॉट' : 'Time slot'}
                    className="h-9 rounded-md border border-input bg-white px-2 text-xs"
                  >
                    {TIME_SLOTS.map((sl) => (
                      <option key={sl.id} value={sl.id} disabled={isSlotPastIST(newReq.preferredDate, sl.startMin)}>
                        {getSlotLabel(sl.id, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <Input value={newReq.voiceNoteUrl} onChange={(e) => setNewReq((s) => ({ ...s, voiceNoteUrl: e.target.value }))} placeholder={isHi ? 'वॉइस नोट लिंक (वैकल्पिक)' : 'Voice note link (optional)'} className="h-9 bg-white text-xs" />
                <Button type="submit" size="sm" className="w-full h-8 bg-green-600 text-white">{isHi ? 'अनुरोध सेव करें' : 'Save Request'}</Button>
              </form>
            )}
            {requests.map((r) => (
              <div key={r.id} className="rounded-lg border border-green-100 bg-green-50/40 p-3 space-y-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-green-900 inline-flex items-center gap-1.5">
                    {r.channel === 'WhatsApp' ? <MessageCircle className="size-4 text-green-600" /> : r.channel === 'Voice Note' ? <Mic className="size-4 text-purple-600" /> : r.channel === 'Missed Call' ? <PhoneMissed className="size-4 text-amber-600" /> : <PhoneCall className="size-4 text-blue-600" />}
                    {isHi ? r.farmerNameHi : r.farmerName} ({getVillageDisplayName(r.village, lang)})
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === 'Booked' ? 'bg-green-200 text-green-900' : 'bg-green-100 text-green-800'}`}>{r.status === 'Booked' ? (isHi ? 'बुक हो गया' : 'Booked') : channelLabel(r.channel)}</span>
                </div>
                <CardDescription className="text-xs">
                  {isHi ? r.noteHi : r.note} · {cropLabel(r.crop ?? 'Wheat', lang)} · {formatShortDate(r.preferredDate, lang)}
                  {r.voiceNoteUrl && (
                    <> · <a href={r.voiceNoteUrl} target="_blank" rel="noopener noreferrer" className="underline text-green-800 font-medium">{isHi ? 'वॉइस नोट सुनें' : 'Open voice note'}</a></>
                  )}
                </CardDescription>
                {r.status === 'Pending' && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <Button size="sm" onClick={() => void convertRequestToBooking(r.id)} className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white">
                      {isHi ? 'बुकिंग में बदलें' : 'Convert to Booking'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void dismissRequest(r.id)} className="h-7 text-xs">{isHi ? 'हटाएं' : 'Dismiss'}</Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Sarpanch Group Booking — Staff can book using Owner's agreed rate (read-only); Owner sets the rate */}
      <Card className="border-green-200">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg text-green-900">
              {isHi ? 'सरपंच समूह बुकिंग' : 'Sarpanch Group Booking'}
            </CardTitle>
            {hasGroupRate ? (
              <span className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-semibold text-green-800 tabular-nums">
                {isHi ? `मालिक की तय दर: ₹${ownerSetGroupRate}` : `Owner Agreed Rate: ₹${ownerSetGroupRate}`}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                {isHi ? 'दर अभी तय नहीं है' : 'No rate set'}
              </span>
            )}
          </div>
          <CardDescription>
            {isOwner
              ? (isHi ? 'इस मशीन के लिए तय दर सेट करें और समूह बुकिंग बनाएं।' : 'Set the agreed rate for this machine and create group bookings.')
              : hasGroupRate
                ? (isHi ? 'आप मालिक की तय दर पर समूह बुकिंग बना सकते हैं (दर बदल नहीं सकते)।' : 'You can create bookings at the Owner’s agreed rate (read-only).')
                : (isHi ? 'इस मशीन की तय दर अभी सेट नहीं है। कृपया पहले मालिक से दर सेट करने को कहें।' : 'No agreed rate is set for this machine. Ask the Owner to set one first.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!isOwner && !hasGroupRate && (
            <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              {isHi
                ? 'समूह बुकिंग बनाने से पहले मालिक को इस मशीन की तय दर सेट करनी होगी।'
                : 'No agreed rate is set for this machine. Please ask the Owner to set one before creating a group booking.'}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!grp.sarpanchName.trim()) return
              const ownerDraft = grp.agreedRate.trim() ? Number(grp.agreedRate) : ownerSetGroupRate
              if (isPastDateIST(grp.bookingDate)) return
              const chosenSlot = TIME_SLOTS.find((t) => t.id === grp.slotId)
              if (!chosenSlot || isSlotPastIST(grp.bookingDate, chosenSlot.startMin)) return
              if (isOwner && (!ownerDraft || ownerDraft <= 0)) return
              if (!isOwner && !hasGroupRate) return
              void createGroupBooking({
                sarpanchName: grp.sarpanchName.trim(),
                village: grp.village,
                machineTypeId: grp.machineTypeId,
                groupSize: Math.max(2, Number(grp.groupSize) || 2),
                totalAcres: Math.max(1, Number(grp.totalAcres) || 5),
                bookingDate: grp.bookingDate,
                slotId: grp.slotId,
                agreedRate: isOwner ? ownerDraft : null,
              })
              setGrp((s) => ({ ...s, sarpanchName: '' }))
            }}
            className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs"
          >
            <Input required value={grp.sarpanchName} onChange={(e) => setGrp((s) => ({ ...s, sarpanchName: e.target.value }))} placeholder={isHi ? 'सरपंच का नाम' : 'Sarpanch name'} className="h-10 bg-white" />
            <select value={grp.village} onChange={(e) => setGrp((s) => ({ ...s, village: e.target.value }))} className="h-10 rounded-md border border-input bg-white px-2.5">
              {INDORE_VILLAGES.map((v) => <option key={v} value={v}>{getVillageDisplayName(v, lang)}</option>)}
            </select>
            <select value={grp.machineTypeId} onChange={(e) => setGrp((s) => ({ ...s, machineTypeId: e.target.value as MachineTypeId }))} className="h-10 rounded-md border border-input bg-white px-2.5">
              {MACHINE_LISTINGS.map((m) => <option key={m.id} value={m.id}>{isHi ? m.nameHi : m.name}</option>)}
            </select>
            <Input
              type="date"
              min={todayIso}
              value={grp.bookingDate}
              onChange={(e) => {
                const nextDate = e.target.value
                setGrp((s) => {
                  const curr = TIME_SLOTS.find((t) => t.id === s.slotId)
                  const nextSlot =
                    curr && !isSlotPastIST(nextDate, curr.startMin)
                      ? s.slotId
                      : (TIME_SLOTS.find((t) => !isSlotPastIST(nextDate, t.startMin))?.id ?? 'morning')
                  return { ...s, bookingDate: nextDate, slotId: nextSlot }
                })
              }}
              className="h-10 bg-white"
            />
            <select
              value={grp.slotId}
              onChange={(e) => setGrp((s) => ({ ...s, slotId: e.target.value }))}
              aria-label={isHi ? 'समय स्लॉट' : 'Time slot'}
              className="h-10 rounded-md border border-input bg-white px-2.5"
            >
              {TIME_SLOTS.map((sl) => (
                <option key={sl.id} value={sl.id} disabled={isSlotPastIST(grp.bookingDate, sl.startMin)}>
                  {getSlotLabel(sl.id, lang)}
                </option>
              ))}
            </select>
            <Input type="number" min="2" value={grp.groupSize} onChange={(e) => setGrp((s) => ({ ...s, groupSize: e.target.value }))} placeholder={isHi ? 'किसानों की संख्या' : 'Farmers count'} className="h-10 bg-white" />
            <Input type="number" min="1" value={grp.totalAcres} onChange={(e) => setGrp((s) => ({ ...s, totalAcres: e.target.value }))} placeholder={isHi ? 'कुल एकड़' : 'Total acres'} className="h-10 bg-white" />
            {isOwner ? (
              <div className="flex gap-1.5">
                <Input
                  type="number"
                  min="1"
                  value={grp.agreedRate}
                  onChange={(e) => setGrp((s) => ({ ...s, agreedRate: e.target.value }))}
                  placeholder={hasGroupRate ? `₹${ownerSetGroupRate}` : (isHi ? 'तय दर (₹)' : 'Set rate (₹)')}
                  className="h-10 bg-white tabular-nums"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const val = Number(grp.agreedRate)
                    if (val > 0) void setGroupAgreedRate(grp.machineTypeId, val)
                  }}
                  className="h-10 px-2.5 text-xs border-green-300 text-green-900 shrink-0"
                >
                  {isHi ? 'दर सेव' : 'Save Rate'}
                </Button>
              </div>
            ) : (
              <Input
                readOnly
                disabled
                value={hasGroupRate ? `₹${ownerSetGroupRate} (${isHi ? 'मालिक की तय दर' : 'Owner rate'})` : (isHi ? 'दर सेट नहीं' : 'Ask Owner to set rate')}
                aria-label="Agreed group rate (read-only)"
                className="h-10 bg-green-50/70 text-green-900 tabular-nums"
              />
            )}
            <Button
              type="submit"
              disabled={!isOwner && !hasGroupRate}
              className="h-10 bg-green-600 hover:bg-green-700 text-white font-semibold disabled:opacity-60"
            >
              {isHi ? 'समूह बुकिंग बनाएं' : 'Create Group Booking'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
