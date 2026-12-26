#!/usr/bin/env node
/**
 * Dharti Agri Rentals — Idempotent Supabase Demo Seed Script
 *
 * SECURITY:
 *   This script runs ONLY in Node (CLI / backend).
 *   NEVER put SUPABASE_SERVICE_ROLE_KEY in frontend code or VITE_* variables.
 *
 * Usage:
 *   SUPABASE_URL="https://xxx.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="eyJ..." \
 *   node supabase/seed.mjs
 *
 * Dry-run (validates exact counts without connecting to Supabase):
 *   node supabase/seed.mjs --dry-run
 */

const DRY_RUN = process.argv.includes('--dry-run')
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '')
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

if (!DRY_RUN && (!SUPABASE_URL || !SERVICE_ROLE_KEY)) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars.')
  console.error('Tip: run `node supabase/seed.mjs --dry-run` to preview counts.')
  process.exit(1)
}

function addDaysISO(offsetDays = 0) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

const SLOTS = [
  { id: 'morning', start_min: 390, end_min: 630 },
  { id: 'midday', start_min: 660, end_min: 900 },
  { id: 'evening', start_min: 930, end_min: 1170 },
]

// 1. Service Villages (Indore belt)
const serviceVillages = [
  { name: 'Sanwer', name_hi: 'सांवेर', lat: 22.9739, lng: 75.8311 },
  { name: 'Depalpur', name_hi: 'देपालपुर', lat: 22.8514, lng: 75.5422 },
  { name: 'Hatod', name_hi: 'हातोद', lat: 22.7938, lng: 75.7393 },
  { name: 'Kampel', name_hi: 'कम्पेल', lat: 22.6177, lng: 76.045 },
  { name: 'Betma', name_hi: 'बेटमा', lat: 22.6865, lng: 75.6146 },
  { name: 'Rau', name_hi: 'राऊ', lat: 22.6329, lng: 75.8086 },
  { name: 'Manglia', name_hi: 'मांगलिया', lat: 22.8146, lng: 75.9258 },
  { name: 'Kshipra', name_hi: 'क्षिप्रा', lat: 22.71, lng: 75.92 },
]

// 2. EXACT 10 Operators
const operators = [
  { id: 'OP-1', name: 'Sanjay Bhilala', name_hi: 'संजय भिलाला', phone: '+91 98261 90101', home_village: 'Sanwer', specializations: ['tractor-rotavator', 'seed-drill'], hourly_pay_rate: 180, hours_logged: 42 },
  { id: 'OP-2', name: 'Mukesh Yadav', name_hi: 'मुकेश यादव', phone: '+91 98261 90102', home_village: 'Depalpur', specializations: ['combine-harvester', 'straw-reaper'], hourly_pay_rate: 220, hours_logged: 36 },
  { id: 'OP-3', name: 'Raju Parmar', name_hi: 'राजू परमार', phone: '+91 98261 90103', home_village: 'Hatod', specializations: ['tractor-rotavator', 'seed-drill'], hourly_pay_rate: 175, hours_logged: 31 },
  { id: 'OP-4', name: 'Deepak Verma', name_hi: 'दीपक वर्मा', phone: '+91 98261 90104', home_village: 'Kampel', specializations: ['tractor-rotavator', 'straw-reaper'], hourly_pay_rate: 175, hours_logged: 28 },
  { id: 'OP-5', name: 'Vikas Patidar', name_hi: 'विकास पाटीदार', phone: '+91 98261 90105', home_village: 'Betma', specializations: ['tractor-rotavator', 'seed-drill'], hourly_pay_rate: 180, hours_logged: 34 },
  { id: 'OP-6', name: 'Anil Chauhan', name_hi: 'अनिल चौहान', phone: '+91 98261 90106', home_village: 'Rau', specializations: ['tractor-rotavator', 'seed-drill'], hourly_pay_rate: 170, hours_logged: 26 },
  { id: 'OP-7', name: 'Suresh Meena', name_hi: 'सुरेश मीना', phone: '+91 98261 90107', home_village: 'Manglia', specializations: ['combine-harvester', 'tractor-rotavator'], hourly_pay_rate: 215, hours_logged: 29 },
  { id: 'OP-8', name: 'Kailash Rathore', name_hi: 'कैलाश राठौर', phone: '+91 98261 90108', home_village: 'Kshipra', specializations: ['tractor-rotavator', 'seed-drill'], hourly_pay_rate: 175, hours_logged: 24 },
  { id: 'OP-9', name: 'Prakash Jat', name_hi: 'प्रकाश जाट', phone: '+91 98261 90109', home_village: 'Sanwer', specializations: ['tractor-rotavator', 'straw-reaper'], hourly_pay_rate: 180, hours_logged: 27 },
  { id: 'OP-10', name: 'Mohan Baghel', name_hi: 'मोहन बघेल', phone: '+91 98261 90110', home_village: 'Depalpur', specializations: ['tractor-rotavator', 'seed-drill', 'straw-reaper'], hourly_pay_rate: 185, hours_logged: 33 },
]

