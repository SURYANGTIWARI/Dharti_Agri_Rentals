import { getSeasonForDate } from '@/lib/scheduling'
import type {
  BillJobItem,
  BookingRecord,
  CropAlert,
  FarmerProfile,
  FleetUnit,
  MachineListing,
  Operator,
  PaymentRecord,
  ServiceRequest,
  SmsNotice,
  SparePart,
  ToolCatalogItem,
  ToolRentalRecord,
} from '@/types/farmer'

export const DEMO_SUPPORT_PHONE = '+918133042707'

export const DEMO_FARMER: FarmerProfile = {
  id: 'FRM-DEMO-01',
  name: 'Ramesh Patidar',
  nameHi: 'रमेश पाटीदार',
  village: 'Sanwer',
  phone: '+91 98261 44210',
  memberSince: '2024-06-15',
}

export const INITIAL_SAVED_FIELDS = [
  {
    id: 'FLD-01',
    name: 'East Canal Plot',
    village: 'Sanwer',
    crop: 'Wheat',
    acres: 4.5,
    landmark: 'Near Kshipra canal bridge',
  },
  {
    id: 'FLD-02',
    name: 'Borewell Field',
    village: 'Hatod',
    crop: 'Soybean',
    acres: 3.0,
    landmark: 'Behind Hanuman temple road',
  },
]

export const MACHINE_LISTINGS: MachineListing[] = [
  {
    id: 'tractor-rotavator',
    name: 'Tractor + Rotavator',
    nameHi: 'ट्रैक्टर + रोटावेटर',
    shortDesc: 'Heavy field preparation and deep soil mixing with trained operator and diesel included.',
    shortDescHi: 'ऑपरेटर और डीजल सहित खेत की जुताई और रोटावेटर तैयार करना।',
    rate: 1000,
    unit: 'hour',
    image: '/equipment/tractor-rotavator.jpg',
    imageAlt: 'Indian tractor pulling rotavator in a green farm field',
    includesNote: 'Includes operator & diesel',
    includesNoteHi: 'ऑपरेटर और डीजल शामिल',
    availableUnitsCount: 3,
  },
  {
    id: 'seed-drill',
    name: 'Seed Drill',
    nameHi: 'सीड ड्रिल',
    shortDesc: 'Accurate, even row sowing for wheat, soybean and chana crops across Malwa fields.',
    shortDescHi: 'गेहूँ, सोयाबीन और चने की सटीक व एक समान बुवाई के लिए।',
    rate: 900,
    unit: 'acre',
    image: '/equipment/seed-drill.jpg',
    imageAlt: 'Tractor operating multi-row seed drill in Indian field',
    includesNote: 'With operator',
    includesNoteHi: 'ऑपरेटर सहित',
    availableUnitsCount: 2,
  },
  {
    id: 'combine-harvester',
    name: 'Combine Harvester',
    nameHi: 'कंबाइन हार्वेस्टर',
    shortDesc: 'Fast wheat and soybean harvesting so you finish before weather changes.',
    shortDescHi: 'मौसम बिगड़ने से पहले तेज़ गेहूँ और सोयाबीन कटाई।',
    rate: 2000,
    unit: 'acre',
    image: '/equipment/combine-harvester.jpg',
    imageAlt: 'Combine harvester cutting golden wheat in Indian field',
    includesNote: 'With operator',
    includesNoteHi: 'ऑपरेटर सहित',
    availableUnitsCount: 1,
  },
  {
    id: 'straw-reaper',
    name: 'Straw Reaper',
    nameHi: 'स्ट्रॉ रीपर (भूसा मशीन)',
    shortDesc: 'Collect clean wheat straw (bhusa) right after combine harvesting.',
    shortDescHi: 'कंबाइन कटाई के बाद साफ़ गेहूँ का भूसा बनाने के लिए।',
    rate: null,
    unit: 'ask',
    image: '/equipment/straw-reaper.jpg',
    imageAlt: 'Tractor pulling straw reaper in a harvested golden wheat field',
    includesNote: 'Call or SMS for seasonal rate',
    includesNoteHi: 'किराये के लिए कॉल या SMS करें',
    availableUnitsCount: 1,
  },
]

