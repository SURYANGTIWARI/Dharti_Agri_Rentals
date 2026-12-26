import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { TODAY_ISO } from '@/data/farmerDemoData'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/AuthContext'
import type {
  BookingRecord,
  FleetUnit,
  MachineTypeId,
  Operator,
  PaymentMethod,
  ServiceRequest,
  SparePart,
  ToolRentalRecord,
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
  spareParts: SparePart[]
  requests: ServiceRequest[]
  locations: MachineLocationRow[]
  villageDues: { village: string; amount: number }[]
  toast: AdminToast | null
  clearToast: () => void
  refreshAll: () => Promise<void>
  toggleBreakdown: (unit: FleetUnit) => Promise<void>
  logService: (unit: FleetUnit) => Promise<void>
  updateSparePart: (part: SparePart, delta: number) => Promise<void>
  advanceSubsidy: (unit: FleetUnit) => Promise<void>
  rainReschedule: (dateIso: string) => Promise<void>
  dismissRequest: (reqId: string) => Promise<void>
  sendPaymentReminder: (farmer: AdminFarmerRow, dueAmount: number) => Promise<void>
  checkoutTool: (farmerId: string, toolId: string, days: number) => Promise<void>
  returnTool: (rental: ToolRentalRecord, lateDays: number, damageDeduction: number, damageNote: string) => Promise<void>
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
  const [spareParts, setSpareParts] = useState<SparePart[]>([])
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [locations, setLocations] = useState<MachineLocationRow[]>([])
  const [villageDues, setVillageDues] = useState<{ village: string; amount: number }[]>([])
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
      const [flRes, opRes, fmRes, fdRes, bkRes, blRes, pmRes, dsRes, trRes, spRes, rqRes, locRes, vdRes] =
        await Promise.all([
          supabase.from('fleet_units').select('*').order('code'),
          supabase.from('operators').select('*').order('id'),
          supabase.from('farmers').select('*').order('created_at', { ascending: false }),
          supabase.from('fields').select('*').order('id'),
          supabase.from('bookings').select('*').order('booking_date', { ascending: false }).order('created_at', { ascending: false }),
          supabase.from('bill_items').select('*').order('bill_date', { ascending: false }),
          supabase.from('payments').select('*').order('created_at', { ascending: false }),
          supabase.from('diesel_entries').select('*').order('entry_date', { ascending: false }),
          supabase.from('tool_rentals').select('*, farmers(name)').order('created_at', { ascending: false }),
          supabase.from('spare_parts').select('*').order('id'),
          supabase.from('service_requests').select('*').order('received_at', { ascending: false }),
          supabase.from('machine_locations').select('*'),
          supabase.rpc('get_village_dues'),
        ])

      setFleetUnits((flRes.data ?? []).map((u) => ({
        id: u.id, code: u.code, machineTypeId: u.machine_type_id as MachineTypeId,
        label: u.label, labelHi: u.label_hi, homeVillage: u.home_village, status: u.status,
        engineHours: Number(u.engine_hours), serviceDueHours: Number(u.service_due_hours),
        dieselCostTotal: u.diesel_cost_total, maintenanceCostTotal: u.maintenance_cost_total,
        baseRevenueTotal: u.base_revenue_total, utilizationPct: u.utilization_pct,
        subsidyEligible: Boolean(u.subsidy_eligible), purchaseCost: u.purchase_cost ?? undefined,
        subsidyRatePct: u.subsidy_rate_pct ?? undefined, subsidyStatus: u.subsidy_status ?? undefined,
      })))
      setOperators((opRes.data ?? []).map((o) => ({
        id: o.id, name: o.name, nameHi: o.name_hi, phone: o.phone,
        homeVillage: o.home_village, specializations: o.specializations as MachineTypeId[],
        hourlyPayRate: o.hourly_pay_rate, hoursLogged: Number(o.hours_logged),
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
        status: r.status,
      })))
      setSpareParts((spRes.data ?? []).map((p) => ({
        id: p.id, name: p.name, nameHi: p.name_hi, qty: p.qty, minQty: p.min_qty, unitCost: p.unit_cost,
      })))
      setRequests((rqRes.data ?? []).map((r) => ({
        id: r.id, channel: r.channel, farmerName: r.farmer_name, farmerNameHi: r.farmer_name_hi,
        phone: r.phone, village: r.village, machineTypeId: r.machine_type_id as MachineTypeId,
        acres: Number(r.acres), preferredDate: r.preferred_date, slotId: r.slot_id,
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
    const { error } = await supabase.from('fleet_units').update({ status: next }).eq('id', u.id)
    if (error) { notify(error.message, 'error'); return }
    notify(isHi ? `${u.code} स्थिति: ${next}` : `${u.code} marked ${next}`, next === 'Breakdown' ? 'warning' : 'success')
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
    const affected = bookings.filter((b) => b.date === dateIso && b.status === 'Confirmed')
    if (affected.length === 0) {
      notify(isHi ? 'इस दिन कोई पक्की बुकिंग नहीं है।' : 'No confirmed bookings on this date.', 'warning')
      return
    }
    const next = new Date(dateIso)
    next.setDate(next.getDate() + 1)
    const nextIso = next.toISOString().slice(0, 10)
    await Promise.all(affected.map((b) => supabase.from('bookings').update({ booking_date: nextIso }).eq('id', b.id)))
    notify(isHi ? `${affected.length} बुकिंग ${nextIso} पर शिफ्ट की गईं (डेमो SMS)।` : `Moved ${affected.length} booking(s) to ${nextIso} (demo SMS).`, 'warning')
    await refreshAll()
  }, [bookings, isHi, notify, refreshAll])

  const dismissRequest = useCallback(async (reqId: string) => {
    await supabase.from('service_requests').update({ status: 'Dismissed' }).eq('id', reqId)
    await refreshAll()
  }, [refreshAll])

  const sendPaymentReminder = useCallback(async (farmer: AdminFarmerRow, dueAmount: number) => {
    await supabase.from('sms_log').insert({
      id: `SMS-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      farmer_id: farmer.id,
      to_phone: farmer.phone,
      message: `Demo SMS Reminder: Pending rental bill ₹${dueAmount} (No GST). Please pay at your convenience.`,
      message_hi: `डेमो SMS रिमाइंडर: आपका किराया बकाया ₹${dueAmount} है (कोई GST नहीं)। कृपया भुगतान करें।`,
      is_simulated: true,
    })
    notify(isHi ? `${farmer.nameHi} को डेमो SMS रिमाइंडर भेजा गया (₹${dueAmount})।` : `Demo reminder SMS sent to ${farmer.name} (₹${dueAmount}).`)
  }, [isHi, notify])

  const checkoutTool = useCallback(async (farmerId: string, toolId: string, days: number) => {
    const due = new Date()
    due.setDate(due.getDate() + Math.max(1, days))
    const isPump = toolId === 'TOOL-PMP'
    const id = `TRNT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    const { error } = await supabase.from('tool_rentals').insert({
      id, farmer_id: farmerId, tool_id: toolId,
      tool_name: isPump ? 'Portable Water Pump' : 'Battery Sprayer (16L)',
      tool_name_hi: isPump ? 'पानी खींचने का पंप' : 'बैटरी स्प्रेयर (16 लीटर)',
      daily_rate: 300, deposit: 1000, late_fee_per_day: 100,
      checkout_date: TODAY_ISO, due_date: due.toISOString().slice(0, 10),
      late_days: 0, damage_deduction: 0, status: 'Active',
    })
    if (error) { notify(error.message, 'error'); return }
    notify(isHi ? `औजार ${id} जारी किया गया।` : `Tool ${id} checked out.`)
    await refreshAll()
  }, [isHi, notify, refreshAll])

  const returnTool = useCallback(async (rental: ToolRentalRecord, lateDays: number, damageDeduction: number, damageNote: string) => {
    const refund = Math.max(0, rental.deposit - lateDays * rental.lateFeePerDay - damageDeduction)
    await supabase.from('tool_rentals').update({
      status: 'Returned', returned_date: TODAY_ISO, late_days: lateDays,
      damage_deduction: damageDeduction, damage_note: damageNote || null, damage_note_hi: damageNote || null,
    }).eq('id', rental.id)
    notify(isHi ? `वापसी दर्ज। रिफंड राशि: ₹${refund}` : `Return recorded. Refund: ₹${refund}`)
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
        dieselEntries, toolRentals, spareParts, requests, locations, villageDues,
        toast, clearToast: () => setToast(null), refreshAll,
        toggleBreakdown, logService, updateSparePart, advanceSubsidy,
        rainReschedule, dismissRequest, sendPaymentReminder, checkoutTool, returnTool,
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