// 3. EXACT 17 Fleet Units: 8 tractors, 5 seed drills, 2 combine harvesters, 2 straw reapers
const fleetUnits = []
;['Sanwer', 'Depalpur', 'Hatod', 'Kampel', 'Betma', 'Rau', 'Manglia', 'Kshipra'].forEach((v, i) => {
  const hrs = 420 + i * 37
  fleetUnits.push({
    id: `TR-${i + 1}`,
    code: `DR-T0${i + 1}`,
    machine_type_id: 'tractor-rotavator',
    label: `Tractor + Rotavator #${i + 1}`,
    label_hi: `ट्रैक्टर + रोटावेटर #${i + 1}`,
    home_village: v,
    status: 'Operational',
    engine_hours: hrs,
    service_due_hours: hrs + (i === 0 ? 32 : 120 + i * 10),
    diesel_cost_total: 14000 + i * 1800,
    maintenance_cost_total: 4200 + i * 650,
    base_revenue_total: 44000 + i * 4800,
    utilization_pct: 62 + (i % 4) * 6,
    subsidy_eligible: false,
    purchase_cost: null,
    subsidy_rate_pct: null,
    subsidy_status: null,
  })
})
;['Sanwer', 'Hatod', 'Depalpur', 'Betma', 'Manglia'].forEach((v, i) => {
  const hrs = 280 + i * 31
  fleetUnits.push({
    id: `SD-${i + 1}`,
    code: `DR-S0${i + 1}`,
    machine_type_id: 'seed-drill',
    label: `Seed Drill #${i + 1}`,
    label_hi: `सीड ड्रिल #${i + 1}`,
    home_village: v,
    status: 'Operational',
    engine_hours: hrs,
    service_due_hours: hrs + 95 + i * 15,
    diesel_cost_total: 6200 + i * 950,
    maintenance_cost_total: 2400 + i * 350,
    base_revenue_total: 26500 + i * 3200,
    utilization_pct: 54 + (i % 3) * 7,
    subsidy_eligible: false,
    purchase_cost: null,
    subsidy_rate_pct: null,
    subsidy_status: null,
  })
})
;['Depalpur', 'Sanwer'].forEach((v, i) => {
  const hrs = 215 + i * 23
  fleetUnits.push({
    id: `CH-${i + 1}`,
    code: `DR-H0${i + 1}`,
    machine_type_id: 'combine-harvester',
    label: `Combine Harvester #${i + 1}`,
    label_hi: `कंबाइन हार्वेस्टर #${i + 1}`,
    home_village: v,
    status: 'Operational',
    engine_hours: hrs,
    service_due_hours: hrs + (i === 0 ? 12 : 48),
    diesel_cost_total: 28000 + i * 3500,
    maintenance_cost_total: 11500 + i * 2700,
    base_revenue_total: 98000 + i * 20000,
    utilization_pct: 78 + i * 5,
    subsidy_eligible: true,
    purchase_cost: 2200000,
    subsidy_rate_pct: 40,
    subsidy_status: i === 0 ? 'Applied' : 'Approved',
  })
})
;['Sanwer', 'Kampel'].forEach((v, i) => {
  const hrs = 140 + i * 24
  fleetUnits.push({
    id: `SR-${i + 1}`,
    code: `DR-R0${i + 1}`,
    machine_type_id: 'straw-reaper',
    label: `Straw Reaper #${i + 1}`,
    label_hi: `स्ट्रॉ रीपर #${i + 1}`,
    home_village: v,
    status: 'Operational',
    engine_hours: hrs,
    service_due_hours: hrs + 95,
    diesel_cost_total: 5800 + i * 1600,
    maintenance_cost_total: 2100 + i * 800,
    base_revenue_total: 21000 + i * 7000,
    utilization_pct: 46 + i * 4,
    subsidy_eligible: false,
    purchase_cost: null,
    subsidy_rate_pct: null,
    subsidy_status: null,
  })
})