// Compact fleet subset with live hours, running costs & 40% harvester subsidy metadata
export const FLEET_UNITS: FleetUnit[] = [
  {
    id: 'TR-1',
    code: 'DR-T01',
    machineTypeId: 'tractor-rotavator',
    label: 'Tractor + Rotavator #1',
    labelHi: 'ट्रैक्टर + रोटावेटर #1',
    homeVillage: 'Sanwer',
    status: 'Operational',
    engineHours: 718,
    serviceDueHours: 750,
    dieselCostTotal: 22400,
    maintenanceCostTotal: 6800,
    baseRevenueTotal: 68500,
    utilizationPct: 78,
  },
  {
    id: 'SD-1',
    code: 'DR-S01',
    machineTypeId: 'seed-drill',
    label: 'Seed Drill #1',
    labelHi: 'सीड ड्रिल #1',
    homeVillage: 'Hatod',
    status: 'Operational',
    engineHours: 412,
    serviceDueHours: 500,
    dieselCostTotal: 9600,
    maintenanceCostTotal: 3400,
    baseRevenueTotal: 42300,
    utilizationPct: 64,
  },
  {
    id: 'CH-1',
    code: 'DR-H01',
    machineTypeId: 'combine-harvester',
    label: 'Combine Harvester #1',
    labelHi: 'कंबाइन हार्वेस्टर #1',
    homeVillage: 'Depalpur',
    status: 'Operational',
    engineHours: 238,
    serviceDueHours: 250,
    dieselCostTotal: 31500,
    maintenanceCostTotal: 14200,
    baseRevenueTotal: 118000,
    utilizationPct: 82,
    subsidyEligible: true,
    purchaseCost: 2200000,
    subsidyRatePct: 40,
    subsidyStatus: 'Applied',
  },
  {
    id: 'SR-1',
    code: 'DR-R01',
    machineTypeId: 'straw-reaper',
    label: 'Straw Reaper #1',
    labelHi: 'स्ट्रॉ रीपर #1',
    homeVillage: 'Sanwer',
    status: 'Operational',
    engineHours: 164,
    serviceDueHours: 250,
    dieselCostTotal: 7400,
    maintenanceCostTotal: 2900,
    baseRevenueTotal: 28000,
    utilizationPct: 49,
  },
]

export const OPERATORS: Operator[] = [
  {
    id: 'OP-1',
    name: 'Sanjay Bhilala',
    nameHi: 'संजय भिलाला',
    phone: '+91 98261 90101',
    homeVillage: 'Sanwer',
    specializations: ['tractor-rotavator', 'seed-drill'],
    hourlyPayRate: 180,
    hoursLogged: 42,
  },
  {
    id: 'OP-2',
    name: 'Mukesh Yadav',
    nameHi: 'मुकेश यादव',
    phone: '+91 98261 90102',
    homeVillage: 'Depalpur',
    specializations: ['combine-harvester', 'straw-reaper'],
    hourlyPayRate: 220,
    hoursLogged: 36,
  },
]

export const INITIAL_SPARE_PARTS: SparePart[] = [
  { id: 'PRT-1', name: 'Engine Oil Filter', nameHi: 'इंजन ऑयल फ़िल्टर', qty: 2, minQty: 4, unitCost: 480 },
  { id: 'PRT-2', name: 'Rotavator Blade Set', nameHi: 'रोटावेटर ब्लेड सेट', qty: 6, minQty: 4, unitCost: 1450 },
  { id: 'PRT-3', name: 'Combine Drive Belt', nameHi: 'कंबाइन ड्राइव बेल्ट', qty: 1, minQty: 2, unitCost: 2650 },
  { id: 'PRT-4', name: 'Sprayer Nozzle Kit', nameHi: 'स्प्रेयर नोज़ल किट', qty: 9, minQty: 5, unitCost: 180 },
  { id: 'PRT-5', name: 'Hydraulic Hose (2m)', nameHi: 'हाइड्रोलिक होज़ (2 मी)', qty: 2, minQty: 3, unitCost: 920 },
]

