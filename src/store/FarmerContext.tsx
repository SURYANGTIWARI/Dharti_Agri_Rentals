import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { MACHINE_LISTINGS, TODAY_ISO, getSeasonalAlerts } from '@/data/farmerDemoData'
import { farmerText } from '@/lib/farmerTranslations'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/AuthContext'
import type {
  BillJobItem,
  BookingRecord,
  CropAlert,
  FarmerLang,
  FarmerProfile,
  MachineTypeId,
  PaymentMethod,
  PaymentRecord,
  SavedField,
  SmsNotice,
  ToolRentalRecord,
} from '@/types/farmer'

export interface LiveQueueItem {
  id: string
  isOwnBooking: boolean
  farmerLabel: string
  machineTypeId: MachineTypeId
  village: string
  date: string
  slotId: string
  position: number
}

export interface FleetSummaryItem {
  machineTypeId: MachineTypeId
  operationalCount: number
  totalCount: number
}

interface ToastState {
  id: string
  text: string
  textHi: string
  tone: 'success' | 'warning' | 'info'
}

const LOCATION_KEY = 'dharti-farmer-location-v1'

function loadLocationPref(): {
  selectedVillage: string | null
  locationSource: 'auto' | 'manual' | null
  locationModalDismissed: boolean
} {
  try {
    const raw = localStorage.getItem(LOCATION_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // ignore
  }
  return { selectedVillage: null, locationSource: null, locationModalDismissed: false }
}

export interface BookingOrderItem {
  machineTypeId: MachineTypeId
  quantity: number
}

export interface BatchAvailabilityResult {
  isPast?: boolean
  allAvailable: boolean
  confirmedCount: number
  queuedCount: number
  travelMinutes: number
  reason?: string
  reasonHi?: string
  items: {
    machineTypeId: MachineTypeId
    requested: number
    available: number
    queued: number
  }[]
}

export interface BatchBookingItemResult {
  id: string
  machineTypeId: MachineTypeId
  status: 'Confirmed' | 'Queued'
  machineUnitId: string
  tractorUnitId?: string | null
  operatorId: string
  wasQueued: boolean
  queuePosition?: number | null
  estimatedAmount: number | null
  conflictReason?: string | null
  conflictReasonHi?: string | null
}

export interface BatchBookingResult {
  ok: boolean
  bookings: BatchBookingItemResult[]
  confirmedCount: number
  queuedCount: number
  totalEstimate: number | null
  hasAskForRate: boolean
  showStrawReaperSuggestion: boolean
}

export interface SlotCapacityResult {
  isPast: boolean
  capacity: Record<MachineTypeId, { free: number; total: number }>
}

interface FarmerContextValue {
  lang: FarmerLang
  setLang: (lang: FarmerLang) => void
  t: (typeof farmerText)['en']
  farmer: FarmerProfile
  selectedVillage: string
  locationSource: 'auto' | 'manual' | null
  locationModalOpen: boolean
  setLocationModalOpen: (open: boolean) => void
  chooseVillage: (village: string, source: 'auto' | 'manual') => void
  dismissLocationModal: () => void
  fields: SavedField[]
  ownBookings: BookingRecord[]
  queuePositions: Record<string, number>
  liveQueue: LiveQueueItem[]
  billItems: BillJobItem[]
  payments: PaymentRecord[]
  toolRentals: ToolRentalRecord[]
  fleetSummary: FleetSummaryItem[]
  alerts: CropAlert[]
  smsLog: SmsNotice[]
  loadingData: boolean
  toast: ToastState | null
  clearToast: () => void
  totalDue: number
  totalBilled: number
  totalPaid: number
  preselectedMachine: MachineTypeId | null
  setPreselectedMachine: (id: MachineTypeId | null) => void
  refreshFarmerState: () => Promise<void>
  checkSlot: (input: {
    machineTypeId: MachineTypeId
    village: string
    date: string
    slotId: string
  }) => Promise<{
    available: boolean
    assignedMachineId: string
    assignedTractorId?: string | null
    assignedOperatorId: string
    travelMinutes: number
    reason?: string
    reasonHi?: string
  }>
  checkOrderAvailability: (input: {
    items: BookingOrderItem[]
    village: string
    date: string
    slotId: string
  }) => Promise<BatchAvailabilityResult>
  getSlotCapacity: (input: {
    items: BookingOrderItem[]
    village: string
    date: string
    slotId: string
  }) => Promise<SlotCapacityResult>
  addField: (field: Omit<SavedField, 'id'>) => Promise<SavedField>
  createBooking: (input: {
    machineTypeId: MachineTypeId
    fieldId: string
    date: string
    slotId: string
    joinWaitlist?: boolean
  }) => Promise<{ booking: BookingRecord; wasQueued: boolean; showStrawReaperSuggestion: boolean }>
  createBookingBatch: (input: {
    items: BookingOrderItem[]
    fieldId: string
    date: string
    slotId: string
  }) => Promise<BatchBookingResult>
  requestRateSms: (machineTypeId: MachineTypeId) => Promise<void>
  confirmOperatorWork: (bookingId: string) => Promise<void>
  recordPayment: (method: PaymentMethod) => Promise<void>
  rentTool: (toolId: string, toolName: string, toolNameHi: string, days: number) => Promise<void>
}

const FarmerContext = createContext<FarmerContextValue | null>(null)

export function FarmerProvider({ children }: { children: ReactNode }) {
  const { user, lang, setLang } = useAuth()
  const [locPref, setLocPref] = useState(loadLocationPref)
  const [locationModalOpen, setLocationModalOpen] = useState(
    () => !locPref.selectedVillage && !locPref.locationModalDismissed,
  )
  const [fields, setFields] = useState<SavedField[]>([])
  const [ownBookings, setOwnBookings] = useState<BookingRecord[]>([])
  const [queuePositions, setQueuePositions] = useState<Record<string, number>>({})
  const [liveQueue, setLiveQueue] = useState<LiveQueueItem[]>([])
  const [billItems, setBillItems] = useState<BillJobItem[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [toolRentals, setToolRentals] = useState<ToolRentalRecord[]>([])
  const [smsLog, setSmsLog] = useState<SmsNotice[]>([])
  const [fleetSummary, setFleetSummary] = useState<FleetSummaryItem[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [preselectedMachine, setPreselectedMachine] = useState<MachineTypeId | null>(null)

  const showToast = useCallback((text: string, textHi: string, tone: ToastState['tone'] = 'success') => {
    setToast({ id: `${Date.now()}`, text, textHi, tone })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    try {
      localStorage.setItem(LOCATION_KEY, JSON.stringify(locPref))
    } catch {
      // ignore
    }
  }, [locPref])

  const refreshFarmerState = useCallback(async () => {
    if (!user || user.role !== 'farmer' || !user.farmerId) return
    try {
      const [fRes, bRes, qRes, blRes, pRes, tRes, sRes, flRes] = await Promise.all([
        supabase.from('fields').select('id, name, village, crop, acres, landmark').order('created_at', { ascending: true }),
        supabase
          .from('bookings')
          .select('*, operator_reports(*)')
          .order('booking_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.rpc('get_fair_queue'),
        supabase.from('bill_items').select('*').order('bill_date', { ascending: false }),
        supabase.from('payments').select('*').order('created_at', { ascending: false }),
        supabase.from('tool_rentals').select('*').order('created_at', { ascending: false }),
        supabase.from('sms_log').select('*').order('sent_at', { ascending: false }).limit(10),
        supabase.from('fleet_units').select('machine_type_id, status'),
      ])

      setFields((fRes.data ?? []).map((x) => ({
        id: x.id, name: x.name, village: x.village, crop: x.crop, acres: Number(x.acres), landmark: x.landmark,
      })))

      const mappedBookings: BookingRecord[] = (bRes.data ?? []).map((b) => {
        const rep = Array.isArray(b.operator_reports) ? b.operator_reports[0] : b.operator_reports
        return {
          id: b.id,
          farmerId: b.farmer_id,
          isOwnBooking: true,
          farmerLabel: b.farmer_label,
          machineTypeId: b.machine_type_id as MachineTypeId,
          machineUnitId: b.machine_unit_id,
          tractorUnitId: b.tractor_unit_id ?? null,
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
          conflictReason: b.conflict_reason ?? undefined,
          conflictReasonHi: b.conflict_reason_hi ?? undefined,
          strawReaperSuggested: Boolean(b.straw_reaper_suggested),
          waitingMinutes: Number(b.waiting_minutes ?? 0),
          waitingReason: b.waiting_reason ?? null,
          waitingRatePerHour: b.waiting_rate_per_hour ?? null,
          waitingCharge: Number(b.waiting_charge ?? 0),
          operatorReport: rep
            ? {
                startMeter: Number(rep.start_meter),
                endMeter: Number(rep.end_meter),
                hoursWorked: Number(rep.hours_worked),
                completedAcres: Number(rep.completed_acres),
                waitingMinutes: Number(rep.waiting_minutes ?? 0),
                waitingReason: rep.waiting_reason ?? undefined,
                photoUrl: rep.photo_url,
                photoCaption: rep.photo_caption,
                photoCaptionHi: rep.photo_caption_hi ?? undefined,
                reportedAt: new Date(rep.reported_at).toLocaleString('en-IN'),
                reportedAtHi: new Date(rep.reported_at).toLocaleString('hi-IN'),
              }
            : undefined,
        }
      })
      setOwnBookings(mappedBookings)

      const qList: LiveQueueItem[] = (qRes.data ?? []).map((q: {
        id: string; is_own_booking: boolean; machine_type_id: MachineTypeId; village: string; booking_date: string; slot_id: string; queue_position: number
      }) => ({
        id: q.id,
        isOwnBooking: Boolean(q.is_own_booking),
        farmerLabel: q.is_own_booking ? (user.name ?? 'You') : 'Farmer in queue',
        machineTypeId: q.machine_type_id,
        village: q.village,
        date: q.booking_date,
        slotId: q.slot_id,
        position: Number(q.queue_position),
      }))
      setLiveQueue(qList)
      const qMap: Record<string, number> = {}
      qList.forEach((item) => { qMap[item.id] = item.position })
      setQueuePositions(qMap)

      setBillItems((blRes.data ?? []).map((i) => ({
        id: i.id,
        bookingId: i.booking_id ?? '',
        date: i.bill_date,
        machineTypeId: i.machine_type_id as MachineTypeId,
        fieldName: i.field_name,
        village: i.village,
        quantity: Number(i.quantity),
        unit: i.unit as 'hour' | 'acre',
        rate: Number(i.rate),
        amount: Number(i.amount),
        paid: Boolean(i.paid),
      })))

      setPayments((pRes.data ?? []).map((p) => ({
        id: p.id,
        date: p.payment_date,
        amount: Number(p.amount),
        method: p.method as PaymentMethod,
        status: p.status,
        note: p.note,
        noteHi: p.note_hi ?? undefined,
        smsRef: p.sms_ref,
      })))

      setToolRentals((tRes.data ?? []).map((r) => ({
        id: r.id,
        toolId: r.tool_id,
        toolName: r.tool_name,
        toolNameHi: r.tool_name_hi,
        dailyRate: r.daily_rate,
        deposit: r.deposit,
        lateFeePerDay: r.late_fee_per_day,
        checkoutDate: r.checkout_date,
        dueDate: r.due_date,
        returnedDate: r.returned_date ?? undefined,
        lateDays: r.late_days,
        damageDeduction: r.damage_deduction,
        damageNote: r.damage_note ?? undefined,
        damageNoteHi: r.damage_note_hi ?? undefined,
        status: r.status,
      })))

      setSmsLog((sRes.data ?? []).map((s) => ({
        id: s.id,
        timestamp: new Date(s.sent_at).toLocaleString('en-IN'),
        timestampHi: new Date(s.sent_at).toLocaleString('hi-IN'),
        toPhone: s.to_phone,
        message: s.message,
        messageHi: s.message_hi ?? undefined,
      })))

      const fleetRows = flRes.data ?? []
      const types: MachineTypeId[] = ['tractor-rotavator', 'seed-drill', 'combine-harvester', 'straw-reaper']
      setFleetSummary(types.map((typeId) => ({
        machineTypeId: typeId,
        totalCount: fleetRows.filter((u) => u.machine_type_id === typeId).length,
        operationalCount: fleetRows.filter((u) => u.machine_type_id === typeId && u.status === 'Operational').length,
      })))
    } catch (err) {
      console.error('Supabase farmer load failed:', err)
    } finally {
      setLoadingData(false)
    }
  }, [user])

  useEffect(() => {
    void refreshFarmerState()
    const timer = window.setInterval(() => void refreshFarmerState(), 10000)
    const onFocus = () => void refreshFarmerState()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [refreshFarmerState])

  const chooseVillage = useCallback((village: string, source: 'auto' | 'manual') => {
    setLocPref({ selectedVillage: village, locationSource: source, locationModalDismissed: true })
    setLocationModalOpen(false)
  }, [])

  const dismissLocationModal = useCallback(() => {
    setLocPref((prev) => ({
      selectedVillage: prev.selectedVillage ?? user?.village ?? 'Sanwer',
      locationSource: prev.locationSource,
      locationModalDismissed: true,
    }))
    setLocationModalOpen(false)
  }, [user?.village])

  const checkSlot = useCallback<FarmerContextValue['checkSlot']>(async (input) => {
    const { data, error } = await supabase.rpc('check_slot_smart', {
      p_machine_type_id: input.machineTypeId,
      p_village: input.village,
      p_booking_date: input.date,
      p_slot_id: input.slotId,
    })
    if (error) throw error
    return data
  }, [])

  const checkOrderAvailability = useCallback<FarmerContextValue['checkOrderAvailability']>(async (input) => {
    const { data, error } = await supabase.rpc('check_order_availability', {
      p_items: input.items,
      p_village: input.village,
      p_booking_date: input.date,
      p_slot_id: input.slotId,
    })
    if (error) throw error
    return data
  }, [])

  const getSlotCapacity = useCallback<FarmerContextValue['getSlotCapacity']>(async (input) => {
    const { data, error } = await supabase.rpc('get_slot_capacity', {
      p_items: input.items,
      p_village: input.village,
      p_booking_date: input.date,
      p_slot_id: input.slotId,
    })
    if (error) throw error
    return data as SlotCapacityResult
  }, [])

  const addField = useCallback<FarmerContextValue['addField']>(async (input) => {
    if (!user?.farmerId) throw new Error('Farmer profile not linked.')
    const id = `FLD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
    const { error } = await supabase.from('fields').insert({
      id,
      farmer_id: user.farmerId,
      name: input.name,
      village: input.village,
      crop: input.crop,
      acres: input.acres,
      landmark: input.landmark,
    })
    if (error) throw error
    await refreshFarmerState()
    showToast(
      `Saved field "${input.name}" (${input.acres} acres).`,
      `खेत "${input.name}" सेव हुआ (${input.acres} एकड़)।`,
      'success',
    )
    return { id, ...input }
  }, [user?.farmerId, refreshFarmerState, showToast])

  const createBooking = useCallback<FarmerContextValue['createBooking']>(async (input) => {
    const { data, error } = await supabase.rpc('create_booking_smart', {
      p_machine_type_id: input.machineTypeId,
      p_field_id: input.fieldId,
      p_booking_date: input.date,
      p_slot_id: input.slotId,
      p_join_waitlist: Boolean(input.joinWaitlist),
    })
    if (error) throw error
    await refreshFarmerState()
    const listing = MACHINE_LISTINGS.find((m) => m.id === input.machineTypeId)
    showToast(
      data.wasQueued
        ? `Demo SMS: ${data.id} joined the fair queue (${listing?.name ?? ''}).`
        : `Demo SMS: Booking ${data.id} confirmed (${data.machineUnitId}).`,
      data.wasQueued
        ? `डेमो SMS: ${data.id} निष्पक्ष कतार में जुड़ गया (${listing?.nameHi ?? ''})।`
        : `डेमो SMS: बुकिंग ${data.id} पक्की हुई (${data.machineUnitId})।`,
      data.wasQueued ? 'warning' : 'success',
    )
    return {
      booking: {
        id: data.id,
        farmerId: user?.farmerId ?? '',
        isOwnBooking: true,
        farmerLabel: user?.name ?? '',
        machineTypeId: input.machineTypeId,
        machineUnitId: data.machineUnitId,
        operatorId: data.operatorId,
        fieldId: input.fieldId,
        fieldName: '',
        village: '',
        crop: '',
        acres: 0,
        date: input.date,
        slotId: input.slotId,
        startMin: 0,
        endMin: 0,
        status: data.status,
        createdAt: new Date().toISOString(),
        estimatedAmount: null,
        finalAmount: null,
        farmerConfirmed: false,
      },
      wasQueued: Boolean(data.wasQueued),
      showStrawReaperSuggestion: Boolean(data.showStrawReaperSuggestion),
    }
  }, [refreshFarmerState, showToast, user?.farmerId, user?.name])

  const createBookingBatch = useCallback<FarmerContextValue['createBookingBatch']>(async (input) => {
    const { data, error } = await supabase.rpc('create_booking_batch', {
      p_items: input.items,
      p_field_id: input.fieldId,
      p_booking_date: input.date,
      p_slot_id: input.slotId,
    })
    if (error) throw error
    await refreshFarmerState()
    const confirmed = Number(data.confirmedCount ?? 0)
    const queued = Number(data.queuedCount ?? 0)
    showToast(
      queued > 0
        ? `Demo SMS: ${confirmed} booking(s) confirmed, ${queued} queued in the fair queue.`
        : `Demo SMS: ${confirmed} booking(s) confirmed.`,
      queued > 0
        ? `डेमो SMS: ${confirmed} बुकिंग पक्की, ${queued} निष्पक्ष कतार में।`
        : `डेमो SMS: ${confirmed} बुकिंग पक्की हो गईं।`,
      queued > 0 ? 'warning' : 'success',
    )
    return data as BatchBookingResult
  }, [refreshFarmerState, showToast])

  const requestRateSms = useCallback(async (machineTypeId: MachineTypeId) => {
    const listing = MACHINE_LISTINGS.find((m) => m.id === machineTypeId)
    showToast(
      `Demo SMS: Rate request sent for ${listing?.name ?? 'machine'}. Manager will call you.`,
      `डेमो SMS: ${listing?.nameHi ?? 'मशीन'} का किराया अनुरोध भेज दिया गया।`,
      'info',
    )
  }, [showToast])

  const confirmOperatorWork = useCallback(async (bookingId: string) => {
    const { data, error } = await supabase.rpc('confirm_booking_work', { p_booking_id: bookingId })
    if (error) throw error
    await refreshFarmerState()
    showToast(
      `Demo SMS: ${bookingId} confirmed. Added ₹${data.amount} to your bill (No GST).`,
      `डेमो SMS: ${bookingId} की पुष्टि हुई। ₹${data.amount} बिल में जुड़ गया (कोई GST नहीं)।`,
      'success',
    )
  }, [refreshFarmerState, showToast])

  const recordPayment = useCallback(async (method: PaymentMethod) => {
    const { data, error } = await supabase.rpc('record_farmer_payment', { p_method: method })
    if (error) throw error
    await refreshFarmerState()
    showToast(
      `Demo SMS (${data.smsRef}): ${method} payment of ₹${data.amount} recorded (simulated).`,
      `डेमो SMS (${data.smsRef}): ₹${data.amount} का भुगतान दर्ज हुआ (डेमो)।`,
      'success',
    )
  }, [refreshFarmerState, showToast])

  const rentTool = useCallback<FarmerContextValue['rentTool']>(async (toolId, toolName, toolNameHi, days) => {
    const { data, error } = await supabase.rpc('request_tool_rental', {
      p_tool_id: toolId,
      p_days: days,
      p_note: null,
    })
    if (error) {
      showToast(error.message, error.message, 'warning')
      return
    }
    await refreshFarmerState()
    showToast(
      `Demo SMS: Tool request ${data.id} sent for ${toolName} (${days}d · ₹${days * 300} + ₹1,000 refundable deposit). Staff will issue it.`,
      `डेमो SMS: ${toolNameHi} (${days} दिन · ₹${days * 300} + ₹1,000 वापसी योग्य जमा) का अनुरोध ${data.id} स्टाफ को भेज दिया गया।`,
      'success',
    )
  }, [refreshFarmerState, showToast])

  const totalBilled = useMemo(() => billItems.reduce((sum, i) => sum + i.amount, 0), [billItems])
  const totalPaid = useMemo(() => billItems.filter((i) => i.paid).reduce((sum, i) => sum + i.amount, 0), [billItems])
  const totalDue = Math.max(0, totalBilled - totalPaid)

  const farmer: FarmerProfile = {
    id: user?.farmerId ?? 'FRM',
    name: user?.name ?? 'Farmer',
    nameHi: user?.nameHi ?? 'किसान',
    village: locPref.selectedVillage ?? user?.village ?? 'Sanwer',
    phone: user?.phone ?? '',
    memberSince: user?.createdAt ?? TODAY_ISO,
  }

  return (
    <FarmerContext.Provider
      value={{
        lang, setLang, t: farmerText[lang], farmer,
        selectedVillage: locPref.selectedVillage ?? user?.village ?? 'Sanwer',
        locationSource: locPref.locationSource,
        locationModalOpen, setLocationModalOpen, chooseVillage, dismissLocationModal,
        fields, ownBookings, queuePositions, liveQueue, billItems, payments, toolRentals,
        fleetSummary, alerts: getSeasonalAlerts(TODAY_ISO), smsLog, loadingData,
        toast, clearToast: () => setToast(null),
        totalDue, totalBilled, totalPaid,
        preselectedMachine, setPreselectedMachine,
        refreshFarmerState, checkSlot, checkOrderAvailability, getSlotCapacity, addField, createBooking, createBookingBatch,
        requestRateSms, confirmOperatorWork, recordPayment, rentTool,
      }}
    >
      {children}
    </FarmerContext.Provider>
  )
}

export function useFarmer() {
  const ctx = useContext(FarmerContext)
  if (!ctx) throw new Error('useFarmer must be used inside FarmerProvider')
  return ctx
}