// 4. EXACT 30 Farmers from Indore-belt villages
const farmerNames = [
  ['Ramesh Patidar', 'रमेश पाटीदार'], ['Mahesh Choudhary', 'महेश चौधरी'], ['Dinesh Solanki', 'दिनेश सोलंकी'],
  ['Suresh Verma', 'सुरेश वर्मा'], ['Kamlesh Patel', 'कमलेश पटेल'], ['Rajesh Thakur', 'राजेश ठाकुर'],
  ['Govind Sharma', 'गोविंद शर्मा'], ['Harish Jat', 'हरीश जाट'], ['Naresh Malviya', 'नरेश मालवीय'],
  ['Omprakash Yadav', 'ओमप्रकाश यादव'], ['Pawan Chouhan', 'पवन चौहान'], ['Rakesh Rathore', 'राकेश राठौर'],
  ['Santosh Dubey', 'संतोष दुबे'], ['Umesh Carpenter', 'उमेश कारपेंटर'], ['Vinod Mewada', 'विनोद मेवाड़ा'],
  ['Ashok Nagar', 'अशोक नागर'], ['Bharat Pawar', 'भरत पंवार'], ['Chetan Joshi', 'चेतन जोशी'],
  ['Devendra Tiwari', 'देवेंद्र तिवारी'], ['Gajendra Sisodia', 'गजेंद्र सिसोदिया'], ['Hemant Gurjar', 'हेमंत गुर्जर'],
  ['Ishwar Kumawat', 'ईश्वर कुमावत'], ['Jitendra Prajapat', 'जितेंद्र प्रजापत'], ['Karan Bhawsar', 'करण भावसार'],
  ['Lokesh Darbar', 'लोकेश दरबार'], ['Manoj Rajput', 'मनोज राजपूत'], ['Nitin Mandloi', 'नितिन मंडलोई'],
  ['Pankaj Sendhav', 'पंकज सैंधव'], ['Ravi Shukla', 'रवि शुक्ला'], ['Sunil Khandelwal', 'सुनील खंडेलवाल'],
]
const crops = ['Wheat', 'Chana', 'Garlic', 'Onion', 'Potato', 'Soybean']
const villageNames = serviceVillages.map((v) => v.name)

const farmers = farmerNames.map(([name, name_hi], i) => ({
  id: `FRM-${String(i + 1).padStart(2, '0')}`,
  profile_id: null, // FRM-01 gets linked to demo farmer auth user below
  name,
  name_hi,
  phone: i === 0 ? '+91 98261 44210' : `+91 9826${i % 10} ${String(10100 + i * 317).slice(0, 5)}`,
  village: villageNames[i % villageNames.length],
  primary_crop: crops[i % crops.length],
  member_since: addDaysISO(-180 - i * 11),
}))