// Regional village dues baseline (Farmer's unpaid bill items dynamically add on top)
export const BASE_VILLAGE_DUES: Record<string, number> = {
  Sanwer: 8400,
  Depalpur: 14200,
  Hatod: 5900,
  Kampel: 4300,
  Betma: 3200,
  Rau: 1800,
}

// Demo date helpers relative to today so bookings always look current
const today = new Date()
const addDaysISO = (days: number) => {
  const d = new Date(today)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export const TODAY_ISO = addDaysISO(0)
export const TOMORROW_ISO = addDaysISO(1)
export const NEXT_DAY_ISO = addDaysISO(2)
export const YESTERDAY_ISO = addDaysISO(-1)
export const FIVE_DAYS_AGO_ISO = addDaysISO(-5)
export const TWO_DAYS_AGO_ISO = addDaysISO(-2)

export const INITIAL_BOOKINGS: BookingRecord[] = [
  // Other farmer already holds Tractor #1 + Operator #1 tomorrow morning in Depalpur
  // -> Trying to book Tractor + Rotavator tomorrow morning in Sanwer triggers travel-time conflict!
  {
    id: 'BK-201',
    farmerId: 'OTHER-1',
    isOwnBooking: false,
    farmerLabel: 'S. Patidar (Depalpur)',
    machineTypeId: 'tractor-rotavator',
    machineUnitId: 'TR-1',
    operatorId: 'OP-1',
    fieldId: 'EXT-1',
    fieldName: 'West Road Plot',
    village: 'Depalpur',
    crop: 'Wheat',
    acres: 5,
    date: TOMORROW_ISO,
    slotId: 'morning',
    startMin: 390,
    endMin: 630,
    status: 'Confirmed',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    estimatedAmount: 4000,
    finalAmount: null,
    farmerConfirmed: false,
  },
  // Another farmer queued BEFORE our farmer -> visible FCFS position #1
  {
    id: 'BK-202',
    farmerId: 'OTHER-2',
    isOwnBooking: false,
    farmerLabel: 'K. Verma (Hatod)',
    machineTypeId: 'tractor-rotavator',
    machineUnitId: 'TR-1',
    operatorId: 'OP-1',
    fieldId: 'EXT-2',
    fieldName: 'Panchayat Plot',
    village: 'Hatod',
    crop: 'Garlic',
    acres: 2.5,
    date: TOMORROW_ISO,
    slotId: 'morning',
    startMin: 390,
    endMin: 630,
    status: 'Queued',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    estimatedAmount: 3000,
    finalAmount: null,
    farmerConfirmed: false,
  },
  // Own upcoming booking
  {
    id: 'BK-203',
    farmerId: DEMO_FARMER.id,
    isOwnBooking: true,
    farmerLabel: DEMO_FARMER.name,
    machineTypeId: 'seed-drill',
    machineUnitId: 'SD-1',
    operatorId: 'OP-1',
    fieldId: 'FLD-02',
    fieldName: 'Borewell Field',
    village: 'Hatod',
    crop: 'Soybean',
    acres: 3.0,
    date: NEXT_DAY_ISO,
    slotId: 'midday',
    startMin: 660,
    endMin: 900,
    status: 'Confirmed',
    createdAt: new Date(Date.now() - 43200000).toISOString(),
    estimatedAmount: 2700,
    finalAmount: null,
    farmerConfirmed: false,
  },
  // Own job awaiting farmer confirmation of operator hours, area & field photo!
  {
    id: 'BK-204',
    farmerId: DEMO_FARMER.id,
    isOwnBooking: true,
    farmerLabel: DEMO_FARMER.name,
    machineTypeId: 'tractor-rotavator',
    machineUnitId: 'TR-1',
    operatorId: 'OP-1',
    fieldId: 'FLD-01',
    fieldName: 'East Canal Plot',
    village: 'Sanwer',
    crop: 'Wheat',
    acres: 4.5,
    date: YESTERDAY_ISO,
    slotId: 'morning',
    startMin: 390,
    endMin: 630,
    status: 'Awaiting Confirmation',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    estimatedAmount: 3500,
    finalAmount: 3500,
    farmerConfirmed: false,
    operatorReport: {
      startMeter: 714.5,
      endMeter: 718.0,
      hoursWorked: 3.5,
      completedAcres: 4.5,
      dieselLitres: 14,
      dieselCost: 1330,
      photoUrl: '/equipment/tractor-rotavator.jpg',
      photoCaption: 'East Canal Plot — rotavator pass finished cleanly',
      photoCaptionHi: 'पूर्वी नहर खेत — रोटावेटर का काम साफ़ पूरा हुआ',
      reportedAt: 'Yesterday, 10:15 AM',
      reportedAtHi: 'कल, सुबह 10:15 बजे',
    },
  },
]

export const INITIAL_BILL_ITEMS: BillJobItem[] = [
  {
    id: 'BILL-01',
    bookingId: 'BK-198',
    date: FIVE_DAYS_AGO_ISO,
    machineTypeId: 'seed-drill',
    fieldName: 'East Canal Plot',
    village: 'Sanwer',
    quantity: 4.5,
    unit: 'acre',
    rate: 900,
    amount: 4050,
    paid: true,
  },
  {
    id: 'BILL-02',
    bookingId: 'BK-199',
    date: TWO_DAYS_AGO_ISO,
    machineTypeId: 'tractor-rotavator',
    fieldName: 'Borewell Field',
    village: 'Hatod',
    quantity: 2.5,
    unit: 'hour',
    rate: 1000,
    amount: 2500,
    paid: false,
  },
]

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: 'PAY-901',
    date: FIVE_DAYS_AGO_ISO,
    amount: 4050,
    method: 'UPI',
    status: 'Paid',
    note: 'Seed Drill — East Canal Plot (4.5 acres)',
    noteHi: 'सीड ड्रिल — पूर्वी नहर खेत (4.5 एकड़)',
    smsRef: 'SMS-DEMO-401',
  },
]

