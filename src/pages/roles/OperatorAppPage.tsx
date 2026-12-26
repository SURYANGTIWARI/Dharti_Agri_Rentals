import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Camera, CheckCircle2, Clock, CloudOff, Fuel, Gauge, LocateFixed, MapPin, RefreshCw, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DhartiFooter } from '@/components/DhartiFooter'
import { RoleHeader } from '@/components/RoleHeader'
import { RoleRouteGuard } from '@/components/RoleRouteGuard'
import { MACHINE_LISTINGS } from '@/data/farmerDemoData'
import { formatINR, formatShortDate, getVillageDisplayName, TIME_SLOTS } from '@/lib/scheduling'
import { fieldDisplayName, statusLabel } from '@/lib/farmerTranslations'
import {
  enqueueOfflineSubmission,
  readOfflineQueue,
  removeOfflineSubmission,
  type OfflineOperatorSubmission,
} from '@/lib/offlineQueue'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/AuthContext'
import type { BookingRecord, FleetUnit, MachineTypeId } from '@/types/farmer'

interface DraftEntry {
  startMeter: string
  endMeter: string
  acres: string
  dieselLitres: string
  dieselCost: string
  waitingMinutes: string
  waitingReason: string
  photoUrl: string
  photoName: string
}

function getSlotStartMs(dateIso: string, startMin: number): number {
  const hh = String(Math.floor(startMin / 60)).padStart(2, '0')
  const mm = String(startMin % 60).padStart(2, '0')
  return new Date(`${dateIso}T${hh}:${mm}:00+05:30`).getTime()
}