// 5. Saved Fields (1-2 per farmer -> 45 fields)
const fields = []
const plotLabels = ['East Canal Plot', 'Borewell Field', 'West Road Plot', 'Temple Side Farm', 'Panchayat Plot']
const landmarks = ['Near Kshipra canal bridge', 'Behind Hanuman temple road', 'Main village road', 'Opposite dairy center', 'Near electricity pole #4']
farmers.forEach((f, i) => {
  fields.push({
    id: `FLD-${String(fields.length + 1).padStart(2, '0')}`,
    farmer_id: f.id,
    name: plotLabels[i % plotLabels.length],
    village: f.village,
    crop: f.primary_crop,
    acres: Number((2 + (i % 6) * 0.5).toFixed(1)),
    landmark: landmarks[i % landmarks.length],
  })
  if (i % 2 === 0) {
    fields.push({
      id: `FLD-${String(fields.length + 1).padStart(2, '0')}`,
      farmer_id: f.id,
      name: plotLabels[(i + 1) % plotLabels.length],
      village: villageNames[(i + 1) % villageNames.length],
      crop: crops[(i + 1) % crops.length],
      acres: Number((1.5 + (i % 5) * 0.5).toFixed(1)),
      landmark: landmarks[(i + 2) % landmarks.length],
    })
  }
})

// 6. EXACT 40 Bookings (18 past, 8 today, 14 upcoming) — dates relative to today!
const machineRate = {
  'tractor-rotavator': { rate: 1000, unit: 'hour' },
  'seed-drill': { rate: 900, unit: 'acre' },
  'combine-harvester': { rate: 2000, unit: 'acre' },
  'straw-reaper': { rate: null, unit: 'ask' },
}
const bookings = []
const operatorReports = []
const dieselEntries = []
const billItems = []
const payments = []

