import http from 'node:http'
import { randomBytes } from 'node:crypto'
import { db, hashPassword, initSchema, makeId, seedIfEmpty, verifyPassword } from './db.mjs'
import {
  MACHINE_RATES,
  TIME_SLOTS,
  addDaysISO,
  findFreePair,
  getVillageNameHi,
  slotStartDateTime,
} from './scheduling.mjs'

initSchema()
seedIfEmpty()

const PORT = Number(process.env.PORT || 4000)
const COOKIE_NAME = 'dharti_session'

function normalizePhone(input) {
  return String(input || '').replace(/\D/g, '').slice(-10)
}

function normalizeEmail(input) {
  return String(input || '').trim().toLowerCase()
}

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function json(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(JSON.stringify(data))
}

function parseCookies(req) {
  const raw = req.headers.cookie || ''
  const out = {}
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx < 0) continue
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim())
  }
  return out
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > 8 * 1024 * 1024) {
        reject(new Error('Payload too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (chunks.length === 0) return resolve({})
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })
    req.on('error', reject)
  })
}

function getPublicUser(u) {
  if (!u) return null
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    nameHi: u.name_hi,
    identifier: u.identifier,
    phone: u.phone,
    village: u.village,
    operatorId: u.operator_id ?? null,
    createdAt: u.created_at,
  }
}

function getSessionUser(req) {
  const authHeader = req.headers.authorization || ''
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  const cookies = parseCookies(req)
  const token = bearer || cookies[COOKIE_NAME] || ''
  if (!token) return null

  const row = db
    .prepare(`
      SELECT u.*, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `)
    .get(token)
  if (!row) return null
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    return null
  }
  return { user: row, token }
}

function createSessionCookie(userId) {
  const token = randomBytes(32).toString('hex')
  const now = new Date()
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    now.toISOString(),
    expires.toISOString(),
  )
  return {
    token,
    cookie: `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 3600}`,
  }
}

function pushSms({ userId = null, toPhone, message, messageHi }) {
  db.prepare(`
    INSERT INTO sms_log (id, user_id, timestamp, timestamp_hi, to_phone, message, message_hi)
    VALUES (?, ?, 'Just now', 'अभी', ?, ?, ?)
  `).run(makeId('SMS'), userId, toPhone, message, messageHi)
}

function mapFleetUnit(u) {
  return {
    id: u.id,
    code: u.code,
    machineTypeId: u.machine_type_id,
    label: u.label,
    labelHi: u.label_hi,
    homeVillage: u.home_village,
    status: u.status,
    engineHours: u.engine_hours,
    serviceDueHours: u.service_due_hours,
    dieselCostTotal: u.diesel_cost_total,
    maintenanceCostTotal: u.maintenance_cost_total,
    baseRevenueTotal: u.base_revenue_total,
    utilizationPct: u.utilization_pct,
    subsidyEligible: Boolean(u.subsidy_eligible),
    purchaseCost: u.purchase_cost ?? undefined,
    subsidyRatePct: u.subsidy_rate_pct ?? undefined,
    subsidyStatus: u.subsidy_status ?? undefined,
  }
}

function mapOperator(o) {
  return {
    id: o.id,
    name: o.name,
    nameHi: o.name_hi,
    phone: o.phone,
    homeVillage: o.home_village,
    specializations: JSON.parse(o.specializations || '[]'),
    hourlyPayRate: o.hourly_pay_rate,
    hoursLogged: o.hours_logged,
  }
}

function mapBooking(b, viewerUserId = null) {
  return {
    id: b.id,
    farmerId: b.farmer_user_id ?? 'EXT',
    isOwnBooking: Boolean(viewerUserId && b.farmer_user_id === viewerUserId),
    farmerLabel: b.farmer_label,
    machineTypeId: b.machine_type_id,
    machineUnitId: b.machine_unit_id,
    operatorId: b.operator_id,
    fieldId: b.field_id,
    fieldName: b.field_name,
    village: b.village,
    crop: b.crop,
    acres: b.acres,
    date: b.date,
    slotId: b.slot_id,
    startMin: b.start_min,
    endMin: b.end_min,
    status: b.status,
    createdAt: b.created_at,
    estimatedAmount: b.estimated_amount,
    finalAmount: b.final_amount,
    farmerConfirmed: Boolean(b.farmer_confirmed),
    operatorReport: b.operator_report_json ? JSON.parse(b.operator_report_json) : undefined,
    conflictReason: b.conflict_reason ?? undefined,
    conflictReasonHi: b.conflict_reason_hi ?? undefined,
    strawReaperSuggested: Boolean(b.straw_reaper_suggested),
    isGroupBooking: Boolean(b.is_group_booking),
    groupSize: b.group_size ?? undefined,
    agreedRate: b.agreed_rate ?? undefined,
  }
}

function computeQueuePositions(bookings) {
  const map = {}
  const queued = bookings
    .filter((b) => b.status === 'Queued')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  const counts = new Map()
  for (const b of queued) {
    const key = `${b.date}_${b.machine_type_id}`
    const pos = (counts.get(key) ?? 0) + 1
    counts.set(key, pos)
    map[b.id] = pos
  }
  return map
}

function computeVillageDues() {
  const base = { Sanwer: 8400, Depalpur: 14200, Hatod: 5900, Kampel: 4300, Betma: 3200, Rau: 1800 }
  const unpaid = db.prepare('SELECT village, SUM(amount) AS s FROM bill_items WHERE paid = 0 GROUP BY village').all()
  for (const r of unpaid) {
    base[r.village] = (base[r.village] ?? 0) + Number(r.s || 0)
  }
  return Object.entries(base)
    .map(([village, amount]) => ({ village, amount }))
    .sort((a, b) => b.amount - a.amount)
}

function requireAuth(req, res) {
  const sess = getSessionUser(req)
  if (!sess) {
    json(res, 401, { error: 'Authentication required' })
    return null
  }
  return sess
}