export const TOOL_CATALOG: ToolCatalogItem[] = [
  {
    id: 'TOOL-SPR',
    name: 'Battery Sprayer (16L)',
    nameHi: 'बैटरी स्प्रेयर (16 लीटर)',
    category: 'Sprayer',
    dailyRate: 300,
    deposit: 1000,
    lateFeePerDay: 100,
    image: '/equipment/battery-sprayer.jpg',
    imageAlt: 'Blue and yellow 16-liter battery knapsack sprayer beside a green wheat field',
    inStockCount: 6,
  },
  {
    id: 'TOOL-PMP',
    name: 'Portable Water Pump',
    nameHi: 'पानी खींचने का पंप',
    category: 'Water Pump',
    dailyRate: 300,
    deposit: 1000,
    lateFeePerDay: 100,
    image: '/equipment/water-pump.jpg',
    imageAlt: 'Portable agricultural irrigation water pump beside an irrigated winter wheat field',
    inStockCount: 4,
  },
]

export const INITIAL_TOOL_RENTALS: ToolRentalRecord[] = [
  {
    id: 'TRNT-01',
    toolId: 'TOOL-SPR',
    toolName: 'Battery Sprayer (16L)',
    toolNameHi: 'बैटरी स्प्रेयर (16 लीटर)',
    dailyRate: 300,
    deposit: 1000,
    lateFeePerDay: 100,
    checkoutDate: FIVE_DAYS_AGO_ISO,
    dueDate: TWO_DAYS_AGO_ISO,
    lateDays: 2,
    damageDeduction: 150,
    damageNote: 'Nozzle cap cracked (demo example)',
    damageNoteHi: 'नोज़ल कैप टूटी हुई (डेमो उदाहरण)',
    status: 'Active',
  },
]

