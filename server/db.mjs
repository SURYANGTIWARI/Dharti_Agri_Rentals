import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { addDaysISO } from './scheduling.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const DB_PATH = join(__dirname, 'dharti.sqlite')

export const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA journal_mode = WAL;')
db.exec('PRAGMA foreign_keys = ON;')

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(String(password), salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false
  const [salt, keyHex] = stored.split(':')
  const derived = scryptSync(String(password), salt, 64)
  const keyBuf = Buffer.from(keyHex, 'hex')
  if (derived.length !== keyBuf.length) return false
  return timingSafeEqual(derived, keyBuf)
}

export function makeId(prefix) {
  return `${prefix}-${randomBytes(3).toString('hex').toUpperCase()}`
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('farmer', 'owner', 'staff', 'operator')),
      name TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      identifier TEXT NOT NULL UNIQUE, -- phone (digits) for farmers, email for admin
      phone TEXT NOT NULL,
      village TEXT NOT NULL DEFAULT 'Sanwer',
      password_hash TEXT NOT NULL,
      operator_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS demo_otps (
      phone TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS fleet_units (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      machine_type_id TEXT NOT NULL,
      label TEXT NOT NULL,
      label_hi TEXT NOT NULL,
      home_village TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Operational' CHECK (status IN ('Operational', 'Breakdown')),
      engine_hours REAL NOT NULL DEFAULT 0,
      service_due_hours REAL NOT NULL DEFAULT 250,
      diesel_cost_total INTEGER NOT NULL DEFAULT 0,
      maintenance_cost_total INTEGER NOT NULL DEFAULT 0,
      base_revenue_total INTEGER NOT NULL DEFAULT 0,
      utilization_pct INTEGER NOT NULL DEFAULT 50,
      subsidy_eligible INTEGER NOT NULL DEFAULT 0,
      purchase_cost INTEGER,
      subsidy_rate_pct INTEGER,
      subsidy_status TEXT
    );

    CREATE TABLE IF NOT EXISTS operators (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      phone TEXT NOT NULL,
      home_village TEXT NOT NULL,
      specializations TEXT NOT NULL, -- JSON array
      hourly_pay_rate INTEGER NOT NULL DEFAULT 180,
      hours_logged REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS saved_fields (
      id TEXT PRIMARY KEY,
      farmer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      village TEXT NOT NULL,
      crop TEXT NOT NULL,
      acres REAL NOT NULL,
      landmark TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      farmer_user_id TEXT,
      farmer_label TEXT NOT NULL,
      machine_type_id TEXT NOT NULL,
      machine_unit_id TEXT NOT NULL,
      operator_id TEXT NOT NULL,
      field_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      village TEXT NOT NULL,
      crop TEXT NOT NULL,
      acres REAL NOT NULL,
      date TEXT NOT NULL,
      slot_id TEXT NOT NULL,
      start_min INTEGER NOT NULL,
      end_min INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      estimated_amount INTEGER,
      final_amount INTEGER,
      farmer_confirmed INTEGER NOT NULL DEFAULT 0,
      operator_report_json TEXT,
      conflict_reason TEXT,
      conflict_reason_hi TEXT,
      straw_reaper_suggested INTEGER NOT NULL DEFAULT 0,
      is_group_booking INTEGER NOT NULL DEFAULT 0,
      group_size INTEGER,
      agreed_rate INTEGER
    );

    CREATE TABLE IF NOT EXISTS bill_items (
      id TEXT PRIMARY KEY,
      farmer_user_id TEXT NOT NULL,
      booking_id TEXT NOT NULL,
      date TEXT NOT NULL,
      machine_type_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      village TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      rate INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      paid INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      farmer_user_id TEXT NOT NULL,
      date TEXT NOT NULL,
      amount INTEGER NOT NULL,
      method TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL,
      note_hi TEXT NOT NULL,
      sms_ref TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tool_rentals (
      id TEXT PRIMARY KEY,
      farmer_user_id TEXT,
      farmer_name TEXT NOT NULL,
      tool_id TEXT NOT NULL,
      tool_name TEXT NOT NULL,
      tool_name_hi TEXT NOT NULL,
      daily_rate INTEGER NOT NULL DEFAULT 300,
      deposit INTEGER NOT NULL DEFAULT 1000,
      late_fee_per_day INTEGER NOT NULL DEFAULT 100,
      checkout_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      returned_date TEXT,
      late_days INTEGER NOT NULL DEFAULT 0,
      damage_deduction INTEGER NOT NULL DEFAULT 0,
      damage_note TEXT,
      damage_note_hi TEXT,
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Returned'))
    );

    CREATE TABLE IF NOT EXISTS spare_parts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      qty INTEGER NOT NULL,
      min_qty INTEGER NOT NULL,
      unit_cost INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_requests (
      id TEXT PRIMARY KEY,
      channel TEXT NOT NULL CHECK (channel IN ('Call', 'WhatsApp')),
      farmer_name TEXT NOT NULL,
      farmer_name_hi TEXT NOT NULL,
      phone TEXT NOT NULL,
      village TEXT NOT NULL,
      machine_type_id TEXT NOT NULL,
      acres REAL NOT NULL,
      preferred_date TEXT NOT NULL,
      slot_id TEXT NOT NULL,
      note TEXT NOT NULL,
      note_hi TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Booked', 'Dismissed')),
      received_at TEXT NOT NULL,
      received_at_hi TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sms_log (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      timestamp TEXT NOT NULL,
      timestamp_hi TEXT NOT NULL,
      to_phone TEXT NOT NULL,
      message TEXT NOT NULL,
      message_hi TEXT NOT NULL
    );
  `)
}

export function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c
  if (userCount > 0) return

  const nowIso = new Date().toISOString()
  const today = addDaysISO(0)
  const yesterday = addDaysISO(-1)
  const twoDaysAgo = addDaysISO(-2)
  const fiveDaysAgo = addDaysISO(-5)
  const tomorrow = addDaysISO(1)
  const nextDay = addDaysISO(2)

  // EXACT 10 OPERATORS
  const ops = [
    ['OP-1', 'Sanjay Bhilala', 'संजय भिलाला', '+91 98261 90101', 'Sanwer', ['tractor-rotavator', 'seed-drill'], 180, 42],
    ['OP-2', 'Mukesh Yadav', 'मुकेश यादव', '+91 98261 90102', 'Depalpur', ['combine-harvester', 'straw-reaper'], 220, 36],
    ['OP-3', 'Raju Parmar', 'राजू परमार', '+91 98261 90103', 'Hatod', ['tractor-rotavator', 'seed-drill'], 175, 31],
    ['OP-4', 'Deepak Verma', 'दीपक वर्मा', '+91 98261 90104', 'Kampel', ['tractor-rotavator', 'straw-reaper'], 175, 28],
    ['OP-5', 'Vikas Patidar', 'विकास पाटीदार', '+91 98261 90105', 'Betma', ['tractor-rotavator', 'seed-drill'], 180, 34],
    ['OP-6', 'Anil Chauhan', 'अनिल चौहान', '+91 98261 90106', 'Rau', ['tractor-rotavator', 'seed-drill'], 170, 26],
    ['OP-7', 'Suresh Meena', 'सुरेश मीना', '+91 98261 90107', 'Manglia', ['combine-harvester', 'tractor-rotavator'], 215, 29],
    ['OP-8', 'Kailash Rathore', 'कैलाश राठौर', '+91 98261 90108', 'Kshipra', ['tractor-rotavator', 'seed-drill'], 175, 24],
    ['OP-9', 'Prakash Jat', 'प्रकाश जाट', '+91 98261 90109', 'Sanwer', ['tractor-rotavator', 'straw-reaper'], 180, 27],
    ['OP-10', 'Mohan Baghel', 'मोहन बघेल', '+91 98261 90110', 'Depalpur', ['tractor-rotavator', 'seed-drill', 'straw-reaper'], 185, 33],
  ]
  const insertOp = db.prepare(`
    INSERT INTO operators (id, name, name_hi, phone, home_village, specializations, hourly_pay_rate, hours_logged)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const o of ops) {
    insertOp.run(o[0], o[1], o[2], o[3], o[4], JSON.stringify(o[5]), o[6], o[7])
  }

  // EXACT 17 MACHINES: 8 tractors, 5 seed drills, 2 combine harvesters, 2 straw reapers
  const insertUnit = db.prepare(`
    INSERT INTO fleet_units (
      id, code, machine_type_id, label, label_hi, home_village, status,
      engine_hours, service_due_hours, diesel_cost_total, maintenance_cost_total,
      base_revenue_total, utilization_pct, subsidy_eligible, purchase_cost, subsidy_rate_pct, subsidy_status
    ) VALUES (?, ?, ?, ?, ?, ?, 'Operational', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const tractorVillages = ['Sanwer', 'Depalpur', 'Hatod', 'Kampel', 'Betma', 'Rau', 'Manglia', 'Kshipra']
  tractorVillages.forEach((v, i) => {
    const num = i + 1
    const hrs = 420 + i * 37
    insertUnit.run(
      `TR-${num}`,
      `DR-T0${num}`,
      'tractor-rotavator',
      `Tractor + Rotavator #${num}`,
      `ट्रैक्टर + रोटावेटर #${num}`,
      v,
      hrs,
      hrs + (i === 0 ? 32 : 110 + i * 15),
      14000 + i * 1800,
      4200 + i * 650,
      44000 + i * 4800,
      62 + (i % 4) * 6,
      0, null, null, null,
    )
  })
  const seedVillages = ['Sanwer', 'Hatod', 'Depalpur', 'Betma', 'Manglia']
  seedVillages.forEach((v, i) => {
    const num = i + 1
    const hrs = 280 + i * 31
    insertUnit.run(
      `SD-${num}`,
      `DR-S0${num}`,
      'seed-drill',
      `Seed Drill #${num}`,
      `सीड ड्रिल #${num}`,
      v,
      hrs,
      hrs + 90 + i * 20,
      6200 + i * 950,
      2400 + i * 350,
      26500 + i * 3200,
      54 + (i % 3) * 7,
      0, null, null, null,
    )
  })
  const harvesterVillages = ['Depalpur', 'Sanwer']
  harvesterVillages.forEach((v, i) => {
    const num = i + 1
    const hrs = 215 + i * 23
    insertUnit.run(
      `CH-${num}`,
      `DR-H0${num}`,
      'combine-harvester',
      `Combine Harvester #${num}`,
      `कंबाइन हार्वेस्टर #${num}`,
      v,
      hrs,
      hrs + (i === 0 ? 12 : 48),
      28000 + i * 3500,
      11500 + i * 2700,
      98000 + i * 20000,
      78 + i * 5,
      1, 2200000, 40, i === 0 ? 'Applied' : 'Approved',
    )
  })
  const reaperVillages = ['Sanwer', 'Kampel']
  reaperVillages.forEach((v, i) => {
    const num = i + 1
    const hrs = 140 + i * 24
    insertUnit.run(
      `SR-${num}`,
      `DR-R0${num}`,
      'straw-reaper',
      `Straw Reaper #${num}`,
      `स्ट्रॉ रीपर #${num}`,
      v,
      hrs,
      hrs + 95,
      5800 + i * 1600,
      2100 + i * 800,
      21000 + i * 7000,
      46 + i * 4,
      0, null, null, null,
    )
  })

  // DEMO USERS (1 per role — farmer, owner, staff, operator)
  const insertUser = db.prepare(`
    INSERT INTO users (id, role, name, name_hi, identifier, phone, village, password_hash, operator_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  insertUser.run(
    'USR-FARMER-1', 'farmer', 'Ramesh Patidar', 'रमेश पाटीदार',
    '9826144210', '+91 98261 44210', 'Sanwer',
    hashPassword('farmer123'), null, nowIso,
  )
  insertUser.run(
    'USR-OWNER-1', 'owner', 'Vikram Tiwari', 'विक्रम तिवारी',
    'owner@dharti.demo', '+91 81330 42707', 'Sanwer',
    hashPassword('owner123'), null, nowIso,
  )
  insertUser.run(
    'USR-STAFF-1', 'staff', 'Pooja Sharma', 'पूजा शर्मा',
    'staff@dharti.demo', '+91 98260 11223', 'Sanwer',
    hashPassword('staff123'), null, nowIso,
  )
  insertUser.run(
    'USR-OP-1', 'operator', 'Sanjay Bhilala', 'संजय भिलाला',
    'operator1@dharti.demo', '+91 98261 90101', 'Sanwer',
    hashPassword('operator123'), 'OP-1', nowIso,
  )

  // Demo saved fields for Ramesh
  const insertField = db.prepare(`
    INSERT INTO saved_fields (id, farmer_user_id, name, village, crop, acres, landmark)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  insertField.run('FLD-01', 'USR-FARMER-1', 'East Canal Plot', 'Sanwer', 'Wheat', 4.5, 'Near Kshipra canal bridge')
  insertField.run('FLD-02', 'USR-FARMER-1', 'Borewell Field', 'Hatod', 'Soybean', 3.0, 'Behind Hanuman temple road')

  // Seed bookings (one past awaiting confirmation, one today/past ready for operator demo submit, one upcoming)
  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      id, farmer_user_id, farmer_label, machine_type_id, machine_unit_id, operator_id,
      field_id, field_name, village, crop, acres, date, slot_id, start_min, end_min,
      status, created_at, estimated_amount, final_amount, farmer_confirmed, operator_report_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  insertBooking.run(
    'BK-201', null, 'S. Patidar (Depalpur)', 'tractor-rotavator', 'TR-2', 'OP-2',
    'EXT-1', 'West Road Plot', 'Depalpur', 'Wheat', 5, tomorrow, 'morning', 390, 630,
    'Confirmed', new Date(Date.now() - 86400000 * 2).toISOString(), 4000, null, 0, null,
  )
  insertBooking.run(
    'BK-203', 'USR-FARMER-1', 'Ramesh Patidar', 'seed-drill', 'SD-1', 'OP-1',
    'FLD-02', 'Borewell Field', 'Hatod', 'Wheat', 3.0, today, 'morning', 390, 630,
    'Confirmed', new Date(Date.now() - 43200000).toISOString(), 2700, null, 0, null,
  )
  insertBooking.run(
    'BK-204', 'USR-FARMER-1', 'Ramesh Patidar', 'tractor-rotavator', 'TR-1', 'OP-1',
    'FLD-01', 'East Canal Plot', 'Sanwer', 'Wheat', 4.5, yesterday, 'morning', 390, 630,
    'Awaiting Confirmation', new Date(Date.now() - 86400000 * 3).toISOString(), 3500, 3500, 0,
    JSON.stringify({
      startMeter: 416.5,
      endMeter: 420.0,
      hoursWorked: 3.5,
      completedAcres: 4.5,
      dieselLitres: 14,
      dieselCost: 1330,
      photoUrl: '/equipment/tractor-rotavator.jpg',
      photoCaption: 'East Canal Plot — rotavator pass finished cleanly',
      photoCaptionHi: 'पूर्वी नहर खेत — रोटावेटर का काम साफ़ पूरा हुआ',
      reportedAt: 'Yesterday, 10:15 AM',
      reportedAtHi: 'कल, सुबह 10:15 बजे',
    }),
  )
  insertBooking.run(
    'BK-205', 'USR-FARMER-1', 'Ramesh Patidar', 'tractor-rotavator', 'TR-1', 'OP-1',
    'FLD-01', 'East Canal Plot', 'Sanwer', 'Wheat', 4.0, nextDay, 'evening', 930, 1170,
    'Confirmed', new Date(Date.now() - 21600000).toISOString(), 3000, null, 0, null,
  )

  // Bills & Payments
  const insertBill = db.prepare(`
    INSERT INTO bill_items (id, farmer_user_id, booking_id, date, machine_type_id, field_name, village, quantity, unit, rate, amount, paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  insertBill.run('BILL-01', 'USR-FARMER-1', 'BK-198', fiveDaysAgo, 'seed-drill', 'East Canal Plot', 'Sanwer', 4.5, 'acre', 900, 4050, 1)
  insertBill.run('BILL-02', 'USR-FARMER-1', 'BK-199', twoDaysAgo, 'tractor-rotavator', 'Borewell Field', 'Hatod', 2.5, 'hour', 1000, 2500, 0)

  db.prepare(`
    INSERT INTO payments (id, farmer_user_id, date, amount, method, status, note, note_hi, sms_ref)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'PAY-901', 'USR-FARMER-1', fiveDaysAgo, 4050, 'UPI', 'Paid',
    'Seed Drill — East Canal Plot (4.5 acres)',
    'सीड ड्रिल — पूर्वी नहर खेत (4.5 एकड़)',
    'SMS-DEMO-401',
  )

  // Tool rental
  db.prepare(`
    INSERT INTO tool_rentals (
      id, farmer_user_id, farmer_name, tool_id, tool_name, tool_name_hi,
      daily_rate, deposit, late_fee_per_day, checkout_date, due_date, late_days,
      damage_deduction, damage_note, damage_note_hi, status
    ) VALUES (?, ?, ?, ?, ?, ?, 300, 1000, 100, ?, ?, 2, 150, ?, ?, 'Active')
  `).run(
    'TRNT-01', 'USR-FARMER-1', 'Ramesh Patidar', 'TOOL-SPR',
    'Battery Sprayer (16L)', 'बैटरी स्प्रेयर (16 लीटर)',
    fiveDaysAgo, twoDaysAgo,
    'Nozzle cap cracked (demo example)', 'नोज़ल कैप टूटी हुई (डेमो उदाहरण)',
  )

  // Spare parts
  const insertPart = db.prepare(`
    INSERT INTO spare_parts (id, name, name_hi, qty, min_qty, unit_cost)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  for (const p of [
    ['PRT-1', 'Engine Oil Filter', 'इंजन ऑयल फ़िल्टर', 4, 6, 480],
    ['PRT-2', 'Rotavator Blade Set', 'रोटावेटर ब्लेड सेट', 10, 6, 1450],
    ['PRT-3', 'Combine Drive Belt', 'कंबाइन ड्राइव बेल्ट', 1, 2, 2650],
    ['PRT-4', 'Sprayer Nozzle Kit', 'स्प्रेयर नोज़ल किट', 9, 5, 180],
    ['PRT-5', 'Hydraulic Hose (2m)', 'हाइड्रोलिक होज़ (2 मी)', 2, 3, 920],
  ]) {
    insertPart.run(...p)
  }

  // Call / WhatsApp requests
  const insertReq = db.prepare(`
    INSERT INTO service_requests (
      id, channel, farmer_name, farmer_name_hi, phone, village, machine_type_id,
      acres, preferred_date, slot_id, note, note_hi, status, received_at, received_at_hi
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)
  `)
  insertReq.run(
    'REQ-01', 'WhatsApp', 'Mahesh Choudhary', 'महेश चौधरी', '+91 98262 11804', 'Kampel',
    'seed-drill', 4, tomorrow, 'evening',
    'Wheat sowing needed before moisture drops.', 'नमी कम होने से पहले गेहूँ की बुवाई करानी है।',
    'Today, 8:10 AM', 'आज, सुबह 8:10 बजे',
  )
  insertReq.run(
    'REQ-02', 'Call', 'Dinesh Solanki', 'दिनेश सोलंकी', '+91 98263 55412', 'Betma',
    'tractor-rotavator', 3, nextDay, 'morning',
    'Wants rotavator pass in morning shift.', 'सुबह के समय रोटावेटर चलवाना चाहते हैं।',
    'Today, 9:05 AM', 'आज, सुबह 9:05 बजे',
  )

  // Initial SMS log
  db.prepare(`
    INSERT INTO sms_log (id, user_id, timestamp, timestamp_hi, to_phone, message, message_hi)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    'SMS-01', 'USR-FARMER-1', 'Yesterday, 10:15 AM', 'कल, सुबह 10:15 बजे',
    '+91 98261 44210',
    'Dharti Agri Rentals (Demo): Operator completed BK-204 (3.5 hrs, 4.5 acres). Please confirm in Bookings.',
    'धरती एग्री रेंटल्स (डेमो): ऑपरेटर ने BK-204 (3.5 घंटे, 4.5 एकड़) पूरा किया। कृपया बुकिंग में पुष्टि करें।',
  )
}
