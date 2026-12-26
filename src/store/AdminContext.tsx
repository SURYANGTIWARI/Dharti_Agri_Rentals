import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { getTodayIST } from '@/lib/dateUtils'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/AuthContext'
import type {
  BookingRecord,
  FleetUnit,
  LoanEmiRecord,
  MachineTypeId,
  Operator,
  PaymentMethod,
  ServiceRequest,
  SparePart,
  ToolRentalRecord,
  ToolRequestRecord,
} from '@/types/farmer'

export interface AdminFarmerRow {
  id: string
  profileId: string | null
  name: string
  nameHi: string
  phone: string
  village: string
  primaryCrop: string
  memberSince: string
}

export interface AdminFieldRow {
  id: string
  farmerId: string
  name: string
  village: string
  crop: string
  acres: number
  landmark: string
}

export interface AdminBillRow {
  id: string
  farmerId: string
  bookingId: string | null
  billDate: string
  machineTypeId: string
  fieldName: string
  village: string
  quantity: number
  unit: string
  rate: number
  amount: number
  paid: boolean
}

export interface AdminPaymentRow {
  id: string
  farmerId: string
  paymentDate: string
  amount: number
  method: PaymentMethod
  status: string
  note: string
  smsRef: string
}

export interface DieselEntryRow {
  id: string
  machineUnitId: string
  operatorId: string
  bookingId: string | null
  entryDate: string
  litres: number
  ratePerLitre: number
  totalCost: number
  note: string
}

export interface MachineLocationRow {
  machineUnitId: string
  operatorId: string | null
  bookingId: string | null
  lat: number
  lng: number
  heading: number
  speedKmh: number
  isSimulated: boolean
  isSharing: boolean
  updatedAt: string
}

export interface AdminToast {
  id: string
  text: string
  tone: 'success' | 'warning' | 'error'
}

interface AdminContextValue {
  loading: boolean
  fleetUnits: FleetUnit[]
  operators: Operator[]
  farmers: AdminFarmerRow[]
  fields: AdminFieldRow[]
  bookings: BookingRecord[]
  billItems: AdminBillRow[]
  payments: AdminPaymentRow[]
  dieselEntries: DieselEntryRow[]
  toolRentals: (ToolRentalRecord & { farmerId: string; farmerName: string })[]
  toolRequests: ToolRequestRecord[]
  spareParts: SparePart[]
  requests: ServiceRequest[]
  locations: MachineLocationRow[]
  villageDues: { village: string; amount: number }[]
  loanEmis: LoanEmiRecord[]
  waitingRatePerHour: number
  groupAgreedRates: Record<string, number>
  toast: AdminToast | null
  clearToast: () => void
  refreshAll: () => Promise<void>
  toggleBreakdown: (unit: FleetUnit) => Promise<void>
  logService: (unit: FleetUnit) => Promise<void>
  updateSparePart: (part: SparePart, delta: number) => Promise<void>
  advanceSubsidy: (unit: FleetUnit) => Promise<void>
  rainReschedule: (dateIso: string) => Promise<void>
  dismissRequest: (reqId: string) => Promise<void>
  convertRequestToBooking: (reqId: string, agreedRate?: number | null) => Promise<void>
  createServiceRequest: (input: {
    channel: 'Call' | 'WhatsApp' | 'Missed Call' | 'Voice Note'
    farmerName: string
    phone: string
    village: string
    machineTypeId: MachineTypeId
    crop?: string
    voiceNoteUrl?: string
    acres: number
    preferredDate: string
    slotId: string
    note: string
  }) => Promise<void>
  createGroupBooking: (input: {
    sarpanchName: string
    village: string
    machineTypeId: MachineTypeId
    groupSize: number
    totalAcres: number
    bookingDate: string
    slotId: string
    agreedRate?: number | null
  }) => Promise<void>
  setGroupAgreedRate: (machineTypeId: MachineTypeId, rate: number) => Promise<void>
  setWaitingRate: (rate: number) => Promise<void>
  toggleLoanEmiPaid: (emi: LoanEmiRecord) => Promise<void>
  runDailyPaymentReminders: () => Promise<{ sentCount: number; skippedCount: number }>
  sendPaymentReminder: (farmer: AdminFarmerRow, dueAmount: number) => Promise<void>
  checkoutTool: (farmerId: string, toolId: string, days: number, condition?: string) => Promise<void>
  returnTool: (rental: ToolRentalRecord, lateDays: number, damageDeduction: number, damageNote: string, returnCondition?: string) => Promise<void>
  issueToolRequest: (req: ToolRequestRecord, condition?: string) => Promise<void>
  dismissToolRequest: (reqId: string) => Promise<void>
  logDieselRefill: (input: { machineUnitId: string; bookingId?: string; litres: number; ratePerLitre: number; note?: string }) => Promise<void>
  simulateMapTick: () => void
}