export function getSeasonalAlerts(dateIso: string): CropAlert[] {
  const season = getSeasonForDate(dateIso)
  if (season === 'rabi') {
    return [
      {
        id: 'ALT-FOG',
        type: 'fog',
        severity: 'warning',
        title: 'Winter Fog & Dew Advisory',
        titleHi: 'घना कोहरा और ओस सलाह (रबी)',
        summary: 'Morning fog and low night temperatures (9–11°C) expected across Sanwer, Hatod and Depalpur.',
        summaryHi: 'सांवेर, हातोद और देपालपुर में सुबह कोहरा और रात का तापमान 9–11°C रहने की संभावना है।',
        actionHint: 'Delay spraying until dew dries after 9:30 AM. Light irrigation protects wheat & chana from frost.',
        actionHintHi: 'ओस सूखने (सुबह 9:30 बजे) के बाद ही छिड़काव करें। पाले से बचाव के लिए हल्की सिंचाई करें।',
        issuedAt: 'Updated today, 7:00 AM',
        issuedAtHi: 'आज सुबह 7:00 बजे अपडेट',
      },
      {
        id: 'ALT-PEST-RABI',
        type: 'pest',
        severity: 'info',
        title: 'Aphid & Yellow Rust Watch — Wheat / Chana',
        titleHi: 'माहू (एफिड) और पीला रतुआ सतर्कता',
        summary: 'Cool, humid mornings in the Indore belt favor early aphid colonies on chana and wheat ears.',
        summaryHi: 'ठंडी और नम सुबह में चने व गेहूँ की बालियों पर माहू कीट की शुरुआत हो सकती है।',
        actionHint: 'Check lower leaves today. Battery sprayers are ready in Tools (₹300/day + ₹1,000 refundable deposit).',
        actionHintHi: 'आज निचले पत्तों की जांच करें। औजार में बैटरी स्प्रेयर (₹300/दिन + ₹1,000 वापसी योग्य जमा) उपलब्ध है।',
        issuedAt: 'Updated today, 8:30 AM',
        issuedAtHi: 'आज सुबह 8:30 बजे अपडेट',
      },
    ]
  }
  if (season === 'kharif') {
    return [
      {
        id: 'ALT-RAIN',
        type: 'rain',
        severity: 'warning',
        title: 'Rain Alert — Next 24 Hours',
        titleHi: 'बारिश अलर्ट — अगले 24 घंटे',
        summary: 'Light to moderate rain (18–25 mm) expected near Sanwer and Hatod tomorrow evening.',
        summaryHi: 'सांवेर और हातोद के पास कल शाम 18–25 मिमी बारिश की संभावना है।',
        actionHint: 'Finish harvesting or sowing early in the morning slot.',
        actionHintHi: 'कटाई या बुवाई सुबह के समय निपटा लें।',
        issuedAt: 'Updated today, 7:00 AM',
        issuedAtHi: 'आज सुबह 7:00 बजे अपडेट',
      },
      {
        id: 'ALT-WF',
        type: 'whitefly',
        severity: 'info',
        title: 'Whitefly Watch — Nearby Farms',
        titleHi: 'सफेद मक्खी (व्हाइटफ्लाई) अलर्ट',
        summary: 'Farmers in nearby Depalpur belt spotted early whitefly under young soybean leaves.',
        summaryHi: 'पास के देपालपुर क्षेत्र में सोयाबीन के पत्तों के नीचे सफेद मक्खी देखी गई है।',
        actionHint: 'Inspect your crop today. Battery sprayers are available in Tools (₹300/day).',
        actionHintHi: 'आज फसल की जांच करें। औजार में बैटरी स्प्रेयर ₹300/दिन पर उपलब्ध है।',
        issuedAt: 'Updated today, 8:30 AM',
        issuedAtHi: 'आज सुबह 8:30 बजे अपडेट',
      },
    ]
  }
  return [
    {
      id: 'ALT-HEAT',
      type: 'heat',
      severity: 'warning',
      title: 'Afternoon Heat Advisory (Zaid)',
      titleHi: 'दोपहर तेज़ गर्मी सलाह (जायद)',
      summary: 'High daytime temperatures (38–41°C) expected across Indore villages this week.',
      summaryHi: 'इस हफ्ते इंदौर के गाँवों में दिन का तापमान 38–41°C रह सकता है।',
      actionHint: 'Schedule tractor and field preparation in early morning or evening slots.',
      actionHintHi: 'जुताई और खेत की तैयारी सुबह या शाम के समय में कराएं।',
      issuedAt: 'Updated today, 7:00 AM',
      issuedAtHi: 'आज सुबह 7:00 बजे अपडेट',
    },
    {
      id: 'ALT-IRR',
      type: 'irrigation',
      severity: 'info',
      title: 'Summer Irrigation Reminder',
      titleHi: 'गर्मी में सिंचाई सुझाव',
      summary: 'Dry winds increase soil evaporation for moong and vegetable plots.',
      summaryHi: 'गर्म हवाओं से मूंग और सब्ज़ी के खेतों में नमी जल्दी सूख रही है।',
      actionHint: 'Portable water pumps are available in Tools (₹300/day + ₹1,000 refundable deposit).',
      actionHintHi: 'औजार में पानी पंप (₹300/दिन + ₹1,000 वापसी योग्य जमा) उपलब्ध है।',
      issuedAt: 'Updated today, 8:30 AM',
      issuedAtHi: 'आज सुबह 8:30 बजे अपडेट',
    },
  ]
}