function OperatorWorkspaceContent() {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const [jobs, setJobs] = useState<BookingRecord[]>([])
  const [fleetUnits, setFleetUnits] = useState<FleetUnit[]>([])
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [sharingJobId, setSharingJobId] = useState<string | null>(null)
  const [refill, setRefill] = useState({ machineUnitId: 'TR-1', litres: '15', rate: '95', note: '' })
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const [offlineQueue, setOfflineQueue] = useState<OfflineOperatorSubmission[]>(() => readOfflineQueue())
  const [syncingOffline, setSyncingOffline] = useState(false)
  const watchRef = useRef<number | null>(null)
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null)

  const stopLocationSharing = useCallback(async (unitId?: string) => {
    if (watchRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current)
      watchRef.current = null
    }
    setSharingJobId(null)
    if (unitId) {
      await supabase.from('machine_locations').update({ is_sharing: false, speed_kmh: 0 }).eq('machine_unit_id', unitId)
    }
  }, [])

  useEffect(() => () => {
    if (watchRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current)
    }
  }, [])

  const startLocationSharing = (job: BookingRecord) => {
    if (!navigator.geolocation) {
      setNotice({ text: isHi ? 'इस ब्राउज़र में GPS उपलब्ध नहीं है।' : 'Geolocation is not supported in this browser.', tone: 'err' })
      return
    }
    setSharingJobId(job.id)
    setNotice({
      text: isHi
        ? 'केवल इस सक्रिय काम के दौरान आपकी लोकेशन एडमिन मैप पर साझा की जा रही है।'
        : 'Sharing live GPS location ONLY during this active job (stops automatically when you stop or submit).',
      tone: 'ok',
    })
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void supabase.from('machine_locations').upsert({
          machine_unit_id: job.machineUnitId,
          operator_id: job.operatorId,
          booking_id: job.id,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading ?? 0,
          speed_kmh: pos.coords.speed ? Math.round(pos.coords.speed * 3.6 * 10) / 10 : 6.0,
          is_simulated: false,
          is_sharing: true,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'machine_unit_id' })
      },
      () => {
        setNotice({ text: isHi ? 'लोकेशन अनुमति नहीं मिली।' : 'Location permission denied.', tone: 'err' })
        setSharingJobId(null)
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    )
  }

  const loadJobs = useCallback(async () => {
    const [bRes, flRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('*, operator_reports(*)')
        .in('status', ['Confirmed', 'In Progress', 'Awaiting Confirmation', 'Completed'])
        .order('booking_date', { ascending: false })
        .order('start_min', { ascending: true }),
      supabase.from('fleet_units').select('id, code, machine_type_id, label, label_hi, home_village, status, engine_hours'),
    ])
    if (bRes.error) {
      setNotice({ text: bRes.error.message, tone: 'err' })
      return
    }
    setJobs((bRes.data ?? []).map((b) => {
      const rep = Array.isArray(b.operator_reports) ? b.operator_reports[0] : b.operator_reports
      return {
        id: b.id,
        farmerId: b.farmer_id,
        isOwnBooking: false,
        farmerLabel: b.farmer_label,
        machineTypeId: b.machine_type_id as MachineTypeId,
        machineUnitId: b.machine_unit_id,
        operatorId: b.operator_id,
        fieldId: b.field_id ?? '',
        fieldName: b.field_name,
        village: b.village,
        crop: b.crop,
        acres: Number(b.acres),
        date: b.booking_date,
        slotId: b.slot_id,
        startMin: b.start_min,
        endMin: b.end_min,
        status: b.status,
        createdAt: b.created_at,
        estimatedAmount: b.estimated_amount,
        finalAmount: b.final_amount,
        farmerConfirmed: Boolean(b.farmer_confirmed),
        operatorReport: rep
          ? {
              startMeter: Number(rep.start_meter),
              endMeter: Number(rep.end_meter),
              hoursWorked: Number(rep.hours_worked),
              completedAcres: Number(rep.completed_acres),
              photoUrl: rep.photo_url,
              photoCaption: rep.photo_caption,
              reportedAt: new Date(rep.reported_at).toLocaleString('en-IN'),
            }
          : undefined,
      }
    }))
    setFleetUnits((flRes.data ?? []).map((u) => ({
      id: u.id, code: u.code, machineTypeId: u.machine_type_id as MachineTypeId,
      label: u.label, labelHi: u.label_hi, homeVillage: u.home_village, status: u.status,
      engineHours: Number(u.engine_hours), serviceDueHours: 0, dieselCostTotal: 0,
      maintenanceCostTotal: 0, baseRevenueTotal: 0, utilizationPct: 0,
    })))
  }, [])

  const syncOfflineQueue = useCallback(async () => {
    const items = readOfflineQueue()
    if (items.length === 0 || syncingOffline) return
    setSyncingOffline(true)
    let synced = 0
    try {
      for (const item of items) {
        const { error } = await supabase.rpc('submit_operator_job', {
          p_booking_id: item.bookingId,
          p_start_meter: item.startMeter,
          p_end_meter: item.endMeter,
          p_completed_acres: item.completedAcres,
          p_diesel_litres: item.dieselLitres,
          p_diesel_cost: item.dieselCost,
          p_photo_url: item.photoUrl,
          p_photo_caption: item.photoCaption,
          p_waiting_minutes: item.waitingMinutes,
          p_waiting_reason: item.waitingReason || null,
          p_client_submission_id: item.clientSubmissionId,
        })
        if (!error) {
          setOfflineQueue(removeOfflineSubmission(item.clientSubmissionId))
          synced += 1
        }
      }
      if (synced > 0) {
        setNotice({
          text: isHi ? `${synced} ऑफ़लाइन प्रविष्टि बिना डुप्लीकेट के सिंक हो गई।` : `Synced ${synced} offline entry(ies) once with no duplicates.`,
          tone: 'ok',
        })
        await loadJobs()
      }
    } finally {
      setSyncingOffline(false)
    }
  }, [isHi, loadJobs, syncingOffline])

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true)
      void syncOfflineQueue()
    }
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [syncOfflineQueue])

  useEffect(() => {
    void loadJobs()
    const t = window.setInterval(() => void loadJobs(), 10000)
    return () => window.clearInterval(t)
  }, [loadJobs])

  const getDraft = (job: BookingRecord, fallbackImg: string): DraftEntry => {
    if (drafts[job.id]) return drafts[job.id]
    const unit = fleetUnits.find((u) => u.id === job.machineUnitId)
    const start = unit?.engineHours ?? 280
    return {
      startMeter: String(start),
      endMeter: String(Math.round((start + 3.0) * 10) / 10),
      acres: String(job.acres),
      dieselLitres: '12',
      dieselCost: String(12 * 95),
      waitingMinutes: '0',
      waitingReason: '',
      photoUrl: fallbackImg,
      photoName: isHi ? 'खेत की डेमो फोटो' : 'Demo field photo',
    }
  }

  const updateDraft = (job: BookingRecord, fallbackImg: string, patch: Partial<DraftEntry>) => {
    setDrafts((prev) => ({
      ...prev,
      [job.id]: { ...(prev[job.id] ?? getDraft(job, fallbackImg)), ...patch },
    }))
  }

  const handlePhoto = (job: BookingRecord, fallbackImg: string, file?: File) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateDraft(job, fallbackImg, { photoUrl: reader.result, photoName: file.name })
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (job: BookingRecord, fallbackImg: string) => {
    const draft = getDraft(job, fallbackImg)
    setNotice(null)
    setBusyId(job.id)
    const payload: OfflineOperatorSubmission = {
      clientSubmissionId: `SUB-${job.id}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      bookingId: job.id,
      machineUnitId: job.machineUnitId,
      startMeter: Number(draft.startMeter),
      endMeter: Number(draft.endMeter),
      completedAcres: Number(draft.acres),
      dieselLitres: Number(draft.dieselLitres),
      dieselCost: Number(draft.dieselCost),
      waitingMinutes: Math.max(0, Number(draft.waitingMinutes) || 0),
      waitingReason: draft.waitingReason.trim(),
      photoUrl: draft.photoUrl,
      photoCaption: `${job.fieldName} — completed by operator`,
      queuedAt: new Date().toISOString(),
    }

    if (!navigator.onLine) {
      setOfflineQueue(enqueueOfflineSubmission(payload))
      setNotice({
        text: isHi
          ? `${job.id} ऑफ़लाइन सेव हो गया। नेटवर्क आते ही एक बार बिना डुप्लीकेट के सिंक होगा।`
          : `${job.id} saved offline. Will auto-sync once when back online (no duplicates).`,
        tone: 'ok',
      })
      setBusyId(null)
      return
    }

    try {
      const { error } = await supabase.rpc('submit_operator_job', {
        p_booking_id: payload.bookingId,
        p_start_meter: payload.startMeter,
        p_end_meter: payload.endMeter,
        p_completed_acres: payload.completedAcres,
        p_diesel_litres: payload.dieselLitres,
        p_diesel_cost: payload.dieselCost,
        p_photo_url: payload.photoUrl,
        p_photo_caption: payload.photoCaption,
        p_waiting_minutes: payload.waitingMinutes,
        p_waiting_reason: payload.waitingReason || null,
        p_client_submission_id: payload.clientSubmissionId,
      })
      if (error) throw error
      setNotice({
        text: isHi ? `${job.id} किसान की पुष्टि के लिए भेज दिया गया।` : `${job.id} submitted for farmer confirmation.`,
        tone: 'ok',
      })
      await loadJobs()
    } catch (err) {
      const msg = (err as Error).message
      if (/fetch|network|offline|timeout/i.test(msg)) {
        setOfflineQueue(enqueueOfflineSubmission(payload))
        setNotice({
          text: isHi ? `नेटवर्क नहीं मिला — ${job.id} ऑफ़लाइन कतार में सुरक्षित सेव किया गया।` : `Network unavailable — ${job.id} saved to offline queue safely.`,
          tone: 'ok',
        })
      } else {
        setNotice({ text: msg, tone: 'err' })
      }
    } finally {
      setBusyId(null)
    }
  }

  const nowMs = Date.now()

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950 dark:via-emerald-950 dark:to-teal-950">
      <RoleHeader roleTitle="Operator" roleTitleHi="ऑपरेटर" />
      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900">
              {isHi ? 'मेरे सौंपे गए काम' : 'My Assigned Jobs'}
            </h1>
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
              {isHi ? 'केवल आपके सौंपे गए काम' : 'Your assigned jobs'}
            </span>
          </div>
          <p className="text-sm text-green-700">{isHi ? user?.nameHi : user?.name}</p>
        </div>

        {/* Offline Queue Status Bar */}
        {(!isOnline || offlineQueue.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs sm:text-sm text-amber-900">
            <span className="inline-flex items-center gap-2 font-medium">
              <CloudOff className="size-4 text-amber-700 shrink-0" />
              {!isOnline
                ? (isHi ? `ऑफ़लाइन मोड — ${offlineQueue.length} प्रविष्टि सेव` : `Offline mode — ${offlineQueue.length} entry(ies) queued locally`)
                : (isHi ? `${offlineQueue.length} ऑफ़लाइन प्रविष्टि सिंक बाकी` : `${offlineQueue.length} offline entry(ies) ready to sync`)}
            </span>
            {offlineQueue.length > 0 && isOnline && (
              <Button type="button" size="sm" onClick={() => void syncOfflineQueue()} disabled={syncingOffline} className="h-8 bg-amber-600 hover:bg-amber-700 text-white gap-1.5">
                <RefreshCw className={`size-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
                {isHi ? 'अभी सिंक करें' : 'Sync Now'}
              </Button>
            )}
          </div>
        )}

        {notice && (
          <div role="status" className={`flex items-start gap-2 rounded-xl border p-3.5 text-sm font-medium ${notice.tone === 'ok' ? 'border-green-200 bg-green-50 text-green-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
            {notice.tone === 'ok' ? <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-green-600" /> : <AlertCircle className="size-4 shrink-0 mt-0.5 text-red-600" />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Standalone Diesel Tank Refill Entry for Operators (never double-counted) */}
        <Card className="border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-green-900 inline-flex items-center gap-2"><Fuel className="size-4 text-amber-600" />{isHi ? 'डीजल टैंक रीफिल दर्ज करें' : 'Log Diesel Tank Refill'}</CardTitle>
            <CardDescription className="text-xs">{isHi ? 'अलग से भरा गया डीजल (काम के साथ डबल नहीं जोड़ा जाएगा)।' : 'Standalone tank refill — duplicate entries are automatically ignored.'}</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const l = Number(refill.litres)
                if (!l || l <= 0) return
                const { data, error } = await supabase.rpc('log_diesel_refill', {
                  p_machine_unit_id: refill.machineUnitId,
                  p_booking_id: null,
                  p_litres: l,
                  p_rate_per_litre: Number(refill.rate) || 95,
                  p_note: refill.note.trim() || null,
                  p_client_refill_id: `RFL-OP-${refill.machineUnitId}-${Date.now().toString(36).toUpperCase()}`,
                })
                if (error) { setNotice({ text: error.message, tone: 'err' }); return }
                setNotice({
                  text: isHi ? `डीजल रीफिल दर्ज: ${l}L (₹${data?.totalCost ?? 0})।` : `Diesel refill logged: ${l}L (₹${data?.totalCost ?? 0}).`,
                  tone: 'ok',
                })
                setRefill((s) => ({ ...s, note: '' }))
              }}
              className="grid gap-2 sm:grid-cols-4 items-end text-xs"
            >
              <label className="space-y-1">
                <span className="font-medium text-green-900">{isHi ? 'मशीन' : 'Machine'}</span>
                <select value={refill.machineUnitId} onChange={(e) => setRefill((s) => ({ ...s, machineUnitId: e.target.value }))} className="h-10 w-full rounded-md border border-input bg-white px-2 text-xs">
                  {fleetUnits.map((u) => <option key={u.id} value={u.id}>{u.code}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-green-900">{isHi ? 'लीटर' : 'Litres'}</span>
                <Input type="number" min="1" step="0.5" value={refill.litres} onChange={(e) => setRefill((s) => ({ ...s, litres: e.target.value }))} className="h-10 bg-white tabular-nums" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-green-900">{isHi ? 'नोट' : 'Note'}</span>
                <Input value={refill.note} onChange={(e) => setRefill((s) => ({ ...s, note: e.target.value }))} placeholder={isHi ? 'पर्ची #' : 'Slip #'} className="h-10 bg-white" />
              </label>
              <Button type="submit" className="h-10 bg-amber-600 hover:bg-amber-700 text-white font-semibold">{isHi ? 'रीफिल सेव' : 'Save Refill'}</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          {jobs.map((job) => {
            const machine = MACHINE_LISTINGS.find((m) => m.id === job.machineTypeId)
            const unit = fleetUnits.find((u) => u.id === job.machineUnitId)
            const slotLabel = TIME_SLOTS.find((s) => s.id === job.slotId)?.label ?? ''
            const fallbackImg = machine?.image ?? '/equipment/tractor-rotavator.jpg'
            const draft = getDraft(job, fallbackImg)
            const loggedHrs = Math.max(0, Math.round(((Number(draft.endMeter) || 0) - (Number(draft.startMeter) || 0)) * 10) / 10)
            const isBeforeStart = nowMs < getSlotStartMs(job.date, job.startMin)
            const awaitingOrDone = job.status === 'Awaiting Confirmation' || job.status === 'Completed'

            return (
              <Card key={job.id} className="border-green-200">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg text-green-900">{isHi ? machine?.nameHi : machine?.name}</CardTitle>
                      <CardDescription className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-green-700">
                        <span className="font-mono text-xs">{job.id} · {unit?.code}</span>
                        <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{fieldDisplayName(job.fieldName, lang)} ({getVillageDisplayName(job.village, lang)})</span>
                        <span className="tabular-nums">{formatShortDate(job.date, lang)} · {slotLabel}</span>
                      </CardDescription>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${job.status === 'Completed' ? 'bg-green-100 text-green-800' : awaitingOrDone ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
                      {statusLabel(job.status, lang)}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {awaitingOrDone && job.operatorReport ? (
                    <div className="rounded-xl border border-green-100 bg-green-50/70 p-3.5 space-y-2 text-sm">
                      <p className="font-semibold text-green-900 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="size-4 text-green-600" />
                        {job.status === 'Completed' ? (isHi ? 'किसान ने पुष्टि की — बिल बन गया' : 'Confirmed — bill generated') : (isHi ? 'किसान की पुष्टि बाकी' : 'Awaiting farmer confirmation')}
                      </p>
                      <p className="text-xs text-green-800 tabular-nums">
                        {isHi ? 'मीटर:' : 'Meter:'} <strong>{job.operatorReport.startMeter} → {job.operatorReport.endMeter}</strong> ({job.operatorReport.hoursWorked} hrs) · {job.operatorReport.completedAcres} ac
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {isBeforeStart && (
                        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                          <Clock className="size-4 shrink-0 mt-0.5 text-amber-600" />
                          <span>{isHi ? `तय समय (${formatShortDate(job.date, lang)} ${slotLabel}) से पहले लॉक है।` : `Locked until scheduled start time (${formatShortDate(job.date, lang)} ${slotLabel}).`}</span>
                        </div>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="inline-flex items-center gap-1 text-xs font-medium text-green-900"><Gauge className="size-3.5 text-green-600" />{isHi ? 'शुरुआत मीटर' : 'Start'}</label>
                          <Input type="number" step="0.5" value={draft.startMeter} onChange={(e) => updateDraft(job, fallbackImg, { startMeter: e.target.value })} className="h-10 bg-white mt-1 tabular-nums" />
                        </div>
                        <div>
                          <label className="inline-flex items-center gap-1 text-xs font-medium text-green-900"><Gauge className="size-3.5 text-green-600" />{isHi ? 'अंत मीटर' : 'End'}</label>
                          <Input type="number" step="0.5" value={draft.endMeter} onChange={(e) => updateDraft(job, fallbackImg, { endMeter: e.target.value })} className="h-10 bg-white mt-1 tabular-nums" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <label className="text-xs font-medium text-green-900 block">{isHi ? 'एकड़' : 'Acres'}</label>
                          <Input type="number" step="0.5" value={draft.acres} onChange={(e) => updateDraft(job, fallbackImg, { acres: e.target.value })} className="h-10 bg-white mt-1 tabular-nums" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="inline-flex items-center gap-1 text-xs font-medium text-green-900"><Fuel className="size-3.5 text-amber-600" />{isHi ? 'डीजल (ली)' : 'Diesel (L)'}</label>
                          <Input type="number" min="0" value={draft.dieselLitres} onChange={(e) => updateDraft(job, fallbackImg, { dieselLitres: e.target.value, dieselCost: String(Math.round((Number(e.target.value) || 0) * 95)) })} className="h-10 bg-white mt-1 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-green-900 block">{isHi ? 'डीजल खर्च (₹)' : 'Diesel (₹)'}</label>
                          <Input type="number" min="0" value={draft.dieselCost} onChange={(e) => updateDraft(job, fallbackImg, { dieselCost: e.target.value })} className="h-10 bg-white mt-1 tabular-nums" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-green-900 block">{isHi ? 'इंतज़ार / कीचड़ में फंसे (मिनट)' : 'Waiting / Stuck in mud (min)'}</label>
                          <Input type="number" min="0" step="5" value={draft.waitingMinutes} onChange={(e) => updateDraft(job, fallbackImg, { waitingMinutes: e.target.value })} className="h-10 bg-white mt-1 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-green-900 block">{isHi ? 'कारण (वैकल्पिक)' : 'Reason (optional)'}</label>
                          <Input value={draft.waitingReason} onChange={(e) => updateDraft(job, fallbackImg, { waitingReason: e.target.value })} placeholder={isHi ? 'कीचड़ / इंतज़ार' : 'Mud / Farmer delay'} className="h-10 bg-white mt-1" />
                        </div>
                      </div>
                      <p className="text-[11px] text-green-700">
                        {isHi
                          ? 'इंतज़ार/कीचड़ समय पर कोई शुल्क नहीं लगता जब तक मालिक दर तय न करें।'
                          : 'Waiting/stuck-in-mud time is not charged unless the owner sets a rate.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-green-200 bg-green-50/60 p-3">
                        <img src={draft.photoUrl} alt={draft.photoName} className="h-14 w-20 rounded-lg object-cover border border-green-200 shrink-0" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs text-green-900 truncate inline-flex items-center gap-1"><Camera className="size-3.5" />{draft.photoName}</p>
                          <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-green-300 bg-white px-2.5 text-xs font-semibold text-green-900 cursor-pointer">
                            <Upload className="size-3.5" />{isHi ? 'फोटो चुनें' : 'Upload Photo'}
                            <input type="file" accept="image/*" className="sr-only" onChange={(e) => handlePhoto(job, fallbackImg, e.target.files?.[0])} />
                          </label>
                        </div>
                      </div>
                      <div className="flex justify-between text-xs text-green-800 tabular-nums">
                        <span>{isHi ? 'घंटे:' : 'Hours:'} <strong>{loggedHrs}</strong></span>
                        <span>{isHi ? 'डीजल:' : 'Diesel:'} <strong>{formatINR(Number(draft.dieselCost) || 0)}</strong></span>
                      </div>
                      {!isBeforeStart && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => (sharingJobId === job.id ? void stopLocationSharing(job.machineUnitId) : startLocationSharing(job))}
                          className={`w-full h-10 text-xs font-semibold gap-1.5 ${sharingJobId === job.id ? 'border-amber-400 bg-amber-50 text-amber-900' : 'border-green-300 text-green-900'}`}
                        >
                          <LocateFixed className="size-4" />
                          {sharingJobId === job.id
                            ? (isHi ? 'लाइव लोकेशन बंद करें' : 'Stop Live Location Sharing')
                            : (isHi ? 'इस काम के लिए लाइव लोकेशन साझा करें' : 'Share Live Location (Active Job Only)')}
                        </Button>
                      )}
                      <Button type="button" size="lg" disabled={isBeforeStart || busyId === job.id} onClick={() => { if (sharingJobId === job.id) void stopLocationSharing(job.machineUnitId); void handleSubmit(job, fallbackImg) }} className="w-full h-11 bg-green-600 hover:bg-green-700 text-white font-semibold disabled:opacity-60">
                        {isBeforeStart ? (isHi ? 'तय समय से पहले लॉक है' : 'Locked Until Start Time') : (isHi ? 'किसान पुष्टि के लिए भेजें' : 'Submit for Farmer Confirmation')}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </main>
      <DhartiFooter lang={lang} mode="operator" />
    </div>
  )
}

export function OperatorAppPage() {
  return (
    <RoleRouteGuard allowedRole="operator">
      <OperatorWorkspaceContent />
    </RoleRouteGuard>
  )
}
