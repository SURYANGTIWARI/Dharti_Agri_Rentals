export type FarmerLang = 'en' | 'hi'

export type DemoRole = 'farmer' | 'operator' | 'staff' | 'owner'

export type SubsidyStatus = 'Pending Docs' | 'Applied' | 'Approved' | 'Disbursed'

export type MachineTypeId =
  | 'tractor-rotavator'
  | 'seed-drill'
  | 'combine-harvester'
  | 'straw-reaper'

export type RateUnit = 'hour' | 'acre' | 'ask'

export type BookingStatus =
  | 'Confirmed'
  | 'Queued'
  | 'In Progress'
  | 'Awaiting Confirmation'
  | 'Completed'

export type PaymentMethod = 'Cash' | 'UPI' | 'After Crop Sale'

export type ToolStatus = 'Active' | 'Returned' | 'Available'

export interface FarmerProfile {
  id: string
  name: string
  nameHi: string
  village: string
  phone: string
  memberSince: string
}

export interface SavedField {
  id: string
  name: string
  village: string
  crop: string
  acres: number
  landmark: string
}

export interface MachineListing {
  id: MachineTypeId
  name: string
  nameHi: string
  shortDesc: string
  shortDescHi: string
  rate: number | null // null => "Ask for rate"
  unit: RateUnit
  image: string
  imageAlt: string
  includesNote?: string
  includesNoteHi?: string
  availableUnitsCount: number
}

export interface FleetUnit {
  id: string
  code: string
  machineTypeId: MachineTypeId
  label: string
  labelHi?: string
  homeVillage: string
  status: 'Operational' | 'Breakdown'
  engineHours: number
  serviceDueHours: number
  dieselCostTotal: number
  maintenanceCostTotal: number
  baseRevenueTotal: number
  utilizationPct: number
  subsidyEligible?: boolean
  purchaseCost?: number
  subsidyRatePct?: number
  subsidyStatus?: SubsidyStatus
}

export interface Operator {
  id: string
  name: string
  nameHi: string
  phone: string
  homeVillage: string
  specializations: MachineTypeId[]
  hourlyPayRate: number
  hoursLogged: number
}

export interface SparePart {
  id: string
  name: string
  nameHi: string
  qty: number
  minQty: number
  unitCost: number
}

export interface ServiceRequest {
  id: string
  channel: 'Call' | 'WhatsApp' | 'Missed Call' | 'Voice Note'
  farmerName: string
  farmerNameHi: string
  phone: string
  village: string
  machineTypeId: MachineTypeId
  crop?: string
  voiceNoteUrl?: string
  acres: number
  preferredDate: string
  slotId: string
  note: string
  noteHi: string
  status: 'Pending' | 'Booked' | 'Dismissed'
  receivedAt: string
  receivedAtHi: string
}

export interface TimeSlotOption {
  id: string
  label: string
  startMin: number // minutes from midnight
  endMin: number
}

export interface OperatorReport {
  startMeter?: number
  endMeter?: number
  hoursWorked: number
  completedAcres: number
  dieselLitres?: number
  dieselCost?: number
  waitingMinutes?: number
  waitingReason?: string
  photoUrl: string
  photoCaption: string
  photoCaptionHi?: string
  reportedAt: string
  reportedAtHi?: string
}

export interface BookingRecord {
  id: string
  farmerId: string
  isOwnBooking: boolean
  farmerLabel: string // masked/demo name for queue transparency
  machineTypeId: MachineTypeId
  machineUnitId: string
  tractorUnitId?: string | null
  operatorId: string
  fieldId: string
  fieldName: string
  village: string
  crop: string
  acres: number
  date: string // YYYY-MM-DD
  slotId: string
  startMin: number
  endMin: number
  status: BookingStatus
  createdAt: string // ISO timestamp — drives strict FCFS fair queue
  estimatedAmount: number | null
  finalAmount: number | null
  farmerConfirmed: boolean
  operatorReport?: OperatorReport
  conflictReason?: string
  conflictReasonHi?: string
  strawReaperSuggested?: boolean
  isGroupBooking?: boolean
  groupSize?: number
  agreedRate?: number
  waitingMinutes?: number
  waitingReason?: string | null
  waitingRatePerHour?: number | null
  waitingCharge?: number
}

export interface LoanEmiRecord {
  id: string
  machineUnitId: string
  lenderName: string
  lenderNameHi: string
  monthlyEmi: number
  remainingMonths: number
  nextDueDate: string
  paidThisMonth: boolean
  isDemo: boolean
}

export interface BillJobItem {
  id: string
  bookingId: string
  date: string
  machineTypeId: MachineTypeId
  fieldName: string
  village: string
  quantity: number
  unit: 'hour' | 'acre'
  rate: number
  amount: number
  paid: boolean
}

export interface PaymentRecord {
  id: string
  date: string
  amount: number
  method: PaymentMethod
  status: 'Paid' | 'Scheduled' | 'Promise Recorded'
  note: string
  noteHi?: string
  smsRef: string
}

export interface ToolCatalogItem {
  id: string
  name: string
  nameHi: string
  category: 'Sprayer' | 'Water Pump'
  dailyRate: number
  deposit: number
  lateFeePerDay: number
  image: string
  imageAlt: string
  inStockCount: number
}

export interface ToolRentalRecord {
  id: string
  toolId: string
  toolName: string
  toolNameHi: string
  dailyRate: number
  deposit: number
  lateFeePerDay: number
  checkoutDate: string
  dueDate: string
  returnedDate?: string
  lateDays: number
  damageDeduction: number
  damageNote?: string
  damageNoteHi?: string
  checkoutCondition?: string
  returnCondition?: string
  status: 'Active' | 'Returned'
}

export interface ToolRequestRecord {
  id: string
  farmerId: string
  farmerName?: string
  toolId: string
  toolName: string
  toolNameHi: string
  days: number
  note?: string
  status: 'Pending' | 'Issued' | 'Dismissed'
  requestedAt: string
}

export interface SmsNotice {
  id: string
  timestamp: string
  timestampHi?: string
  toPhone: string
  message: string
  messageHi?: string
}

export type CropAlertType = 'rain' | 'whitefly' | 'fog' | 'pest' | 'heat' | 'irrigation'

export interface CropAlert {
  id: string
  type: CropAlertType
  severity: 'warning' | 'info'
  title: string
  titleHi: string
  summary: string
  summaryHi: string
  actionHint: string
  actionHintHi: string
  issuedAt: string
  issuedAtHi: string
}