export const INITIAL_ALERTS: CropAlert[] = getSeasonalAlerts(TODAY_ISO)

export const INITIAL_SMS_LOG: SmsNotice[] = [
  {
    id: 'SMS-01',
    timestamp: 'Yesterday, 10:15 AM',
    timestampHi: 'कल, सुबह 10:15 बजे',
    toPhone: DEMO_FARMER.phone,
    message: 'Dharti Agri Rentals: Operator completed BK-204 (3.5 hrs, 4.5 acres). Please confirm in Bookings.',
    messageHi: 'धरती एग्री रेंटल्स: ऑपरेटर ने BK-204 (3.5 घंटे, 4.5 एकड़) पूरा किया। कृपया बुकिंग में पुष्टि करें।',
  },
]

export const INITIAL_SERVICE_REQUESTS: ServiceRequest[] = [
  {
    id: 'REQ-01',
    channel: 'WhatsApp',
    farmerName: 'Mahesh Choudhary',
    farmerNameHi: 'महेश चौधरी',
    phone: '+91 98262 11804',
    village: 'Kampel',
    machineTypeId: 'seed-drill',
    acres: 4,
    preferredDate: TOMORROW_ISO,
    slotId: 'evening',
    note: 'Wheat sowing needed before moisture drops.',
    noteHi: 'नमी कम होने से पहले गेहूँ की बुवाई करानी है।',
    status: 'Pending',
    receivedAt: 'Today, 8:10 AM',
    receivedAtHi: 'आज, सुबह 8:10 बजे',
  },
  {
    id: 'REQ-02',
    channel: 'Call',
    farmerName: 'Dinesh Solanki',
    farmerNameHi: 'दिनेश सोलंकी',
    phone: '+91 98263 55412',
    village: 'Betma',
    machineTypeId: 'tractor-rotavator',
    acres: 3,
    preferredDate: NEXT_DAY_ISO,
    slotId: 'morning',
    note: 'Wants rotavator pass in morning shift.',
    noteHi: 'सुबह के समय रोटावेटर चलवाना चाहते हैं।',
    status: 'Pending',
    receivedAt: 'Today, 9:05 AM',
    receivedAtHi: 'आज, सुबह 9:05 बजे',
  },
]