for (let i = 0; i < 40; i++) {
  const isPast = i < 18
  const isToday = i >= 18 && i < 26
  const dayOffset = isPast ? -(1 + (i % 14)) : isToday ? 0 : 1 + (i % 10)
  const date = addDaysISO(dayOffset)
  const slot = SLOTS[i % SLOTS.length]
  const farmer = farmers[i % farmers.length]
  const field = fields.find((fl) => fl.farmer_id === farmer.id)
  const unit = fleetUnits[i % fleetUnits.length]
  const op = operators.find((o) => o.specializations.includes(unit.machine_type_id)) ?? operators[0]
  const rateInfo = machineRate[unit.machine_type_id]
  const status = isPast
    ? i % 5 === 0
      ? 'Awaiting Confirmation'
      : 'Completed'
    : isToday
      ? 'Confirmed'
      : i >= 36
        ? 'Queued'
        : 'Confirmed'

  const bookingId = `BK-${String(101 + i)}`
  const est = rateInfo.rate === null ? null : rateInfo.unit === 'hour' ? rateInfo.rate * 3 : Math.round(rateInfo.rate * field.acres)

  bookings.push({
    id: bookingId,
    farmer_id: farmer.id,
    farmer_label: farmer.name,
    machine_type_id: unit.machine_type_id,
    machine_unit_id: unit.id,
    operator_id: op.id,
    field_id: field.id,
    field_name: field.name,
    village: field.village,
    crop: field.crop,
    acres: field.acres,
    booking_date: date,
    slot_id: slot.id,
    start_min: slot.start_min,
    end_min: slot.end_min,
    status,
    estimated_amount: est,
    final_amount: status === 'Completed' || status === 'Awaiting Confirmation' ? est : null,
    farmer_confirmed: status === 'Completed',
    straw_reaper_suggested: unit.machine_type_id === 'combine-harvester',
    is_group_booking: i === 29 || i === 33,
    group_size: i === 29 || i === 33 ? 4 : null,
    agreed_rate: i === 29 || i === 33 ? 800 : null,
  })

  if (isPast || (isToday && i < 21)) {
    const startMeter = Number((unit.engine_hours - 3.5).toFixed(1))
    const endMeter = Number((startMeter + (2.5 + (i % 3) * 0.5)).toFixed(1))
    const litres = 9 + (i % 10)
    const dieselCost = Math.round(litres * 95)

    dieselEntries.push({
      id: `DSL-${String(dieselEntries.length + 1).padStart(3, '0')}`,
      machine_unit_id: unit.id,
      operator_id: op.id,
      booking_id: bookingId,
      entry_date: date,
      litres,
      rate_per_litre: 95,
      total_cost: dieselCost,
      note: `${unit.code} field run in ${field.village}`,
    })

    if (isPast) {
      operatorReports.push({
        id: `RPT-${String(operatorReports.length + 1).padStart(3, '0')}`,
        booking_id: bookingId,
        operator_id: op.id,
        start_meter: startMeter,
        end_meter: endMeter,
        completed_acres: field.acres,
        photo_url: '/equipment/tractor-rotavator.jpg',
        photo_caption: `${field.name} (${field.village}) — completed`,
        photo_caption_hi: `${field.name} — काम पूरा हुआ`,
      })

      if (status === 'Completed' && rateInfo.rate !== null) {
        const qty = rateInfo.unit === 'hour' ? Number((endMeter - startMeter).toFixed(1)) : field.acres
        const amount = Math.round(qty * rateInfo.rate)
        const paid = i % 2 === 0
        billItems.push({
          id: `BILL-${String(billItems.length + 1).padStart(3, '0')}`,
          farmer_id: farmer.id,
          booking_id: bookingId,
          bill_date: date,
          machine_type_id: unit.machine_type_id,
          field_name: field.name,
          village: field.village,
          quantity: qty,
          unit: rateInfo.unit,
          rate: rateInfo.rate,
          amount,
          paid,
        })
        if (paid) {
          payments.push({
            id: `PAY-${String(payments.length + 1).padStart(3, '0')}`,
            farmer_id: farmer.id,
            payment_date: addDaysISO(Math.min(0, dayOffset + 1)),
            amount,
            method: i % 4 === 0 ? 'UPI' : 'Cash',
            status: 'Paid',
            note: `${unit.label} — ${field.name} (No GST)`,
            note_hi: `${unit.label_hi} — ${field.name} (कोई GST नहीं)`,
            sms_ref: `SMS-DEMO-${401 + payments.length}`,
            is_simulated: true,
          })
        }
      }
    }
  }
}

// 7. Tool Rentals (8 entries: 4 active + 4 returned)
const toolRentals = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
  const f = farmers[i]
  const isPump = i % 2 === 1
  const active = i < 4
  return {
    id: `TRNT-${String(i + 1).padStart(2, '0')}`,
    farmer_id: f.id,
    tool_id: isPump ? 'TOOL-PMP' : 'TOOL-SPR',
    tool_name: isPump ? 'Portable Water Pump' : 'Battery Sprayer (16L)',
    tool_name_hi: isPump ? 'पानी खींचने का पंप' : 'बैटरी स्प्रेयर (16 लीटर)',
    daily_rate: 300,
    deposit: 1000,
    late_fee_per_day: 100,
    checkout_date: addDaysISO(-6 + (i % 4)),
    due_date: addDaysISO(-2 + (i % 5)),
    returned_date: active ? null : addDaysISO(-1),
    late_days: i === 0 ? 2 : 0,
    damage_deduction: i === 0 ? 150 : 0,
    damage_note: i === 0 ? 'Nozzle cap cracked (demo example)' : null,
    damage_note_hi: i === 0 ? 'नोज़ल कैप टूटी हुई (डेमो उदाहरण)' : null,
    status: active ? 'Active' : 'Returned',
  }
})

