import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CloudRain,
  MessageCircle,
  PhoneCall,
  RotateCcw,
  Wrench,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { RoleHeader } from '@/components/RoleHeader'
import { RoleRouteGuard } from '@/components/RoleRouteGuard'
import { MACHINE_LISTINGS, TODAY_ISO } from '@/data/farmerDemoData'
import {
  TIME_SLOTS,
  formatINR,
  formatShortDate,
  getTravelMinutes,
  getVillageDisplayName,
} from '@/lib/scheduling'
import { fieldDisplayName, statusLabel } from '@/lib/farmerTranslations'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/AuthContext'
import type {
  BookingRecord,
  FleetUnit,
  MachineTypeId,
  Operator,
  ServiceRequest,
  ToolRentalRecord,
} from '@/types/farmer'

type StaffTab = 'schedule' | 'queue' | 'requests' | 'tools'

function StaffAppContent() {
  const { lang } = useAuth()
  const isHi = lang === 'hi'
  const [tab, setTab] = useState<StaffTab>('schedule')
  const [fleetUnits, setFleetUnits] = useState<FleetUnit[]>([])
  const [operators, setOperators] = useState<Operator[]>([])
  const [bookings, setBookings] = useState<BookingRecord[]>([])
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [toolRentals, setToolRentals] = useState<(ToolRentalRecord & { farmerName?: string })[]>([])
  const [farmers, setFarmers] = useState<{ id: string; name: string; village: string }[]>([])
  const [scheduleDate, setScheduleDate] = useState(TODAY_ISO)
  const [typeFilter, setTypeFilter] = useState<'all' | MachineTypeId>('all')
  const [notice, setNotice] = useState<string | null>(null)
  const [toolCheckout, setToolCheckout] = useState({ farmerId: 'FRM-01', toolId: 'TOOL-SPR', days: '2' })
  const [returnInputs, setReturnInputs] = useState<Record<string, { lateDays: string; damageDeduction: string; damageNote: string }>>({})

  const loadState = useCallback(async () => {
    const [flRes, opRes, bRes, rqRes, trRes, fmRes] = await Promise.all([
      supabase.from('fleet_units').select('*').order('code'),
      supabase.from('operators').select('*').order('id'),
      supabase.from('bookings').select('*').order('booking_date', { ascending: true }).order('start_min', { ascending: true }),
      supabase.from('service_requests').select('*').order('received_at', { ascending: false }),
      supabase.from('tool_rentals').select('*, farmers(name)').order('created_at', { ascending: false }),
      supabase.from('farmers').select('id, name, village').order('name'),
    ])

    setFleetUnits((flRes.data ?? []).map((u) => ({
      id: u.id, code: u.code, machineTypeId: u.machine_type_id as MachineTypeId,
      label: u.label, labelHi: u.label_hi, homeVillage: u.home_village, status: u.status,
      engineHours: Number(u.engine_hours), serviceDueHours: Number(u.service_due_hours),
      dieselCostTotal: u.diesel_cost_total, maintenanceCostTotal: u.maintenance_cost_total,
      baseRevenueTotal: u.base_revenue_total, utilizationPct: u.utilization_pct,
    })))
    setOperators((opRes.data ?? []).map((o) => ({
      id: o.id, name: o.name, nameHi: o.name_hi, phone: o.phone,
      homeVillage: o.home_village, specializations: o.specializations as MachineTypeId[],
      hourlyPayRate: o.hourly_pay_rate, hoursLogged: Number(o.hours_logged),
    })))
    setBookings((bRes.data ?? []).map((b) => ({
      id: b.id, farmerId: b.farmer_id, isOwnBooking: false, farmerLabel: b.farmer_label,
      machineTypeId: b.machine_type_id as MachineTypeId, machineUnitId: b.machine_unit_id,
      operatorId: b.operator_id, fieldId: b.field_id ?? '', fieldName: b.field_name,
      village: b.village, crop: b.crop, acres: Number(b.acres), date: b.booking_date,
      slotId: b.slot_id, startMin: b.start_min, endMin: b.end_min, status: b.status,
      createdAt: b.created_at, estimatedAmount: b.estimated_amount, finalAmount: b.final_amount,
      farmerConfirmed: Boolean(b.farmer_confirmed),
    })))
    setRequests((rqRes.data ?? []).map((r) => ({
      id: r.id, channel: r.channel, farmerName: r.farmer_name, farmerNameHi: r.farmer_name_hi,
      phone: r.phone, village: r.village, machineTypeId: r.machine_type_id as MachineTypeId,
      acres: Number(r.acres), preferredDate: r.preferred_date, slotId: r.slot_id,
      note: r.note, noteHi: r.note_hi ?? r.note, status: r.status,
      receivedAt: new Date(r.received_at).toLocaleString('en-IN'),
      receivedAtHi: new Date(r.received_at).toLocaleString('hi-IN'),
    })))
    setToolRentals((trRes.data ?? []).map((r) => ({
      id: r.id,
      farmerName: (Array.isArray(r.farmers) ? r.farmers[0]?.name : r.farmers?.name) ?? r.farmer_id,
      toolId: r.tool_id, toolName: r.tool_name, toolNameHi: r.tool_name_hi,
      dailyRate: r.daily_rate, deposit: r.deposit, lateFeePerDay: r.late_fee_per_day,
      checkoutDate: r.checkout_date, dueDate: r.due_date, returnedDate: r.returned_date ?? undefined,
      lateDays: r.late_days, damageDeduction: r.damage_deduction,
      damageNote: r.damage_note ?? undefined, damageNoteHi: r.damage_note_hi ?? undefined,
      status: r.status,
    })))
    setFarmers(fmRes.data ?? [])
  }, [])

  useEffect(() => {
    void loadState()
    const t = window.setInterval(() => void loadState(), 10000)
    return () => window.clearInterval(t)
  }, [loadState])

  const units = fleetUnits.filter((u) => typeFilter === 'all' || u.machineTypeId === typeFilter)
  const dayBookings = bookings.filter((b) => b.date === scheduleDate)
  const queueList = bookings
    .filter((b) => b.status === 'Queued')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  const handleRainReschedule = async () => {
    const affected = bookings.filter((b) => b.date === scheduleDate && b.status === 'Confirmed')
    if (affected.length === 0) {
      setNotice(isHi ? 'इस दिन कोई पक्की बुकिंग नहीं है।' : 'No confirmed bookings on this date.')
      return
    }
    const next = new Date(scheduleDate)
    next.setDate(next.getDate() + 1)
    const nextIso = next.toISOString().slice(0, 10)
    await Promise.all(
      affected.map((b) => supabase.from('bookings').update({ booking_date: nextIso }).eq('id', b.id)),
    )
    setNotice(isHi ? `बारिश रीशेड्यूल: ${affected.length} बुकिंग ${nextIso} पर शिफ्ट की गईं।` : `Rain reschedule moved ${affected.length} booking(s) to ${nextIso}.`)
    await loadState()
  }

  const handleDismissRequest = async (id: string) => {
    await supabase.from('service_requests').update({ status: 'Dismissed' }).eq('id', id)
    await loadState()
  }

  const handleToolCheckout = async (e: React.FormEvent) => {
    e.preventDefault()
    const days = Math.max(1, Number(toolCheckout.days) || 2)
    const due = new Date()
    due.setDate(due.getDate() + days)
    const isPump = toolCheckout.toolId === 'TOOL-PMP'
    const id = `TRNT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    const { error } = await supabase.from('tool_rentals').insert({
      id,
      farmer_id: toolCheckout.farmerId,
      tool_id: toolCheckout.toolId,
      tool_name: isPump ? 'Portable Water Pump' : 'Battery Sprayer (16L)',
      tool_name_hi: isPump ? 'पानी खींचने का पंप' : 'बैटरी स्प्रेयर (16 लीटर)',
      daily_rate: 300, deposit: 1000, late_fee_per_day: 100,
      checkout_date: TODAY_ISO, due_date: due.toISOString().slice(0, 10),
      late_days: 0, damage_deduction: 0, status: 'Active',
    })
    if (error) { setNotice(error.message); return }
    setNotice(isHi ? `औजार ${id} जारी किया गया (₹1,000 वापसी योग्य जमा)।` : `Tool ${id} checked out (₹1,000 refundable deposit).`)
    await loadState()
  }

  const handleToolReturn = async (r: ToolRentalRecord) => {
    const inp = returnInputs[r.id] ?? { lateDays: '0', damageDeduction: '0', damageNote: '' }
    const lateDays = Math.max(0, Number(inp.lateDays) || 0)
    const damageDeduction = Math.max(0, Number(inp.damageDeduction) || 0)
    const refund = Math.max(0, r.deposit - lateDays * r.lateFeePerDay - damageDeduction)
    await supabase.from('tool_rentals').update({
      status: 'Returned', returned_date: TODAY_ISO, late_days: lateDays,
      damage_deduction: damageDeduction, damage_note: inp.damageNote || null, damage_note_hi: inp.damageNote || null,
    }).eq('id', r.id)
    setNotice(isHi ? `वापसी दर्ज। रिफंड: ${formatINR(refund)}।` : `Return recorded. Refund: ${formatINR(refund)}.`)
    await loadState()
  }

  const tabs: { id: StaffTab; en: string; hi: string }[] = [
    { id: 'schedule', en: `Schedule (${dayBookings.length})`, hi: `शेड्यूल (${dayBookings.length})` },
    { id: 'queue', en: `Queue (${queueList.length})`, hi: `कतार (${queueList.length})` },
    { id: 'requests', en: `Requests (${requests.filter((r) => r.status === 'Pending').length})`, hi: `अनुरोध (${requests.filter((r) => r.status === 'Pending').length})` },
    { id: 'tools', en: 'Tools', hi: 'औजार' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950 dark:via-emerald-950 dark:to-teal-950">
      <RoleHeader roleTitle="Staff" roleTitleHi="स्टाफ" />
      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900">
              {isHi ? 'स्टाफ डिस्पैच डेस्क' : 'Staff Dispatch Desk'}
            </h1>
            <p className="text-sm text-green-700">
              {isHi ? `${fleetUnits.length} मशीनें · ${operators.length} ऑपरेटर · लाइव Supabase डेटा` : `${fleetUnits.length} machines · ${operators.length} operators · Live Supabase DB`}
            </p>
          </div>
          <Button type="button" size="lg" onClick={() => void handleRainReschedule()} className="h-11 bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-2">
            <CloudRain className="size-4" />
            <span>{isHi ? 'एक-टैप बारिश रीशेड्यूल' : 'One-Tap Rain Reschedule'}</span>
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`h-10 rounded-full px-4 text-sm font-semibold cursor-pointer ${tab === t.id ? 'bg-green-600 text-white shadow-sm' : 'border border-green-200 bg-white text-green-900'}`}>
              {isHi ? t.hi : t.en}
            </button>
          ))}
        </div>

        {notice && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-900">
            <CheckCircle2 className="size-4 text-green-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {tab === 'schedule' && (
          <Card className="border-green-200">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CalendarClock className="size-5 text-green-700" />
                  <CardTitle className="text-lg text-green-900">{isHi ? 'मशीन व ऑपरेटर शेड्यूल' : 'Day Schedule (with Travel Time)'}</CardTitle>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'all' | MachineTypeId)} className="h-10 rounded-md border border-input bg-white px-2.5 text-sm">
                    <option value="all">{isHi ? `सभी ${fleetUnits.length} मशीनें` : `All ${fleetUnits.length} Machines`}</option>
                    {MACHINE_LISTINGS.map((m) => <option key={m.id} value={m.id}>{isHi ? m.nameHi : m.name}</option>)}
                  </select>
                  <Input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} className="h-10 w-auto bg-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {units.map((unit) => {
                const unitJobs = dayBookings.filter((b) => b.machineUnitId === unit.id)
                const isDown = unit.status === 'Breakdown'
                return (
                  <div key={unit.id} className={`rounded-xl border p-3 space-y-2 ${isDown ? 'border-red-300 bg-red-50/70' : 'border-green-200 bg-green-50/30'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold rounded bg-green-900 text-white px-2 py-0.5">{unit.code}</span>
                        <span className="font-semibold text-sm text-green-900">{isHi ? unit.labelHi : unit.label}</span>
                      </div>
                      {isDown ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800"><AlertTriangle className="size-3.5" />{isHi ? 'ब्रेकडाउन' : 'Breakdown'}</span>
                      ) : (
                        <span className="text-xs text-green-700">{getVillageDisplayName(unit.homeVillage, lang)}</span>
                      )}
                    </div>
                    {unitJobs.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {unitJobs.map((job) => {
                          const op = operators.find((o) => o.id === job.operatorId)
                          const slotLabel = TIME_SLOTS.find((s) => s.id === job.slotId)?.label ?? ''
                          const travel = getTravelMinutes(unit.homeVillage, job.village)
                          return (
                            <div key={job.id} className="rounded-lg border border-green-200 bg-white p-2.5 text-xs space-y-1">
                              <div className="flex justify-between gap-2">
                                <strong className="text-green-900 tabular-nums">{slotLabel}</strong>
                                <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">{statusLabel(job.status, lang)}</span>
                              </div>
                              <p className="text-green-800 font-medium">{job.farmerLabel} · {fieldDisplayName(job.fieldName, lang)} ({getVillageDisplayName(job.village, lang)})</p>
                              <p className="text-green-700">{isHi ? op?.nameHi : op?.name} · +{travel} {isHi ? 'मिनट सफर' : 'min travel'} · <span className="font-mono">{job.id}</span></p>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}

        {tab === 'queue' && (
          <Card className="border-green-200">
            <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'निष्पक्ष कतार (FCFS)' : 'Fair Queue (FCFS)'}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {queueList.map((q, idx) => (
                <div key={q.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">{idx + 1}</span>
                    <div>
                      <p className="font-semibold text-green-900">{q.farmerLabel}</p>
                      <p className="text-xs text-green-700">{formatShortDate(q.date, lang)} · {getVillageDisplayName(q.village, lang)} · {q.acres} ac</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs">{q.id}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === 'requests' && (
          <div className="grid gap-4 md:grid-cols-2">
            {requests.map((req) => (
              <Card key={req.id} className="border-green-200">
                <CardHeader>
                  <div className="flex justify-between gap-2">
                    <CardTitle className="text-base text-green-900 flex items-center gap-1.5">
                      {req.channel === 'WhatsApp' ? <MessageCircle className="size-4 text-green-600" /> : <PhoneCall className="size-4 text-blue-600" />}
                      {isHi ? req.farmerNameHi : req.farmerName}
                    </CardTitle>
                    <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">{req.channel} (Demo)</span>
                  </div>
                  <CardDescription>{getVillageDisplayName(req.village, lang)} · {req.acres} ac · {formatShortDate(req.preferredDate, lang)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p>{isHi ? req.noteHi : req.note}</p>
                  {req.status === 'Pending' ? (
                    <Button size="sm" variant="outline" onClick={() => void handleDismissRequest(req.id)}>{isHi ? 'हटाएं' : 'Dismiss'}</Button>
                  ) : (
                    <p className="text-xs font-semibold text-green-700">{req.status}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {tab === 'tools' && (
          <div className="space-y-5">
            <Card className="border-green-200">
              <CardHeader>
                <div className="flex items-center gap-2"><Wrench className="size-5 text-green-700" /><CardTitle className="text-lg text-green-900">{isHi ? 'औजार चेक-आउट (स्टाफ)' : 'Tool Check-out (Staff)'}</CardTitle></div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleToolCheckout} className="grid gap-3 sm:grid-cols-4">
                  <select value={toolCheckout.farmerId} onChange={(e) => setToolCheckout((s) => ({ ...s, farmerId: e.target.value }))} className="h-10 rounded-md border border-input bg-white px-2.5 text-sm">
                    {farmers.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.village})</option>)}
                  </select>
                  <select value={toolCheckout.toolId} onChange={(e) => setToolCheckout((s) => ({ ...s, toolId: e.target.value }))} className="h-10 rounded-md border border-input bg-white px-2.5 text-sm">
                    <option value="TOOL-SPR">{isHi ? 'बैटरी स्प्रेयर (16L)' : 'Battery Sprayer (16L)'}</option>
                    <option value="TOOL-PMP">{isHi ? 'पानी खींचने का पंप' : 'Portable Water Pump'}</option>
                  </select>
                  <Input type="number" min="1" max="30" value={toolCheckout.days} onChange={(e) => setToolCheckout((s) => ({ ...s, days: e.target.value }))} className="h-10 bg-white" />
                  <Button type="submit" className="h-10 bg-green-600 hover:bg-green-700 text-white font-semibold">{isHi ? 'औजार जारी करें' : 'Check Out'}</Button>
                </form>
              </CardContent>
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              {toolRentals.map((r) => {
                const inp = returnInputs[r.id] ?? { lateDays: String(r.lateDays), damageDeduction: String(r.damageDeduction), damageNote: r.damageNote ?? '' }
                const estRefund = Math.max(0, r.deposit - (Number(inp.lateDays) || 0) * r.lateFeePerDay - (Number(inp.damageDeduction) || 0))
                return (
                  <Card key={r.id} className="border-green-200">
                    <CardHeader>
                      <div className="flex justify-between gap-2">
                        <div>
                          <CardTitle className="text-base text-green-900">{isHi ? r.toolNameHi : r.toolName}</CardTitle>
                          <CardDescription className="text-xs">{r.id} · {r.farmerName} · {formatShortDate(r.dueDate, lang)}</CardDescription>
                        </div>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.status === 'Returned' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{statusLabel(r.status, lang)}</span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2.5 text-sm">
                      {r.status === 'Active' ? (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <Input type="number" min="0" value={inp.lateDays} onChange={(e) => setReturnInputs((p) => ({ ...p, [r.id]: { ...inp, lateDays: e.target.value } }))} placeholder="Late days" className="h-9 bg-white" />
                            <Input type="number" min="0" value={inp.damageDeduction} onChange={(e) => setReturnInputs((p) => ({ ...p, [r.id]: { ...inp, damageDeduction: e.target.value } }))} placeholder="Damage ₹" className="h-9 bg-white" />
                          </div>
                          <Button onClick={() => void handleToolReturn(r)} className="w-full h-9 bg-green-600 text-white gap-1.5 text-xs">
                            <RotateCcw className="size-3.5" />{isHi ? `वापसी (${formatINR(estRefund)} रिफंड)` : `Return (${formatINR(estRefund)} refund)`}
                          </Button>
                        </>
                      ) : (
                        <p className="text-xs text-green-700">{isHi ? 'रिफंड राशि:' : 'Refund:'} <strong>{formatINR(estRefund)}</strong></p>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export function StaffAppPage() {
  return (
    <RoleRouteGuard allowedRole="staff">
      <StaffAppContent />
    </RoleRouteGuard>
  )
}