const AdminContext = createContext<AdminContextValue | null>(null)

export function AdminProvider({ children }: { children: ReactNode }) {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const [loading, setLoading] = useState(true)
  const [fleetUnits, setFleetUnits] = useState<FleetUnit[]>([])
  const [operators, setOperators] = useState<Operator[]>([])
  const [farmers, setFarmers] = useState<AdminFarmerRow[]>([])
  const [fields, setFields] = useState<AdminFieldRow[]>([])
  const [bookings, setBookings] = useState<BookingRecord[]>([])
  const [billItems, setBillItems] = useState<AdminBillRow[]>([])
  const [payments, setPayments] = useState<AdminPaymentRow[]>([])
  const [dieselEntries, setDieselEntries] = useState<DieselEntryRow[]>([])
  const [toolRentals, setToolRentals] = useState<(ToolRentalRecord & { farmerId: string; farmerName: string })[]>([])
  const [toolRequests, setToolRequests] = useState<ToolRequestRecord[]>([])
  const [spareParts, setSpareParts] = useState<SparePart[]>([])
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [locations, setLocations] = useState<MachineLocationRow[]>([])
  const [villageDues, setVillageDues] = useState<{ village: string; amount: number }[]>([])
  const [loanEmis, setLoanEmis] = useState<LoanEmiRecord[]>([])
  const [waitingRatePerHour, setWaitingRatePerHour] = useState<number>(0)
  const [groupAgreedRates, setGroupAgreedRates] = useState<Record<string, number>>({})
  const [toast, setToast] = useState<AdminToast | null>(null)

  const notify = useCallback((text: string, tone: AdminToast['tone'] = 'success') => {
    setToast({ id: `${Date.now()}`, text, tone })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(t)
  }, [toast])

  const refreshAll = useCallback(async () => {
    if (!user || !['owner', 'staff'].includes(user.role)) return
    try {
      const isOwner = user.role === 'owner'
      const [flRes, opRes, fmRes, fdRes, bkRes, blRes, pmRes, dsRes, trRes, spRes, rqRes, locRes, vdRes, emiRes, setRes, treqRes] =
        await Promise.all([
          isOwner
            ? supabase.from('fleet_units').select('*').order('code')
            : supabase.from('fleet_units').select('id, code, machine_type_id, label, label_hi, home_village, status, engine_hours, service_due_hours').order('code'),
          isOwner
            ? supabase.from('operators').select('*').order('id')
            : supabase.rpc('get_operators_safe'),
          supabase.from('farmers').select('*').order('created_at', { ascending: false }),
          supabase.from('fields').select('*').order('id'),
          supabase.from('bookings').select('*').order('booking_date', { ascending: false }).order('created_at', { ascending: false }),
          supabase.from('bill_items').select('*').order('bill_date', { ascending: false }),
          supabase.from('payments').select('*').order('created_at', { ascending: false }),
          isOwner ? supabase.from('diesel_entries').select('*').order('entry_date', { ascending: false }) : Promise.resolve({ data: [] }),
          supabase.from('tool_rentals').select('*, farmers(name)').order('created_at', { ascending: false }),
          supabase.from('spare_parts').select('*').order('id'),
          supabase.from('service_requests').select('*').order('received_at', { ascending: false }),
          supabase.from('machine_locations').select('*'),
          isOwner ? supabase.rpc('get_village_dues') : Promise.resolve({ data: [] }),
          isOwner ? supabase.from('loan_emis').select('*').order('next_due_date') : Promise.resolve({ data: [] }),
          supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
          supabase.from('tool_requests').select('*, farmers(name)').order('requested_at', { ascending: false }),
        ])

      setFleetUnits(((flRes.data ?? []) as Array<Record<string, unknown>>).map((u) => ({
        id: String(u.id), code: String(u.code), machineTypeId: u.machine_type_id as MachineTypeId,
        label: String(u.label), labelHi: String(u.label_hi ?? u.label), homeVillage: String(u.home_village),
        status: u.status as 'Operational' | 'Breakdown',
        engineHours: Number(u.engine_hours ?? 0), serviceDueHours: Number(u.service_due_hours ?? 0),
        dieselCostTotal: Number(u.diesel_cost_total ?? 0), maintenanceCostTotal: Number(u.maintenance_cost_total ?? 0),
        baseRevenueTotal: Number(u.base_revenue_total ?? 0), utilizationPct: Number(u.utilization_pct ?? 0),
        subsidyEligible: Boolean(u.subsidy_eligible), purchaseCost: u.purchase_cost ? Number(u.purchase_cost) : undefined,
        subsidyRatePct: u.subsidy_rate_pct ? Number(u.subsidy_rate_pct) : undefined,
        subsidyStatus: u.subsidy_status as FleetUnit['subsidyStatus'],
      })))
      setOperators(((opRes.data ?? []) as Array<Record<string, unknown>>).map((o) => ({
        id: String(o.id), name: String(o.name), nameHi: String(o.name_hi ?? o.name), phone: String(o.phone),
        homeVillage: String(o.home_village), specializations: (o.specializations ?? []) as MachineTypeId[],
        hourlyPayRate: Number(o.hourly_pay_rate ?? 0), hoursLogged: Number(o.hours_logged ?? 0),
      })))
      setFarmers((fmRes.data ?? []).map((f) => ({
        id: f.id, profileId: f.profile_id, name: f.name, nameHi: f.name_hi,
        phone: f.phone, village: f.village, primaryCrop: f.primary_crop, memberSince: f.member_since,
      })))
      setFields((fdRes.data ?? []).map((f) => ({
        id: f.id, farmerId: f.farmer_id, name: f.name, village: f.village,
        crop: f.crop, acres: Number(f.acres), landmark: f.landmark,
      })))
      setBookings((bkRes.data ?? []).map((b) => ({
        id: b.id, farmerId: b.farmer_id, isOwnBooking: false, farmerLabel: b.farmer_label,
        machineTypeId: b.machine_type_id as MachineTypeId, machineUnitId: b.machine_unit_id,
        tractorUnitId: b.tractor_unit_id ?? null,
        operatorId: b.operator_id, fieldId: b.field_id ?? '', fieldName: b.field_name,
        village: b.village, crop: b.crop, acres: Number(b.acres), date: b.booking_date,
        slotId: b.slot_id, startMin: b.start_min, endMin: b.end_min, status: b.status,
        createdAt: b.created_at, estimatedAmount: b.estimated_amount, finalAmount: b.final_amount,
        farmerConfirmed: Boolean(b.farmer_confirmed), isGroupBooking: Boolean(b.is_group_booking),
        groupSize: b.group_size ?? undefined, agreedRate: b.agreed_rate ?? undefined,
      })))
      setBillItems((blRes.data ?? []).map((i) => ({
        id: i.id, farmerId: i.farmer_id, bookingId: i.booking_id, billDate: i.bill_date,
        machineTypeId: i.machine_type_id, fieldName: i.field_name, village: i.village,
        quantity: Number(i.quantity), unit: i.unit, rate: i.rate, amount: i.amount, paid: Boolean(i.paid),
      })))
      setPayments((pmRes.data ?? []).map((p) => ({
        id: p.id, farmerId: p.farmer_id, paymentDate: p.payment_date, amount: p.amount,
        method: p.method as PaymentMethod, status: p.status, note: p.note, smsRef: p.sms_ref,
      })))
      setDieselEntries((dsRes.data ?? []).map((d) => ({
        id: d.id, machineUnitId: d.machine_unit_id, operatorId: d.operator_id,
        bookingId: d.booking_id, entryDate: d.entry_date, litres: Number(d.litres),
        ratePerLitre: Number(d.rate_per_litre), totalCost: d.total_cost, note: d.note,
      })))
      setToolRentals((trRes.data ?? []).map((r) => ({
        id: r.id,
        farmerId: r.farmer_id,
        farmerName: (Array.isArray(r.farmers) ? r.farmers[0]?.name : r.farmers?.name) ?? r.farmer_id,
        toolId: r.tool_id, toolName: r.tool_name, toolNameHi: r.tool_name_hi,
        dailyRate: r.daily_rate, deposit: r.deposit, lateFeePerDay: r.late_fee_per_day,
        checkoutDate: r.checkout_date, dueDate: r.due_date, returnedDate: r.returned_date ?? undefined,
        lateDays: r.late_days, damageDeduction: r.damage_deduction,
        damageNote: r.damage_note ?? undefined, damageNoteHi: r.damage_note_hi ?? undefined,
        checkoutCondition: r.checkout_condition ?? 'Good',
        returnCondition: r.return_condition ?? undefined,
        status: r.status,
      })))
      setToolRequests((treqRes.data ?? []).map((r) => ({
        id: r.id,
        farmerId: r.farmer_id,
        farmerName: (Array.isArray(r.farmers) ? r.farmers[0]?.name : r.farmers?.name) ?? r.farmer_id,
        toolId: r.tool_id,
        toolName: r.tool_name,
        toolNameHi: r.tool_name_hi,
        days: Number(r.days),
        note: r.note ?? undefined,
        status: r.status,
        requestedAt: r.requested_at,
      })))
      setSpareParts((spRes.data ?? []).map((p) => ({
        id: p.id, name: p.name, nameHi: p.name_hi, qty: p.qty, minQty: p.min_qty, unitCost: p.unit_cost,
      })))
      setRequests((rqRes.data ?? []).map((r) => ({
        id: r.id, channel: r.channel, farmerName: r.farmer_name, farmerNameHi: r.farmer_name_hi,
        phone: r.phone, village: r.village, machineTypeId: r.machine_type_id as MachineTypeId,
        acres: Number(r.acres), preferredDate: r.preferred_date, slotId: r.slot_id,
        crop: r.crop ?? 'Wheat',
        voiceNoteUrl: r.voice_note_url ?? undefined,
        note: r.note, noteHi: r.note_hi ?? r.note, status: r.status,
        receivedAt: new Date(r.received_at).toLocaleString('en-IN'),
        receivedAtHi: new Date(r.received_at).toLocaleString('hi-IN'),
      })))
      setLocations((locRes.data ?? []).map((l) => ({
        machineUnitId: l.machine_unit_id, operatorId: l.operator_id, bookingId: l.booking_id,
        lat: Number(l.lat), lng: Number(l.lng), heading: Number(l.heading),
        speedKmh: Number(l.speed_kmh), isSimulated: Boolean(l.is_simulated),
        isSharing: Boolean(l.is_sharing), updatedAt: l.updated_at,
      })))
      setVillageDues((vdRes.data ?? []).map((v: { village: string; amount: number }) => ({
        village: v.village, amount: Number(v.amount),
      })))
      setLoanEmis((emiRes.data ?? []).map((e) => ({
        id: e.id, machineUnitId: e.machine_unit_id, lenderName: e.lender_name,
        lenderNameHi: e.lender_name_hi, monthlyEmi: e.monthly_emi,
        remainingMonths: e.remaining_months, nextDueDate: e.next_due_date,
        paidThisMonth: Boolean(e.paid_this_month), isDemo: Boolean(e.is_demo),
      })))
      setWaitingRatePerHour(Number(setRes.data?.waiting_rate_per_hour ?? 0))
      const rawRates = (setRes.data?.group_agreed_rates ?? {}) as Record<string, unknown>
      const normalizedRates: Record<string, number> = {}
      for (const [k, v] of Object.entries(rawRates)) {
        const n = Number(v)
        if (Number.isFinite(n) && n > 0) normalizedRates[k] = n
      }
      setGroupAgreedRates(normalizedRates)
    } catch (err) {
      console.error('Admin load failed:', err)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void refreshAll()
    const timer = window.setInterval(() => void refreshAll(), 12000)
    return () => window.clearInterval(timer)
  }, [refreshAll])

  const toggleBreakdown = useCallback(async (u: FleetUnit) => {
    const next = u.status === 'Operational' ? 'Breakdown' : 'Operational'
    const { data, error } = await supabase.rpc('record_breakdown_and_notify', {
      p_machine_unit_id: u.id,
      p_status: next,
    })
    if (error) { notify(error.message, 'error'); return }
    const count = Number(data?.notifiedCount ?? 0)
    const mech = data?.mechanicNotified ? (isHi ? ` और मैकेनिक (${data?.mechanicName ?? 'Hub'})` : ` + Mechanic alerted`) : ''
    notify(
      next === 'Breakdown'
        ? (isHi ? `${u.code} ब्रेकडाउन दर्ज। ${count} प्रतीक्षारत किसानों${mech} को डेमो SMS भेजा गया।` : `${u.code} marked Breakdown. Demo SMS sent to ${count} waiting farmer(s)${mech}.`)
        : (isHi ? `${u.code} वापस चालू किया गया।` : `${u.code} restored to Operational.`),
      next === 'Breakdown' ? 'warning' : 'success',
    )
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const logService = useCallback(async (u: FleetUnit) => {
    const nextDue = Math.round(u.engineHours + 250)
    const { error } = await supabase.from('fleet_units').update({
      service_due_hours: nextDue, maintenance_cost_total: u.maintenanceCostTotal + 3500, status: 'Operational',
    }).eq('id', u.id)
    if (error) { notify(error.message, 'error'); return }
    notify(isHi ? `${u.code} सर्विस दर्ज। अगली: ${nextDue} hrs` : `Service logged for ${u.code}. Next due at ${nextDue} hrs`)
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const updateSparePart = useCallback(async (part: SparePart, delta: number) => {
    const { error } = await supabase.from('spare_parts').update({ qty: Math.max(0, part.qty + delta) }).eq('id', part.id)
    if (error) { notify(error.message, 'error'); return }
    await refreshAll()
  }, [notify, refreshAll])

  const advanceSubsidy = useCallback(async (u: FleetUnit) => {
    const order = ['Pending Docs', 'Applied', 'Approved', 'Disbursed'] as const
    const next = order[(order.indexOf(u.subsidyStatus ?? 'Pending Docs') + 1) % order.length]
    const { error } = await supabase.from('fleet_units').update({ subsidy_status: next }).eq('id', u.id)
    if (error) { notify(error.message, 'error'); return }
    notify(isHi ? `डेमो सब्सिडी स्थिति: ${next}` : `Demo subsidy status: ${next}`)
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const rainReschedule = useCallback(async (dateIso: string) => {
    const { data, error } = await supabase.rpc('rain_reschedule_smart', { p_date: dateIso })
    if (error) { notify(error.message, 'error'); return }
    const moved = Number(data?.movedCount ?? 0)
    const queued = Number(data?.queuedCount ?? 0)
    const failed = Number(data?.failedCount ?? 0)
    if (moved === 0 && queued === 0 && failed === 0) {
      notify(isHi ? 'इस दिन कोई पक्की बुकिंग नहीं है।' : 'No confirmed bookings on this date.', 'warning')
      return
    }
    notify(
      isHi
        ? `बारिश रीशेड्यूल (${data.toDate}): ${moved} शिफ्ट, ${queued} कतार में${failed ? `, ${failed} विफल` : ''} — ${moved + queued} किसानों को डेमो SMS।`
        : `Rain reschedule (${data.toDate}): ${moved} moved, ${queued} queued${failed ? `, ${failed} failed` : ''} — ${moved + queued} farmer(s) notified (Demo SMS).`,
      queued > 0 || failed > 0 ? 'warning' : 'success',
    )
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const dismissRequest = useCallback(async (reqId: string) => {
    await supabase.from('service_requests').update({ status: 'Dismissed' }).eq('id', reqId)
    await refreshAll()
  }, [refreshAll])

  const convertRequestToBooking = useCallback(async (reqId: string, agreedRate?: number | null) => {
    const { data, error } = await supabase.rpc('create_booking_from_request', {
      p_request_id: reqId,
      p_agreed_rate: agreedRate ?? null,
    })
    if (error) { notify(error.message, 'error'); return }
    notify(
      isHi
        ? `अनुरोध से बुकिंग ${data.bookingId} बन गई (${data.status})।`
        : `Converted ${reqId} to booking ${data.bookingId} (${data.status}).`,
      data.status === 'Queued' ? 'warning' : 'success',
    )
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const createServiceRequest = useCallback(async (input: {
    channel: 'Call' | 'WhatsApp' | 'Missed Call' | 'Voice Note'
    farmerName: string
    phone: string
    village: string
    machineTypeId: MachineTypeId
    crop?: string
    voiceNoteUrl?: string
    acres: number
    preferredDate: string
    slotId: string
    note: string
  }) => {
    const id = `REQ-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    const { error } = await supabase.from('service_requests').insert({
      id,
      channel: input.channel,
      farmer_name: input.farmerName,
      farmer_name_hi: input.farmerName,
      phone: input.phone,
      village: input.village,
      machine_type_id: input.machineTypeId,
      crop: input.crop || 'Wheat',
      voice_note_url: input.voiceNoteUrl?.trim() || null,
      acres: input.acres,
      preferred_date: input.preferredDate,
      slot_id: input.slotId,
      note: input.note || `${input.channel} booking enquiry`,
      note_hi: input.note || `${input.channel} बुकिंग अनुरोध`,
      status: 'Pending',
    })
    if (error) { notify(error.message, 'error'); return }
    notify(isHi ? `${input.channel} अनुरोध ${id} जोड़ा गया।` : `${input.channel} request ${id} logged.`)
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const createGroupBooking = useCallback(async (input: {
    sarpanchName: string
    village: string
    machineTypeId: MachineTypeId
    groupSize: number
    totalAcres: number
    bookingDate: string
    slotId: string
    agreedRate?: number | null
  }) => {
    const { data, error } = await supabase.rpc('create_group_booking', {
      p_sarpanch_name: input.sarpanchName,
      p_village: input.village,
      p_machine_type_id: input.machineTypeId,
      p_group_size: input.groupSize,
      p_total_acres: input.totalAcres,
      p_booking_date: input.bookingDate,
      p_slot_id: input.slotId,
      p_agreed_rate: user?.role === 'owner' ? (input.agreedRate ?? null) : null,
    })
    if (error) { notify(error.message, 'error'); return }
    notify(
      isHi
        ? `सरपंच समूह बुकिंग ${data.id} बन गई (${data.status}, तय दर ₹${data.agreedRate})।`
        : `Group booking ${data.id} created (${data.status}, agreed rate ₹${data.agreedRate}).`,
      data.status === 'Queued' ? 'warning' : 'success',
    )
    await refreshAll()
  }, [isHi, notify, refreshAll, user?.role])

  const setGroupAgreedRate = useCallback(async (machineTypeId: MachineTypeId, rate: number) => {
    const { data, error } = await supabase.rpc('set_group_agreed_rate', {
      p_machine_type_id: machineTypeId,
      p_rate: Math.round(rate),
    })
    if (error) { notify(error.message, 'error'); return }
    const nextRates = (data?.groupAgreedRates ?? {}) as Record<string, number>
    setGroupAgreedRates(nextRates)
    notify(
      rate > 0
        ? (isHi ? `समूह बुकिंग तय दर सेव: ₹${Math.round(rate)}` : `Saved Owner agreed group rate: ₹${Math.round(rate)}`)
        : (isHi ? `समूह बुकिंग तय दर हटाई गई।` : `Cleared agreed group rate.`),
    )
  }, [isHi, notify])

  const setWaitingRate = useCallback(async (rate: number) => {
    const { error } = await supabase.rpc('set_waiting_rate', { p_rate: Math.max(0, Math.round(rate)) })
    if (error) { notify(error.message, 'error'); return }
    setWaitingRatePerHour(Math.max(0, Math.round(rate)))
    notify(
      isHi
        ? `इंतज़ार/कीचड़ दर अपडेट: ₹${Math.max(0, Math.round(rate))}/घंटा`
        : `Waiting/mud rate updated: ₹${Math.max(0, Math.round(rate))}/hr`,
    )
  }, [isHi, notify])

  const toggleLoanEmiPaid = useCallback(async (emi: LoanEmiRecord) => {
    const { error } = await supabase.from('loan_emis').update({ paid_this_month: !emi.paidThisMonth }).eq('id', emi.id)
    if (error) { notify(error.message, 'error'); return }
    notify(isHi ? `डेमो EMI स्थिति अपडेट की गई।` : `Demo EMI status updated.`)
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const runDailyPaymentReminders = useCallback(async () => {
    const { data, error } = await supabase.rpc('send_daily_payment_reminders')
    if (error) {
      notify(error.message, 'error')
      return { sentCount: 0, skippedCount: 0 }
    }
    const sentCount = Number(data?.sentCount ?? 0)
    const skippedCount = Number(data?.skippedCount ?? 0)
    notify(
      isHi
        ? `ऑटो रिमाइंडर: ${sentCount} भेजे, ${skippedCount} छोड़े (आज पहले से भेजा जा चुका)।`
        : `Auto reminders: ${sentCount} sent, ${skippedCount} skipped (max 1/day per farmer).`,
    )
    return { sentCount, skippedCount }
  }, [isHi, notify])

  const sendPaymentReminder = useCallback(async (farmer: AdminFarmerRow, dueAmount: number) => {
    await supabase.from('sms_log').insert({
      id: `SMS-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      farmer_id: farmer.id,
      to_phone: farmer.phone,
      message: `Demo SMS Reminder: Pending rental bill ₹${dueAmount} (No GST). Please pay at your convenience.`,
      message_hi: `डेमो SMS रिमाइंडर: आपका किराया बकाया ₹${dueAmount} है (कोई GST नहीं)। कृपया भुगतान करें।`,
      kind: 'payment_reminder',
      is_simulated: true,
    })
    notify(isHi ? `${farmer.nameHi} को डेमो SMS रिमाइंडर भेजा गया (₹${dueAmount})।` : `Demo reminder SMS sent to ${farmer.name} (₹${dueAmount}).`)
  }, [isHi, notify])

  const checkoutTool = useCallback(async (farmerId: string, toolId: string, days: number, condition = 'Good') => {
    const due = new Date()
    due.setDate(due.getDate() + Math.max(1, days))
    const isPump = toolId === 'TOOL-PMP'
    const id = `TRNT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    const { error } = await supabase.from('tool_rentals').insert({
      id, farmer_id: farmerId, tool_id: toolId,
      tool_name: isPump ? 'Portable Water Pump' : 'Battery Sprayer (16L)',
      tool_name_hi: isPump ? 'पानी खींचने का पंप' : 'बैटरी स्प्रेयर (16 लीटर)',
      daily_rate: 300, deposit: 1000, late_fee_per_day: 100,
      checkout_date: getTodayIST(), due_date: due.toISOString().slice(0, 10),
      checkout_condition: condition.trim() || 'Good',
      late_days: 0, damage_deduction: 0, status: 'Active',
    })
    if (error) { notify(error.message, 'error'); return }
    notify(isHi ? `औजार ${id} जारी किया गया (हालत: ${condition})।` : `Tool ${id} checked out (Condition: ${condition}).`)
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const returnTool = useCallback(async (rental: ToolRentalRecord, lateDays: number, damageDeduction: number, damageNote: string, returnCondition = 'Good') => {
    const refund = Math.max(0, rental.deposit - lateDays * rental.lateFeePerDay - damageDeduction)
    await supabase.from('tool_rentals').update({
      status: 'Returned', returned_date: getTodayIST(), late_days: lateDays,
      damage_deduction: damageDeduction, damage_note: damageNote || null, damage_note_hi: damageNote || null,
      return_condition: returnCondition.trim() || 'Good',
    }).eq('id', rental.id)
    notify(isHi ? `वापसी दर्ज (${returnCondition})। रिफंड राशि: ₹${refund}` : `Return recorded (${returnCondition}). Refund: ₹${refund}`)
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const issueToolRequest = useCallback(async (req: ToolRequestRecord, condition = 'Good') => {
    await checkoutTool(req.farmerId, req.toolId, req.days, condition)
    await supabase.from('tool_requests').update({ status: 'Issued' }).eq('id', req.id)
    await refreshAll()
  }, [checkoutTool, refreshAll])

  const dismissToolRequest = useCallback(async (reqId: string) => {
    await supabase.from('tool_requests').update({ status: 'Dismissed' }).eq('id', reqId)
    await refreshAll()
  }, [refreshAll])

  const logDieselRefill = useCallback(async (input: {
    machineUnitId: string
    bookingId?: string
    litres: number
    ratePerLitre: number
    note?: string
  }) => {
    const clientRefillId = `RFL-${input.machineUnitId}-${Date.now().toString(36).toUpperCase()}`
    const { data, error } = await supabase.rpc('log_diesel_refill', {
      p_machine_unit_id: input.machineUnitId,
      p_booking_id: input.bookingId ?? null,
      p_litres: input.litres,
      p_rate_per_litre: input.ratePerLitre,
      p_note: input.note ?? null,
      p_client_refill_id: clientRefillId,
    })
    if (error) { notify(error.message, 'error'); return }
    notify(
      data?.deduplicated
        ? (isHi ? 'यह डीजल प्रविष्टि पहले से दर्ज है (डुप्लीकेट नहीं जोड़ा गया)।' : 'Refill already recorded (duplicate ignored).')
        : (isHi ? `डीजल रीफिल दर्ज: ${input.litres}L (₹${data?.totalCost ?? 0})।` : `Diesel refill logged: ${input.litres}L (₹${data?.totalCost ?? 0}).`),
    )
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const simulateMapTick = useCallback(() => {
    setLocations((prev) =>
      prev.map((loc, idx) => {
        const unit = fleetUnits.find((u) => u.id === loc.machineUnitId)
        if (unit?.status === 'Breakdown') return { ...loc, speedKmh: 0, isSimulated: true }
        const angle = (Date.now() / 6000 + idx * 1.1) % (Math.PI * 2)
        return {
          ...loc,
          lat: loc.lat + Math.sin(angle) * 0.0022,
          lng: loc.lng + Math.cos(angle) * 0.0022,
          speedKmh: 7.5 + (idx % 4) * 1.8,
          isSimulated: true,
          updatedAt: new Date().toISOString(),
        }
      }),
    )
  }, [fleetUnits])

  return (
    <AdminContext.Provider
      value={{
        loading, fleetUnits, operators, farmers, fields, bookings, billItems, payments,
        dieselEntries, toolRentals, toolRequests, spareParts, requests, locations, villageDues,
        loanEmis, waitingRatePerHour, groupAgreedRates,
        toast, clearToast: () => setToast(null), refreshAll,
        toggleBreakdown, logService, updateSparePart, advanceSubsidy,
        rainReschedule, dismissRequest, convertRequestToBooking, createServiceRequest,
        createGroupBooking, setGroupAgreedRate, setWaitingRate, toggleLoanEmiPaid, runDailyPaymentReminders,
        sendPaymentReminder, checkoutTool, returnTool, issueToolRequest, dismissToolRequest,
        logDieselRefill,
        simulateMapTick,
      }}
    >
      {children}
    </AdminContext.Provider>
  )
}

export function useAdmin() {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider')
  return ctx
}