// 8. Spare Parts & Service Requests & SMS Log
const spareParts = [
  { id: 'PRT-1', name: 'Engine Oil Filter', name_hi: 'इंजन ऑयल फ़िल्टर', qty: 4, min_qty: 6, unit_cost: 480 },
  { id: 'PRT-2', name: 'Rotavator Blade Set', name_hi: 'रोटावेटर ब्लेड सेट', qty: 10, min_qty: 6, unit_cost: 1450 },
  { id: 'PRT-3', name: 'Combine Drive Belt', name_hi: 'कंबाइन ड्राइव बेल्ट', qty: 1, min_qty: 2, unit_cost: 2650 },
  { id: 'PRT-4', name: 'Sprayer Nozzle Kit', name_hi: 'स्प्रेयर नोज़ल किट', qty: 9, min_qty: 5, unit_cost: 180 },
  { id: 'PRT-5', name: 'Hydraulic Hose (2m)', name_hi: 'हाइड्रोलिक होज़ (2 मी)', qty: 2, min_qty: 3, unit_cost: 920 },
]

const serviceRequests = [
  {
    id: 'REQ-01', channel: 'WhatsApp', farmer_name: 'Mahesh Choudhary', farmer_name_hi: 'महेश चौधरी',
    phone: '+91 98262 11804', village: 'Kampel', machine_type_id: 'seed-drill', acres: 4,
    preferred_date: addDaysISO(1), slot_id: 'evening',
    note: 'Wheat sowing needed before moisture drops.', note_hi: 'नमी कम होने से पहले गेहूँ की बुवाई करानी है।',
    status: 'Pending',
  },
  {
    id: 'REQ-02', channel: 'Call', farmer_name: 'Dinesh Solanki', farmer_name_hi: 'दिनेश सोलंकी',
    phone: '+91 98263 55412', village: 'Betma', machine_type_id: 'tractor-rotavator', acres: 3,
    preferred_date: addDaysISO(2), slot_id: 'morning',
    note: 'Wants rotavator pass in morning shift.', note_hi: 'सुबह के समय रोटावेटर चलवाना चाहते हैं।',
    status: 'Pending',
  },
]

const demoAccounts = [
  { email: 'farmer@dharti.demo', password: 'farmer123', role: 'farmer', name: 'Ramesh Patidar', name_hi: 'रमेश पाटीदार', phone: '+91 98261 44210', village: 'Sanwer', operator_id: null, linkFarmerId: 'FRM-01' },
  { email: 'owner@dharti.demo', password: 'owner123', role: 'owner', name: 'Vikram Tiwari', name_hi: 'विक्रम तिवारी', phone: '+91 81330 42707', village: 'Sanwer', operator_id: null },
  { email: 'staff@dharti.demo', password: 'staff123', role: 'staff', name: 'Pooja Sharma', name_hi: 'पूजा शर्मा', phone: '+91 98260 11223', village: 'Sanwer', operator_id: null },
  { email: 'operator1@dharti.demo', password: 'operator123', role: 'operator', name: 'Sanjay Bhilala', name_hi: 'संजय भिलाला', phone: '+91 98261 90101', village: 'Sanwer', operator_id: 'OP-1' },
]

const summary = {
  service_villages: serviceVillages.length,
  tractors: fleetUnits.filter((u) => u.machine_type_id === 'tractor-rotavator').length,
  seed_drills: fleetUnits.filter((u) => u.machine_type_id === 'seed-drill').length,
  combine_harvesters: fleetUnits.filter((u) => u.machine_type_id === 'combine-harvester').length,
  straw_reapers: fleetUnits.filter((u) => u.machine_type_id === 'straw-reaper').length,
  operators: operators.length,
  farmers: farmers.length,
  fields: fields.length,
  bookings: bookings.length,
  bookings_past: bookings.filter((b) => b.booking_date < addDaysISO(0)).length,
  bookings_today: bookings.filter((b) => b.booking_date === addDaysISO(0)).length,
  bookings_upcoming: bookings.filter((b) => b.booking_date > addDaysISO(0)).length,
  bills_paid: billItems.filter((b) => b.paid).length,
  bills_due: billItems.filter((b) => !b.paid).length,
  payments: payments.length,
  diesel_entries: dieselEntries.length,
  operator_reports: operatorReports.length,
  tool_rentals: toolRentals.length,
  demo_accounts: demoAccounts.length,
}