function requireRole(req, res, allowedRoles) {
  const sess = requireAuth(req, res)
  if (!sess) return null
  if (!allowedRoles.includes(sess.user.role)) {
    json(res, 403, { error: `Forbidden: requires role ${allowedRoles.join(' or ')}` })
    return null
  }
  return sess
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`)
  const path = url.pathname
  const method = req.method || 'GET'

  try {
    // Health
    if (path === '/api/health' && method === 'GET') {
      const counts = {
        fleet: db.prepare('SELECT COUNT(*) AS c FROM fleet_units').get().c,
        operators: db.prepare('SELECT COUNT(*) AS c FROM operators').get().c,
      }
      return json(res, 200, { ok: true, counts })
    }

    // --- AUTH ---
    if (path === '/api/auth/me' && method === 'GET') {
      const sess = getSessionUser(req)
      if (!sess) return json(res, 200, { user: null })
      return json(res, 200, { user: getPublicUser(sess.user) })
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      const sess = getSessionUser(req)
      if (sess) db.prepare('DELETE FROM sessions WHERE token = ?').run(sess.token)
      return json(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` })
    }

    // Farmer-ONLY signup
    if (path === '/api/auth/farmer/signup' && method === 'POST') {
      const body = await readJsonBody(req)
      const phone = normalizePhone(body.phone)
      const name = String(body.name || '').trim()
      const village = String(body.village || 'Sanwer').trim()
      const password = String(body.password || '')

      if (phone.length !== 10) return json(res, 400, { error: 'Enter a valid 10-digit mobile number.' })
      if (name.length < 2) return json(res, 400, { error: 'Enter your full name.' })
      if (password.length < 6) return json(res, 400, { error: 'Password must be at least 6 characters.' })

      const existing = db.prepare('SELECT id FROM users WHERE identifier = ?').get(phone)
      if (existing) return json(res, 409, { error: 'An account with this mobile number already exists.' })

      const id = makeId('USR')
      const formattedPhone = `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
      db.prepare(`
        INSERT INTO users (id, role, name, name_hi, identifier, phone, village, password_hash, operator_id, created_at)
        VALUES (?, 'farmer', ?, ?, ?, ?, ?, ?, NULL, ?)
      `).run(id, name, name, phone, formattedPhone, village, hashPassword(password), new Date().toISOString())

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
      const { token, cookie } = createSessionCookie(id)
      return json(res, 201, { user: getPublicUser(user), token }, { 'Set-Cookie': cookie })
    }

    // Farmer password login
    if (path === '/api/auth/farmer/login' && method === 'POST') {
      const body = await readJsonBody(req)
      const phone = normalizePhone(body.phone)
      const password = String(body.password || '')
      const user = db.prepare("SELECT * FROM users WHERE identifier = ? AND role = 'farmer'").get(phone)
      if (!user || !verifyPassword(password, user.password_hash)) {
        return json(res, 401, { error: 'Invalid mobile number or password.' })
      }
      const { token, cookie } = createSessionCookie(user.id)
      return json(res, 200, { user: getPublicUser(user), token }, { 'Set-Cookie': cookie })
    }

    // Farmer simulated demo OTP request
    if (path === '/api/auth/farmer/otp/request' && method === 'POST') {
      const body = await readJsonBody(req)
      const phone = normalizePhone(body.phone)
      if (phone.length !== 10) return json(res, 400, { error: 'Enter a valid 10-digit mobile number.' })
      const user = db.prepare("SELECT * FROM users WHERE identifier = ? AND role = 'farmer'").get(phone)
      if (!user) return json(res, 404, { error: 'No farmer account found for this number. Please sign up first.' })
      const code = '123456' // Deterministic demo OTP clearly labelled in UI
      const exp = new Date(Date.now() + 5 * 60 * 1000).toISOString()
      db.prepare(`
        INSERT INTO demo_otps (phone, code, expires_at) VALUES (?, ?, ?)
        ON CONFLICT(phone) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at
      `).run(phone, code, exp)
      return json(res, 200, { ok: true, demoOtp: code, message: 'Demo OTP generated (simulated — no real SMS sent).' })
    }

    // Farmer simulated demo OTP verify
    if (path === '/api/auth/farmer/otp/verify' && method === 'POST') {
      const body = await readJsonBody(req)
      const phone = normalizePhone(body.phone)
      const otp = String(body.otp || '').trim()
      const rec = db.prepare('SELECT * FROM demo_otps WHERE phone = ?').get(phone)
      if (!rec || rec.code !== otp || new Date(rec.expires_at).getTime() < Date.now()) {
        return json(res, 401, { error: 'Invalid or expired demo OTP.' })
      }
      db.prepare('DELETE FROM demo_otps WHERE phone = ?').run(phone)
      const user = db.prepare("SELECT * FROM users WHERE identifier = ? AND role = 'farmer'").get(phone)
      if (!user) return json(res, 404, { error: 'Farmer account not found.' })
      const { token, cookie } = createSessionCookie(user.id)
      return json(res, 200, { user: getPublicUser(user), token }, { 'Set-Cookie': cookie })
    }

    // Admin login (Owner / Staff / Operator ONLY — NO signup!)
    if (path === '/api/auth/admin/login' && method === 'POST') {
      const body = await readJsonBody(req)
      const email = normalizeEmail(body.email)
      const password = String(body.password || '')
      const user = db
        .prepare("SELECT * FROM users WHERE identifier = ? AND role IN ('owner', 'staff', 'operator')")
        .get(email)
      if (!user || !verifyPassword(password, user.password_hash)) {
        return json(res, 401, { error: 'Invalid admin email or password.' })
      }
      const { token, cookie } = createSessionCookie(user.id)
      return json(res, 200, { user: getPublicUser(user), token }, { 'Set-Cookie': cookie })
    }

    // --- FARMER ENDPOINTS (role === 'farmer') ---
    if (path === '/api/farmer/state' && method === 'GET') {
      const sess = requireRole(req, res, ['farmer'])
      if (!sess) return
      const uid = sess.user.id
      const fields = db.prepare('SELECT id, name, village, crop, acres, landmark FROM saved_fields WHERE farmer_user_id = ?').all(uid)
      const allBookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all()
      const queuePositions = computeQueuePositions(allBookings)
      const ownBookings = allBookings.filter((b) => b.farmer_user_id === uid).map((b) => mapBooking(b, uid))
      const liveQueue = allBookings
        .filter((b) => b.status === 'Queued')
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
        .map((b) => ({
          id: b.id,
          isOwnBooking: b.farmer_user_id === uid,
          farmerLabel: b.farmer_label,
          machineTypeId: b.machine_type_id,
          village: b.village,
          date: b.date,
          slotId: b.slot_id,
          position: queuePositions[b.id],
        }))
      const billItems = db.prepare('SELECT * FROM bill_items WHERE farmer_user_id = ? ORDER BY date DESC').all(uid).map((i) => ({
        id: i.id,
        bookingId: i.booking_id,
        date: i.date,
        machineTypeId: i.machine_type_id,
        fieldName: i.field_name,
        village: i.village,
        quantity: i.quantity,
        unit: i.unit,
        rate: i.rate,
        amount: i.amount,
        paid: Boolean(i.paid),
      }))
      const payments = db.prepare('SELECT * FROM payments WHERE farmer_user_id = ? ORDER BY rowid DESC').all(uid).map((p) => ({
        id: p.id,
        date: p.date,
        amount: p.amount,
        method: p.method,
        status: p.status,
        note: p.note,
        noteHi: p.note_hi,
        smsRef: p.sms_ref,
      }))
      const toolRentals = db.prepare('SELECT * FROM tool_rentals WHERE farmer_user_id = ? ORDER BY rowid DESC').all(uid).map((r) => ({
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
      }))
      const smsLog = db.prepare('SELECT * FROM sms_log WHERE user_id = ? OR user_id IS NULL ORDER BY rowid DESC LIMIT 10').all(uid).map((s) => ({
        id: s.id,
        timestamp: s.timestamp,
        timestampHi: s.timestamp_hi,
        toPhone: s.to_phone,
        message: s.message,
        messageHi: s.message_hi,
      }))
      const fleetSummary = Object.keys(MACHINE_RATES).map((typeId) => ({
        machineTypeId: typeId,
        operationalCount: db.prepare("SELECT COUNT(*) AS c FROM fleet_units WHERE machine_type_id = ? AND status = 'Operational'").get(typeId).c,
        totalCount: db.prepare('SELECT COUNT(*) AS c FROM fleet_units WHERE machine_type_id = ?').get(typeId).c,
      }))
      return json(res, 200, {
        user: getPublicUser(sess.user),
        fields,
        ownBookings,
        queuePositions,
        liveQueue,
        billItems,
        payments,
        toolRentals,
        smsLog,
        fleetSummary,
      })
    }

    if (path === '/api/farmer/check-slot' && method === 'POST') {
      const sess = requireRole(req, res, ['farmer', 'staff'])
      if (!sess) return
      const body = await readJsonBody(req)
      const slot = TIME_SLOTS.find((s) => s.id === body.slotId) ?? TIME_SLOTS[0]
      const fleetUnits = db.prepare('SELECT * FROM fleet_units').all()
      const operators = db.prepare('SELECT * FROM operators').all()
      const existingBookings = db.prepare('SELECT * FROM bookings').all()
      const check = findFreePair({
        machineTypeId: body.machineTypeId,
        village: body.village || 'Sanwer',
        date: body.date,
        slot,
        fleetUnits,
        operators,
        existingBookings,
      })
      return json(res, 200, check)
    }

    if (path === '/api/farmer/fields' && method === 'POST') {
      const sess = requireRole(req, res, ['farmer'])
      if (!sess) return
      const body = await readJsonBody(req)
      const name = String(body.name || '').trim()
      if (!name) return json(res, 400, { error: 'Field name is required.' })
      const field = {
        id: makeId('FLD'),
        name,
        village: String(body.village || sess.user.village || 'Sanwer'),
        crop: String(body.crop || 'Wheat'),
        acres: Math.max(0.5, Number(body.acres) || 1),
        landmark: String(body.landmark || 'Main village road').trim(),
      }
      db.prepare(`
        INSERT INTO saved_fields (id, farmer_user_id, name, village, crop, acres, landmark)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(field.id, sess.user.id, field.name, field.village, field.crop, field.acres, field.landmark)
      return json(res, 201, { field })
    }

    if (path === '/api/farmer/bookings' && method === 'POST') {
      const sess = requireRole(req, res, ['farmer'])
      if (!sess) return
      const body = await readJsonBody(req)
      const field = db.prepare('SELECT * FROM saved_fields WHERE id = ? AND farmer_user_id = ?').get(body.fieldId, sess.user.id)
      if (!field) return json(res, 400, { error: 'Selected field not found.' })
      const machine = MACHINE_RATES[body.machineTypeId]
      if (!machine) return json(res, 400, { error: 'Invalid machine type.' })
      const slot = TIME_SLOTS.find((s) => s.id === body.slotId)
      if (!slot) return json(res, 400, { error: 'Invalid time slot.' })
      const date = String(body.date || addDaysISO(1))

      // ATOMIC TRANSACTION prevents double-booking across concurrent requests / devices!
      db.exec('BEGIN IMMEDIATE;')
      let createdBooking
      let wasQueued
      try {
        const fleetUnits = db.prepare('SELECT * FROM fleet_units').all()
        const operators = db.prepare('SELECT * FROM operators').all()
        const existingBookings = db.prepare('SELECT * FROM bookings').all()
        const avail = findFreePair({
          machineTypeId: body.machineTypeId,
          village: field.village,
          date,
          slot,
          fleetUnits,
          operators,
          existingBookings,
        })
        wasQueued = !avail.available
        const est = machine.rate === null ? null : machine.unit === 'hour' ? machine.rate * 3 : Math.round(machine.rate * field.acres)
        const id = makeId('BK')
        db.prepare(`
          INSERT INTO bookings (
            id, farmer_user_id, farmer_label, machine_type_id, machine_unit_id, operator_id,
            field_id, field_name, village, crop, acres, date, slot_id, start_min, end_min,
            status, created_at, estimated_amount, final_amount, farmer_confirmed,
            conflict_reason, conflict_reason_hi, straw_reaper_suggested
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?)
        `).run(
          id, sess.user.id, sess.user.name, body.machineTypeId,
          avail.assignedMachineId, avail.assignedOperatorId,
          field.id, field.name, field.village, field.crop, field.acres,
          date, slot.id, slot.startMin, slot.endMin,
          wasQueued ? 'Queued' : 'Confirmed', new Date().toISOString(), est,
          wasQueued ? avail.reason : null, wasQueued ? avail.reasonHi : null,
          body.machineTypeId === 'combine-harvester' ? 1 : 0,
        )
        const row = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id)
        createdBooking = mapBooking(row, sess.user.id)
        pushSms({
          userId: sess.user.id,
          toPhone: sess.user.phone,
          message: wasQueued
            ? `Demo SMS: ${id} joined the fair queue (${machine.name}, ${date} ${slot.label}).`
            : `Demo SMS: Booking ${id} confirmed (${machine.name}, ${avail.assignedMachineId}, ${date} ${slot.label}).`,
          messageHi: wasQueued
            ? `डेमो SMS: ${id} निष्पक्ष कतार में जुड़ गया (${machine.nameHi}, ${date} ${slot.label})।`
            : `डेमो SMS: बुकिंग ${id} पक्की हुई (${machine.nameHi}, ${date} ${slot.label})।`,
        })
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
      return json(res, 201, {
        booking: createdBooking,
        wasQueued,
        showStrawReaperSuggestion: body.machineTypeId === 'combine-harvester',
      })
    }

    // Farmer confirms operator work -> AUTO-CREATES SINGLE NO-GST BILL!
    const confirmMatch = path.match(/^\/api\/farmer\/bookings\/([^/]+)\/confirm$/)
    if (confirmMatch && method === 'POST') {
      const sess = requireRole(req, res, ['farmer'])
      if (!sess) return
      const bookingId = confirmMatch[1]
      const b = db.prepare('SELECT * FROM bookings WHERE id = ? AND farmer_user_id = ?').get(bookingId, sess.user.id)
      if (!b) return json(res, 404, { error: 'Booking not found.' })
      if (b.farmer_confirmed) return json(res, 400, { error: 'Already confirmed.' })
      if (!b.operator_report_json) return json(res, 400, { error: 'Operator has not submitted work yet.' })

      const report = JSON.parse(b.operator_report_json)
      const machine = MACHINE_RATES[b.machine_type_id]
      const rate = b.agreed_rate ?? machine?.rate ?? 1000
      const unit = machine?.unit === 'acre' ? 'acre' : 'hour'
      const qty = unit === 'hour' ? report.hoursWorked : report.completedAcres
      const amount = Math.round(qty * rate)

      db.exec('BEGIN IMMEDIATE;')
      try {
        db.prepare("UPDATE bookings SET status = 'Completed', farmer_confirmed = 1, final_amount = ? WHERE id = ?").run(amount, bookingId)
        db.prepare(`
          INSERT INTO bill_items (id, farmer_user_id, booking_id, date, machine_type_id, field_name, village, quantity, unit, rate, amount, paid)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(makeId('BILL'), sess.user.id, bookingId, b.date, b.machine_type_id, b.field_name, b.village, qty, unit, rate, amount)
        pushSms({
          userId: sess.user.id,
          toPhone: sess.user.phone,
          message: `Demo SMS: You confirmed ${bookingId} (${qty} ${unit}s). Added ${formatINR(amount)} to your single bill (No GST).`,
          messageHi: `डेमो SMS: आपने ${bookingId} (${qty} ${unit === 'hour' ? 'घंटे' : 'एकड़'}) की पुष्टि की। ${formatINR(amount)} बिल में जुड़ गया।`,
        })
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
      return json(res, 200, { ok: true, amount })
    }

    if (path === '/api/farmer/payments' && method === 'POST') {
      const sess = requireRole(req, res, ['farmer'])
      if (!sess) return
      const body = await readJsonBody(req)
      const methodName = ['Cash', 'UPI', 'After Crop Sale'].includes(body.method) ? body.method : 'UPI'
      const unpaid = db.prepare('SELECT * FROM bill_items WHERE farmer_user_id = ? AND paid = 0').all(sess.user.id)
      const totalDue = unpaid.reduce((s, i) => s + Number(i.amount), 0)
      if (totalDue <= 0) return json(res, 400, { error: 'Nothing due.' })
      const status = methodName === 'UPI' ? 'Paid' : methodName === 'Cash' ? 'Scheduled' : 'Promise Recorded'
      const smsRef = makeId('SMS')
      db.exec('BEGIN IMMEDIATE;')
      try {
        if (methodName === 'UPI' || methodName === 'Cash') {
          db.prepare('UPDATE bill_items SET paid = 1 WHERE farmer_user_id = ? AND paid = 0').run(sess.user.id)
        }
        db.prepare(`
          INSERT INTO payments (id, farmer_user_id, date, amount, method, status, note, note_hi, sms_ref)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          makeId('PAY'), sess.user.id, addDaysISO(0), totalDue, methodName, status,
          `Consolidated bill (${unpaid.length} job(s), No GST)`,
          `एकमुश्त बिल (${unpaid.length} काम, कोई GST नहीं)`,
          smsRef,
        )
        pushSms({
          userId: sess.user.id,
          toPhone: sess.user.phone,
          message: `Demo SMS (${smsRef}): ${methodName} payment of ${formatINR(totalDue)} recorded (${status}, simulated).`,
          messageHi: `डेमो SMS (${smsRef}): ${formatINR(totalDue)} का ${methodName === 'UPI' ? 'UPI (डेमो)' : methodName === 'Cash' ? 'नकद' : 'फसल बिक्री वादा'} दर्ज हुआ।`,
        })
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
      return json(res, 200, { ok: true, amount: totalDue })
    }

    if (path === '/api/farmer/rate-request' && method === 'POST') {
      const sess = requireRole(req, res, ['farmer'])
      if (!sess) return
      const body = await readJsonBody(req)
      const machine = MACHINE_RATES[body.machineTypeId] ?? MACHINE_RATES['straw-reaper']
      pushSms({
        userId: sess.user.id,
        toPhone: sess.user.phone,
        message: `Demo SMS: Rate request sent for ${machine.name}. Manager will call ${sess.user.phone}.`,
        messageHi: `डेमो SMS: ${machine.nameHi} का किराया अनुरोध भेजा गया। मैनेजर ${sess.user.phone} पर कॉल करेंगे।`,
      })
      return json(res, 200, { ok: true })
    }

    if (path === '/api/farmer/tools/rent' && method === 'POST') {
      const sess = requireRole(req, res, ['farmer'])
      if (!sess) return
      const body = await readJsonBody(req)
      const days = Math.max(1, Math.min(30, Number(body.days) || 1))
      const toolId = String(body.toolId || 'TOOL-SPR')
      const isPump = toolId === 'TOOL-PMP'
      const toolName = isPump ? 'Portable Water Pump' : 'Battery Sprayer (16L)'
      const toolNameHi = isPump ? 'पानी खींचने का पंप' : 'बैटरी स्प्रेयर (16 लीटर)'
      const due = addDaysISO(days)
      const id = makeId('TRNT')
      db.prepare(`
        INSERT INTO tool_rentals (
          id, farmer_user_id, farmer_name, tool_id, tool_name, tool_name_hi,
          daily_rate, deposit, late_fee_per_day, checkout_date, due_date, late_days,
          damage_deduction, status
        ) VALUES (?, ?, ?, ?, ?, ?, 300, 1000, 100, ?, ?, 0, 0, 'Active')
      `).run(id, sess.user.id, sess.user.name, toolId, toolName, toolNameHi, addDaysISO(0), due)
      const rent = days * 300
      pushSms({
        userId: sess.user.id,
        toPhone: sess.user.phone,
        message: `Demo SMS: ${toolName} rented for ${days} day(s). Rent ${formatINR(rent)} + ₹1,000 refundable deposit = ${formatINR(rent + 1000)}.`,
        messageHi: `डेमो SMS: ${toolNameHi} ${days} दिन के लिए लिया गया। किराया ${formatINR(rent)} + ₹1,000 वापसी योग्य जमा = ${formatINR(rent + 1000)}।`,
      })
      return json(res, 201, { ok: true, id })
    }

    // --- OPERATOR ENDPOINTS (role === 'operator', ONLY THEIR OWN ASSIGNED JOBS!) ---
    if (path === '/api/operator/jobs' && method === 'GET') {
      const sess = requireRole(req, res, ['operator'])
      if (!sess) return
      const opId = sess.user.operator_id
      const jobs = db
        .prepare("SELECT * FROM bookings WHERE operator_id = ? AND status IN ('Confirmed', 'In Progress', 'Awaiting Confirmation', 'Completed') ORDER BY date DESC, start_min ASC")
        .all(opId)
        .map((b) => mapBooking(b))
      const fleetUnits = db.prepare('SELECT * FROM fleet_units').all().map(mapFleetUnit)
      return json(res, 200, { user: getPublicUser(sess.user), jobs, fleetUnits, serverNowIso: new Date().toISOString() })
    }

    const opSubmitMatch = path.match(/^\/api\/operator\/jobs\/([^/]+)\/submit$/)
    if (opSubmitMatch && method === 'POST') {
      const sess = requireRole(req, res, ['operator'])
      if (!sess) return
      const bookingId = opSubmitMatch[1]
      const job = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId)
      if (!job) return json(res, 404, { error: 'Job not found.' })
      if (job.operator_id !== sess.user.operator_id) {
        return json(res, 403, { error: 'Forbidden: you can only submit your own assigned jobs.' })
      }
      if (job.status === 'Completed' || job.farmer_confirmed) {
        return json(res, 400, { error: 'Job is already completed.' })
      }

      // STRICT RULE: Operator cannot submit a job BEFORE its scheduled start time!
      const startTime = slotStartDateTime(job.date, job.start_min)
      if (Date.now() < startTime.getTime()) {
        return json(res, 400, {
          error: `Cannot submit before scheduled start time (${job.date}, ${TIME_SLOTS.find((s) => s.id === job.slot_id)?.label ?? ''}).`,
        })
      }

      const body = await readJsonBody(req)
      const startMeter = Number(body.startMeter) || 0
      const endMeter = Number(body.endMeter) || 0
      if (endMeter <= startMeter) {
        return json(res, 400, { error: 'End meter reading must be greater than start meter reading.' })
      }
      const hoursWorked = Math.round((endMeter - startMeter) * 10) / 10
      const completedAcres = Math.max(0.5, Number(body.completedAcres) || job.acres)
      const dieselLitres = Math.max(0, Number(body.dieselLitres) || 0)
      const dieselCost = Math.max(0, Number(body.dieselCost) || Math.round(dieselLitres * 95))
      const photoUrl = String(body.photoUrl || '/equipment/tractor-rotavator.jpg')
      const photoCaption = String(body.photoCaption || `${job.field_name} — completed`)

      const machine = MACHINE_RATES[job.machine_type_id]
      const rate = job.agreed_rate ?? machine?.rate ?? 1000
      const estFinal = machine?.unit === 'acre' ? Math.round(completedAcres * rate) : Math.round(hoursWorked * rate)

      const report = {
        startMeter,
        endMeter,
        hoursWorked,
        completedAcres,
        dieselLitres,
        dieselCost,
        photoUrl,
        photoCaption,
        photoCaptionHi: `${job.field_name} — ऑपरेटर द्वारा पूरा काम दर्ज`,
        reportedAt: 'Just now',
        reportedAtHi: 'अभी',
      }

      db.exec('BEGIN IMMEDIATE;')
      try {
        db.prepare(`
          UPDATE bookings
          SET status = 'Awaiting Confirmation', final_amount = ?, farmer_confirmed = 0, operator_report_json = ?
          WHERE id = ?
        `).run(estFinal, JSON.stringify(report), bookingId)
        db.prepare(`
          UPDATE fleet_units
          SET engine_hours = MAX(engine_hours, ?), diesel_cost_total = diesel_cost_total + ?
          WHERE id = ?
        `).run(endMeter, dieselCost, job.machine_unit_id)
        db.prepare('UPDATE operators SET hours_logged = ROUND(hours_logged + ?, 1) WHERE id = ?').run(hoursWorked, job.operator_id)
        if (job.farmer_user_id) {
          const f = db.prepare('SELECT phone FROM users WHERE id = ?').get(job.farmer_user_id)
          if (f) {
            pushSms({
              userId: job.farmer_user_id,
              toPhone: f.phone,
              message: `Demo SMS: Operator submitted ${bookingId} (${hoursWorked} hrs, ${completedAcres} ac). Please confirm in Bookings.`,
              messageHi: `डेमो SMS: ऑपरेटर ने ${bookingId} (${hoursWorked} घंटे, ${completedAcres} एकड़) पूरा किया। कृपया बुकिंग में पुष्टि करें।`,
            })
          }
        }
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
      return json(res, 200, { ok: true, report })
    }

    // --- STAFF ENDPOINTS (role === 'staff' || 'owner') ---
    if (path === '/api/staff/state' && method === 'GET') {
      const sess = requireRole(req, res, ['staff'])
      if (!sess) return
      const fleetUnits = db.prepare('SELECT * FROM fleet_units').all().map(mapFleetUnit)
      const operators = db.prepare('SELECT * FROM operators').all().map(mapOperator)
      const allBookings = db.prepare('SELECT * FROM bookings ORDER BY date ASC, start_min ASC').all()
      const queuePositions = computeQueuePositions(allBookings)
      const bookings = allBookings.map((b) => mapBooking(b))
      const requests = db.prepare('SELECT * FROM service_requests ORDER BY rowid DESC').all().map((r) => ({
        id: r.id,
        channel: r.channel,
        farmerName: r.farmer_name,
        farmerNameHi: r.farmer_name_hi,
        phone: r.phone,
        village: r.village,
        machineTypeId: r.machine_type_id,
        acres: r.acres,
        preferredDate: r.preferred_date,
        slotId: r.slot_id,
        note: r.note,
        noteHi: r.note_hi,
        status: r.status,
        receivedAt: r.received_at,
        receivedAtHi: r.received_at_hi,
      }))
      const toolRentals = db.prepare('SELECT * FROM tool_rentals ORDER BY rowid DESC').all().map((r) => ({
        id: r.id,
        farmerName: r.farmer_name,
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
      }))
      const farmers = db.prepare("SELECT id, name, phone, village FROM users WHERE role = 'farmer'").all()
      return json(res, 200, { user: getPublicUser(sess.user), fleetUnits, operators, bookings, queuePositions, requests, toolRentals, farmers })
    }

    const reqBookMatch = path.match(/^\/api\/staff\/requests\/([^/]+)\/book$/)
    if (reqBookMatch && method === 'POST') {
      const sess = requireRole(req, res, ['staff'])
      if (!sess) return
      const reqId = reqBookMatch[1]
      const sr = db.prepare("SELECT * FROM service_requests WHERE id = ? AND status = 'Pending'").get(reqId)
      if (!sr) return json(res, 404, { error: 'Pending request not found.' })
      const slot = TIME_SLOTS.find((s) => s.id === sr.slot_id) ?? TIME_SLOTS[0]
      const machine = MACHINE_RATES[sr.machine_type_id] ?? MACHINE_RATES['tractor-rotavator']

      db.exec('BEGIN IMMEDIATE;')
      let wasQueued
      let id
      try {
        const fleetUnits = db.prepare('SELECT * FROM fleet_units').all()
        const operators = db.prepare('SELECT * FROM operators').all()
        const existingBookings = db.prepare('SELECT * FROM bookings').all()
        const avail = findFreePair({
          machineTypeId: sr.machine_type_id,
          village: sr.village,
          date: sr.preferred_date,
          slot,
          fleetUnits,
          operators,
          existingBookings,
        })
        wasQueued = !avail.available
        id = makeId('BK')
        const est = machine.rate === null ? null : machine.unit === 'acre' ? machine.rate * sr.acres : machine.rate * 3
        db.prepare(`
          INSERT INTO bookings (
            id, farmer_user_id, farmer_label, machine_type_id, machine_unit_id, operator_id,
            field_id, field_name, village, crop, acres, date, slot_id, start_min, end_min,
            status, created_at, estimated_amount, final_amount, farmer_confirmed,
            conflict_reason, conflict_reason_hi
          ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 'Wheat', ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?)
        `).run(
          id, `${sr.farmer_name} (${sr.village})`, sr.machine_type_id,
          avail.assignedMachineId, avail.assignedOperatorId,
          `EXT-${sr.id}`, `${sr.farmer_name}'s Field`, sr.village, sr.acres,
          sr.preferred_date, slot.id, slot.startMin, slot.endMin,
          wasQueued ? 'Queued' : 'Confirmed', new Date().toISOString(), est,
          wasQueued ? avail.reason : null, wasQueued ? avail.reasonHi : null,
        )
        db.prepare("UPDATE service_requests SET status = 'Booked' WHERE id = ?").run(reqId)
        pushSms({
          toPhone: sr.phone,
          message: `Demo SMS (${sr.channel}): ${id} ${wasQueued ? 'queued' : 'confirmed'} for ${sr.farmer_name} (${sr.village}).`,
          messageHi: `डेमो SMS (${sr.channel}): ${sr.farmer_nameHi} (${getVillageNameHi(sr.village)}) के लिए ${id} ${wasQueued ? 'कतार में' : 'पक्का'} हुआ।`,
        })
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
      return json(res, 201, { ok: true, bookingId: id, wasQueued })
    }

    const reqDismissMatch = path.match(/^\/api\/staff\/requests\/([^/]+)\/dismiss$/)
    if (reqDismissMatch && method === 'POST') {
      const sess = requireRole(req, res, ['staff'])
      if (!sess) return
      db.prepare("UPDATE service_requests SET status = 'Dismissed' WHERE id = ?").run(reqDismissMatch[1])
      return json(res, 200, { ok: true })
    }

    if (path === '/api/staff/rain-reschedule' && method === 'POST') {
      const sess = requireRole(req, res, ['staff'])
      if (!sess) return
      const body = await readJsonBody(req)
      const dateIso = String(body.date || addDaysISO(1))
      const affected = db.prepare("SELECT * FROM bookings WHERE date = ? AND status = 'Confirmed'").all(dateIso)
      if (affected.length === 0) return json(res, 200, { moved: 0 })

      const nextDateObj = new Date(dateIso)
      nextDateObj.setDate(nextDateObj.getDate() + 1)
      const nextIso = nextDateObj.toISOString().slice(0, 10)

      db.exec('BEGIN IMMEDIATE;')
      let moved = 0
      try {
        const fleetUnits = db.prepare('SELECT * FROM fleet_units').all()
        const operators = db.prepare('SELECT * FROM operators').all()
        let existing = db.prepare('SELECT * FROM bookings').all()

        for (const b of affected) {
          let chosenSlot = TIME_SLOTS.find((s) => s.id === b.slot_id) ?? TIME_SLOTS[0]
          let avail = findFreePair({
            machineTypeId: b.machine_type_id,
            village: b.village,
            date: nextIso,
            slot: chosenSlot,
            fleetUnits,
            operators,
            existingBookings: existing,
            excludeBookingId: b.id,
          })
          if (!avail.available) {
            for (const cand of TIME_SLOTS) {
              const tryAvail = findFreePair({
                machineTypeId: b.machine_type_id,
                village: b.village,
                date: nextIso,
                slot: cand,
                fleetUnits,
                operators,
                existingBookings: existing,
                excludeBookingId: b.id,
              })
              if (tryAvail.available) {
                chosenSlot = cand
                avail = tryAvail
                break
              }
            }
          }
          const nextStatus = avail.available ? 'Confirmed' : 'Queued'
          db.prepare(`
            UPDATE bookings
            SET date = ?, slot_id = ?, start_min = ?, end_min = ?, machine_unit_id = ?, operator_id = ?, status = ?
            WHERE id = ?
          `).run(nextIso, chosenSlot.id, chosenSlot.startMin, chosenSlot.endMin, avail.assignedMachineId || b.machine_unit_id, avail.assignedOperatorId || b.operator_id, nextStatus, b.id)
          existing = db.prepare('SELECT * FROM bookings').all()
          moved += 1
        }
        pushSms({
          toPhone: '+91 81330 42707',
          message: `Demo SMS: Rain reschedule moved ${moved} booking(s) from ${dateIso} to ${nextIso}.`,
          messageHi: `डेमो SMS: बारिश के कारण ${dateIso} की ${moved} बुकिंग ${nextIso} पर शिफ्ट की गईं।`,
        })
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
      return json(res, 200, { moved, nextDate: nextIso })
    }

    if (path === '/api/staff/group-bookings' && method === 'POST') {
      const sess = requireRole(req, res, ['staff'])
      if (!sess) return
      const body = await readJsonBody(req)
      const slot = TIME_SLOTS.find((s) => s.id === body.slotId) ?? TIME_SLOTS[0]
      const totalAcres = Math.max(2, Number(body.totalAcres) || 6)
      const agreedRate = Math.max(100, Number(body.agreedRate) || 800)
      const farmerCount = Math.max(2, Number(body.farmerCount) || 2)
      const village = String(body.village || 'Sanwer')
      const groupName = String(body.groupName || 'Cluster Group').trim()
      const date = String(body.date || addDaysISO(1))

      db.exec('BEGIN IMMEDIATE;')
      let wasQueued
      let id
      try {
        const fleetUnits = db.prepare('SELECT * FROM fleet_units').all()
        const operators = db.prepare('SELECT * FROM operators').all()
        const existingBookings = db.prepare('SELECT * FROM bookings').all()
        const avail = findFreePair({
          machineTypeId: body.machineTypeId || 'seed-drill',
          village,
          date,
          slot,
          fleetUnits,
          operators,
          existingBookings,
        })
        wasQueued = !avail.available
        id = makeId('GRP')
        db.prepare(`
          INSERT INTO bookings (
            id, farmer_user_id, farmer_label, machine_type_id, machine_unit_id, operator_id,
            field_id, field_name, village, crop, acres, date, slot_id, start_min, end_min,
            status, created_at, estimated_amount, final_amount, farmer_confirmed,
            is_group_booking, group_size, agreed_rate, conflict_reason, conflict_reason_hi
          ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 'Wheat', ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 1, ?, ?, ?, ?)
        `).run(
          id, `${groupName} (${farmerCount} farmers)`, body.machineTypeId || 'seed-drill',
          avail.assignedMachineId, avail.assignedOperatorId,
          makeId('GFLD'), groupName, village, totalAcres,
          date, slot.id, slot.startMin, slot.endMin,
          wasQueued ? 'Queued' : 'Confirmed', new Date().toISOString(),
          Math.round(totalAcres * agreedRate), farmerCount, agreedRate,
          wasQueued ? avail.reason : null, wasQueued ? avail.reasonHi : null,
        )
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
      return json(res, 201, { bookingId: id, wasQueued })
    }

    if (path === '/api/staff/tools/checkout' && method === 'POST') {
      const sess = requireRole(req, res, ['staff'])
      if (!sess) return
      const body = await readJsonBody(req)
      const farmerName = String(body.farmerName || '').trim()
      if (!farmerName) return json(res, 400, { error: 'Farmer name is required.' })
      const days = Math.max(1, Number(body.days) || 2)
      const toolId = String(body.toolId || 'TOOL-SPR')
      const isPump = toolId === 'TOOL-PMP'
      const matchedFarmer = db.prepare("SELECT id FROM users WHERE role = 'farmer' AND (id = ? OR LOWER(name) = LOWER(?))").get(body.farmerUserId || '', farmerName)
      const id = makeId('TRNT')
      db.prepare(`
        INSERT INTO tool_rentals (
          id, farmer_user_id, farmer_name, tool_id, tool_name, tool_name_hi,
          daily_rate, deposit, late_fee_per_day, checkout_date, due_date, late_days,
          damage_deduction, status
        ) VALUES (?, ?, ?, ?, ?, ?, 300, 1000, 100, ?, ?, 0, 0, 'Active')
      `).run(
        id, matchedFarmer?.id ?? null, farmerName, toolId,
        isPump ? 'Portable Water Pump' : 'Battery Sprayer (16L)',
        isPump ? 'पानी खींचने का पंप' : 'बैटरी स्प्रेयर (16 लीटर)',
        addDaysISO(0), addDaysISO(days),
      )
      return json(res, 201, { ok: true, id })
    }

    const toolReturnMatch = path.match(/^\/api\/staff\/tools\/([^/]+)\/return$/)
    if (toolReturnMatch && method === 'POST') {
      const sess = requireRole(req, res, ['staff'])
      if (!sess) return
      const body = await readJsonBody(req)
      const lateDays = Math.max(0, Number(body.lateDays) || 0)
      const damageDeduction = Math.max(0, Number(body.damageDeduction) || 0)
      const damageNote = String(body.damageNote || '').trim() || null
      const r = db.prepare('SELECT * FROM tool_rentals WHERE id = ?').get(toolReturnMatch[1])
      if (!r) return json(res, 404, { error: 'Tool rental not found.' })
      db.prepare(`
        UPDATE tool_rentals
        SET status = 'Returned', returned_date = ?, late_days = ?, damage_deduction = ?, damage_note = ?, damage_note_hi = ?
        WHERE id = ?
      `).run(addDaysISO(0), lateDays, damageDeduction, damageNote, damageNote, r.id)
      const refund = Math.max(0, r.deposit - lateDays * r.late_fee_per_day - damageDeduction)
      return json(res, 200, { ok: true, refund })
    }

    // --- OWNER ENDPOINTS (role === 'owner') ---
    if (path === '/api/owner/state' && method === 'GET') {
      const sess = requireRole(req, res, ['owner'])
      if (!sess) return
      const fleetUnits = db.prepare('SELECT * FROM fleet_units').all().map(mapFleetUnit)
      const operators = db.prepare('SELECT * FROM operators').all().map(mapOperator)
      const spareParts = db.prepare('SELECT id, name, name_hi AS nameHi, qty, min_qty AS minQty, unit_cost AS unitCost FROM spare_parts').all()
      const billItems = db.prepare('SELECT machine_type_id AS machineTypeId, amount, paid, village FROM bill_items').all()
      const villageDues = computeVillageDues()
      const adminUsers = db
        .prepare("SELECT * FROM users WHERE role IN ('owner', 'staff', 'operator') ORDER BY role, name")
        .all()
        .map(getPublicUser)
      const recentBookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 12').all().map((b) => mapBooking(b))
      const smsLog = db.prepare('SELECT * FROM sms_log ORDER BY rowid DESC LIMIT 10').all().map((s) => ({
        id: s.id, timestamp: s.timestamp, timestampHi: s.timestamp_hi, toPhone: s.to_phone, message: s.message, messageHi: s.message_hi,
      }))
      return json(res, 200, {
        user: getPublicUser(sess.user),
        fleetUnits,
        operators,
        spareParts,
        billItems,
        villageDues,
        adminUsers,
        recentBookings,
        smsLog,
      })
    }

    // Owner creates Staff or Operator accounts
    if (path === '/api/admin/users' && method === 'POST') {
      const sess = requireRole(req, res, ['owner'])
      if (!sess) return
      const body = await readJsonBody(req)
      const role = body.role === 'operator' ? 'operator' : body.role === 'staff' ? 'staff' : null
      if (!role) return json(res, 400, { error: 'Owner can create only Staff or Operator accounts.' })
      const email = normalizeEmail(body.email)
      const name = String(body.name || '').trim()
      const phone = String(body.phone || '+91 98260 00000').trim()
      const password = String(body.password || '')
      if (!email.includes('@')) return json(res, 400, { error: 'Enter a valid email address.' })
      if (name.length < 2) return json(res, 400, { error: 'Enter full name.' })
      if (password.length < 6) return json(res, 400, { error: 'Password must be at least 6 characters.' })

      const exists = db.prepare('SELECT id FROM users WHERE identifier = ?').get(email)
      if (exists) return json(res, 409, { error: 'Account with this email already exists.' })

      const operatorId = role === 'operator' ? (body.operatorId || null) : null
      const id = makeId('USR')
      db.prepare(`
        INSERT INTO users (id, role, name, name_hi, identifier, phone, village, password_hash, operator_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, role, name, name, email, phone, String(body.village || 'Sanwer'), hashPassword(password), operatorId, new Date().toISOString())

      const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
      return json(res, 201, { user: getPublicUser(created) })
    }

    const breakdownMatch = path.match(/^\/api\/owner\/fleet\/([^/]+)\/breakdown$/)
    if (breakdownMatch && method === 'POST') {
      const sess = requireRole(req, res, ['owner'])
      if (!sess) return
      const u = db.prepare('SELECT * FROM fleet_units WHERE id = ?').get(breakdownMatch[1])
      if (!u) return json(res, 404, { error: 'Machine not found.' })
      const next = u.status === 'Operational' ? 'Breakdown' : 'Operational'
      db.prepare('UPDATE fleet_units SET status = ? WHERE id = ?').run(next, u.id)
      const waiting = db.prepare("SELECT COUNT(*) AS c FROM bookings WHERE machine_unit_id = ? AND status IN ('Confirmed', 'Queued', 'In Progress')").get(u.id).c
      pushSms({
        toPhone: '+91 81330 42707',
        message: next === 'Breakdown'
          ? `Demo SMS Alert: ${u.code} marked BREAKDOWN. Notified ${waiting} waiting/confirmed farmer(s).`
          : `Demo SMS: ${u.code} is back Operational and open for bookings.`,
        messageHi: next === 'Breakdown'
          ? `डेमो SMS अलर्ट: ${u.code} खराब (ब्रेकडाउन) दर्ज। ${waiting} प्रतीक्षारत किसानों को सूचित किया गया।`
          : `डेमो SMS: ${u.code} ठीक हो गई है और बुकिंग के लिए उपलब्ध है।`,
      })
      return json(res, 200, { ok: true, status: next, notified: waiting })
    }

    const serviceMatch = path.match(/^\/api\/owner\/fleet\/([^/]+)\/service$/)
    if (serviceMatch && method === 'POST') {
      const sess = requireRole(req, res, ['owner'])
      if (!sess) return
      const u = db.prepare('SELECT * FROM fleet_units WHERE id = ?').get(serviceMatch[1])
      if (!u) return json(res, 404, { error: 'Machine not found.' })
      const nextDue = Math.round(u.engine_hours + 250)
      db.prepare(`
        UPDATE fleet_units SET service_due_hours = ?, maintenance_cost_total = maintenance_cost_total + 3500, status = 'Operational' WHERE id = ?
      `).run(nextDue, u.id)
      return json(res, 200, { ok: true, nextDue })
    }

    const subsidyMatch = path.match(/^\/api\/owner\/fleet\/([^/]+)\/subsidy$/)
    if (subsidyMatch && method === 'POST') {
      const sess = requireRole(req, res, ['owner'])
      if (!sess) return
      const u = db.prepare('SELECT * FROM fleet_units WHERE id = ? AND subsidy_eligible = 1').get(subsidyMatch[1])
      if (!u) return json(res, 404, { error: 'Subsidy-eligible harvester not found.' })
      const order = ['Pending Docs', 'Applied', 'Approved', 'Disbursed']
      const next = order[(order.indexOf(u.subsidy_status || 'Pending Docs') + 1) % order.length]
      db.prepare('UPDATE fleet_units SET subsidy_status = ? WHERE id = ?').run(next, u.id)
      return json(res, 200, { ok: true, subsidyStatus: next })
    }

    const partMatch = path.match(/^\/api\/owner\/parts\/([^/]+)$/)
    if (partMatch && method === 'PATCH') {
      const sess = requireRole(req, res, ['owner'])
      if (!sess) return
      const body = await readJsonBody(req)
      const delta = Number(body.delta) || 0
      db.prepare('UPDATE spare_parts SET qty = MAX(0, qty + ?) WHERE id = ?').run(delta, partMatch[1])
      const updated = db.prepare('SELECT qty FROM spare_parts WHERE id = ?').get(partMatch[1])
      return json(res, 200, { ok: true, qty: updated?.qty ?? 0 })
    }

    return json(res, 404, { error: 'API route not found' })
  } catch (err) {
    console.error('[api error]', err)
    return json(res, 500, { error: err?.message || 'Internal server error' })
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Dharti API running at http://127.0.0.1:${PORT}`)
})