if (DRY_RUN) {
  console.log('DRY RUN — Dharti Agri Rentals Seed Summary:')
  console.log(JSON.stringify(summary, null, 2))
  process.exit(0)
}

async function sbFetch(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
      ...(options.headers || {}),
    },
  })
  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`Supabase API ${path} failed (${res.status}): ${txt}`)
  }
  const ct = res.headers.get('content-type') || ''
  return ct.includes('application/json') ? res.json() : null
}

async function upsert(table, rows, onConflict = 'id') {
  if (!rows.length) return
  await sbFetch(`/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: 'POST',
    body: JSON.stringify(rows),
  })
}

async function ensureAuthUser(acct) {
  // List users and reuse if already present
  const listRes = await sbFetch('/auth/v1/admin/users?page=1&per_page=200', { method: 'GET', headers: { Prefer: '' } })
  const existing = (listRes?.users || []).find((u) => u.email?.toLowerCase() === acct.email.toLowerCase())
  if (existing) return existing.id

  const created = await sbFetch('/auth/v1/admin/users', {
    method: 'POST',
    headers: { Prefer: '' },
    body: JSON.stringify({
      email: acct.email,
      password: acct.password,
      email_confirm: true,
      user_metadata: { name: acct.name, name_hi: acct.name_hi, phone: acct.phone, village: acct.village },
    }),
  })
  return created.id
}

async function main() {
  console.log('Seeding Dharti Agri Rentals into Supabase...')
  await upsert('service_villages', serviceVillages, 'name')
  await upsert('operators', operators)
  await upsert('fleet_units', fleetUnits)
  await upsert('farmers', farmers)
  await upsert('fields', fields)
  await upsert('bookings', bookings)
  await upsert('diesel_entries', dieselEntries)
  await upsert('bill_items', billItems)
  await upsert('payments', payments)
  await upsert('tool_rentals', toolRentals)
  await upsert('spare_parts', spareParts)
  await upsert('service_requests', serviceRequests)

  // Note: operator_reports historical backfill requires bypassing start-time trigger once via RPC/SQL
  // (or only inserting reports for already-started bookings)
  const pastStartedReports = operatorReports.filter((r) => {
    const bk = bookings.find((b) => b.id === r.booking_id)
    return bk && bk.booking_date < addDaysISO(0)
  })
  await upsert('operator_reports', pastStartedReports)

  // Create 1 demo Auth user per role + set exact profile role/operator_id
  for (const acct of demoAccounts) {
    const uid = await ensureAuthUser(acct)
    await upsert(
      'profiles',
      [{
        id: uid,
        role: acct.role,
        name: acct.name,
        name_hi: acct.name_hi,
        phone: acct.phone,
        email: acct.email,
        village: acct.village,
        operator_id: acct.operator_id,
        is_demo_account: true,
      }],
      'id',
    )
    if (acct.linkFarmerId) {
      await sbFetch(`/rest/v1/farmers?id=eq.${acct.linkFarmerId}`, {
        method: 'PATCH',
        body: JSON.stringify({ profile_id: uid }),
      })
    }
  }

  await upsert('sms_log', [{
    id: 'SMS-01',
    farmer_id: 'FRM-01',
    to_phone: '+91 98261 44210',
    message: 'Dharti Agri Rentals (Demo): Welcome! Your demo account is ready.',
    message_hi: 'धरती एग्री रेंटल्स (डेमो): आपका डेमो खाता तैयार है।',
    is_simulated: true,
  }])

  console.log('Seed completed cleanly:', JSON.stringify(summary, null, 2))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
