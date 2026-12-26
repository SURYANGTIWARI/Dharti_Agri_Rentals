import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, BadgeIndianRupee, CheckCircle2, Minus, Plus, Wrench } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { RoleHeader } from '@/components/RoleHeader'
import { RoleRouteGuard } from '@/components/RoleRouteGuard'
import { formatINR, getVillageDisplayName } from '@/lib/scheduling'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/AuthContext'
import type { FleetUnit, MachineTypeId, Operator, SparePart } from '@/types/farmer'

const SUBSIDY_LABELS_HI: Record<string, string> = {
  'Pending Docs': 'दस्तावेज़ बाकी',
  Applied: 'आवेदन किया',
  Approved: 'स्वीकृत (40%)',
  Disbursed: 'राशि जारी',
}

function OwnerAppContent() {
  const { lang } = useAuth()
  const isHi = lang === 'hi'
  const [fleet, setFleet] = useState<FleetUnit[]>([])
  const [operators, setOperators] = useState<Operator[]>([])
  const [spareParts, setSpareParts] = useState<SparePart[]>([])
  const [billItems, setBillItems] = useState<{ machine_type_id: string; amount: number; paid: boolean }[]>([])
  const [villageDues, setVillageDues] = useState<{ village: string; amount: number }[]>([])
  const [notice, setNotice] = useState<string | null>(null)

  const loadState = useCallback(async () => {
    const [flRes, opRes, spRes, blRes, vdRes] = await Promise.all([
      supabase.from('fleet_units').select('*').order('code'),
      supabase.from('operators').select('*').order('id'),
      supabase.from('spare_parts').select('*').order('id'),
      supabase.from('bill_items').select('machine_type_id, amount, paid'),
      supabase.rpc('get_village_dues'),
    ])

    setFleet((flRes.data ?? []).map((u) => ({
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
    setSpareParts((spRes.data ?? []).map((p) => ({
      id: p.id, name: p.name, nameHi: p.name_hi, qty: p.qty, minQty: p.min_qty, unitCost: p.unit_cost,
    })))
    setBillItems(blRes.data ?? [])
    setVillageDues((vdRes.data ?? []).map((v: { village: string; amount: number }) => ({ village: v.village, amount: Number(v.amount) })))
  }, [])

  useEffect(() => {
    void loadState()
    const t = window.setInterval(() => void loadState(), 10000)
    return () => window.clearInterval(t)
  }, [loadState])

  const totalIncome = fleet.reduce((s, u) => s + u.baseRevenueTotal, 0) + billItems.reduce((s, b) => s + Number(b.amount), 0)
  const totalCost = fleet.reduce((s, u) => s + u.dieselCostTotal + u.maintenanceCostTotal, 0)
  const totalDues = villageDues.reduce((s, v) => s + v.amount, 0)
  const totalOpPay = operators.reduce((s, o) => s + Math.round(o.hoursLogged * o.hourlyPayRate), 0)

  const categoryChart = [
    { id: 'tractor-rotavator', name: isHi ? 'ट्रैक्टर (8)' : 'Tractors (8)' },
    { id: 'seed-drill', name: isHi ? 'सीड ड्रिल (5)' : 'Seed Drills (5)' },
    { id: 'combine-harvester', name: isHi ? 'हार्वेस्टर (2)' : 'Harvesters (2)' },
    { id: 'straw-reaper', name: isHi ? 'स्ट्रॉ रीपर (2)' : 'Reapers (2)' },
  ].map((cat) => {
    const units = fleet.filter((u) => u.machineTypeId === cat.id)
    const catBill = billItems.filter((b) => b.machine_type_id === cat.id).reduce((s, b) => s + Number(b.amount), 0)
    return {
      name: cat.name,
      income: units.reduce((s, u) => s + u.baseRevenueTotal, 0) + catBill,
      cost: units.reduce((s, u) => s + u.dieselCostTotal + u.maintenanceCostTotal, 0),
    }
  })

  const handleBreakdown = async (u: FleetUnit) => {
    const next = u.status === 'Operational' ? 'Breakdown' : 'Operational'
    await supabase.from('fleet_units').update({ status: next }).eq('id', u.id)
    setNotice(isHi ? `${u.code} स्थिति: ${next} (डेमो SMS अलर्ट)।` : `${u.code} marked ${next} (demo SMS alert).`)
    await loadState()
  }

  const handleService = async (u: FleetUnit) => {
    const nextDue = Math.round(u.engineHours + 250)
    await supabase.from('fleet_units').update({
      service_due_hours: nextDue, maintenance_cost_total: u.maintenanceCostTotal + 3500, status: 'Operational',
    }).eq('id', u.id)
    setNotice(isHi ? `${u.code} सर्विस दर्ज। अगली: ${nextDue} hrs।` : `Service logged for ${u.code}. Next due at ${nextDue} hrs.`)
    await loadState()
  }

  const handlePart = async (p: SparePart, delta: number) => {
    await supabase.from('spare_parts').update({ qty: Math.max(0, p.qty + delta) }).eq('id', p.id)
    await loadState()
  }

  const handleSubsidy = async (h: FleetUnit) => {
    const order = ['Pending Docs', 'Applied', 'Approved', 'Disbursed'] as const
    const next = order[(order.indexOf(h.subsidyStatus ?? 'Pending Docs') + 1) % order.length]
    await supabase.from('fleet_units').update({ subsidy_status: next }).eq('id', h.id)
    setNotice(isHi ? `डेमो सब्सिडी: ${SUBSIDY_LABELS_HI[next]}` : `Demo subsidy status: ${next}`)
    await loadState()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950 dark:via-emerald-950 dark:to-teal-950">
      <RoleHeader roleTitle="Owner" roleTitleHi="मालिक" />
      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900">{isHi ? 'मालिक नियंत्रण कक्ष' : 'Owner Business Console'}</h1>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{isHi ? 'लाइव Supabase डेटा' : 'Live Supabase DB'}</span>
          </div>
          <p className="text-sm text-green-700">{fleet.length} {isHi ? 'मशीनें' : 'machines'} · {operators.length} {isHi ? 'ऑपरेटर' : 'operators'}</p>
        </div>

        {notice && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-900">
            <CheckCircle2 className="size-4 text-green-600 shrink-0" /><span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'कुल आय' : 'Total Income'}</p><p className="mt-1 text-xl sm:text-2xl font-bold text-green-900 tabular-nums">{formatINR(totalIncome)}</p></CardContent></Card>
          <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'कुल खर्च' : 'Running Cost'}</p><p className="mt-1 text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">{formatINR(totalCost)}</p></CardContent></Card>
          <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'गाँववार बकाया' : 'Dues by Village'}</p><p className="mt-1 text-xl sm:text-2xl font-bold text-green-900 tabular-nums">{formatINR(totalDues)}</p></CardContent></Card>
          <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'ऑपरेटर वेतन' : 'Operator Pay'}</p><p className="mt-1 text-xl sm:text-2xl font-bold text-green-900 tabular-nums">{formatINR(totalOpPay)}</p></CardContent></Card>
        </div>

        <Card className="border-green-200">
          <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'श्रेणी अनुसार आय बनाम खर्च' : 'Income vs Running Cost'}</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" />
                  <XAxis dataKey="name" tick={{ fill: '#14532d', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#14532d', fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(value) => formatINR(Number(value) || 0)} />
                  <Legend />
                  <Bar dataKey="income" name={isHi ? 'आय (₹)' : 'Income (₹)'} fill="#16a34a" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="cost" name={isHi ? 'खर्च (₹)' : 'Running Cost (₹)'} fill="#d97706" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-green-200">
          <CardHeader><div className="flex items-center gap-2"><Wrench className="size-5 text-green-700" /><CardTitle className="text-lg text-green-900">{isHi ? 'सभी मशीनें — सर्विस व ब्रेकडाउन' : 'All Machines — Service & Breakdown'}</CardTitle></div></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {fleet.map((m) => {
              const hrsLeft = Math.max(0, Math.round(m.serviceDueHours - m.engineHours))
              const isDown = m.status === 'Breakdown'
              return (
                <div key={m.id} className={`rounded-xl border p-3.5 space-y-2 text-xs ${isDown ? 'border-red-300 bg-red-50/70' : 'border-green-200 bg-white'}`}>
                  <div className="flex justify-between gap-2">
                    <p className="font-semibold text-sm text-green-900"><span className="mr-2 font-mono text-[11px] rounded bg-green-900 text-white px-1.5 py-0.5">{m.code}</span>{isHi ? m.labelHi : m.label}</p>
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${isDown ? 'bg-red-100 text-red-800' : hrsLeft <= 35 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>{isDown ? (isHi ? 'ब्रेकडाउन' : 'Breakdown') : `${hrsLeft} hrs`}</span>
                  </div>
                  <p className="text-green-700 tabular-nums">{isHi ? 'इंजन:' : 'Engine:'} <strong>{m.engineHours}</strong>/{m.serviceDueHours} · {isHi ? 'खर्च:' : 'Cost:'} <strong>{formatINR(m.dieselCostTotal + m.maintenanceCostTotal)}</strong></p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => void handleService(m)} className="h-8 text-xs">{isHi ? 'सर्विस दर्ज' : 'Log Service'}</Button>
                    <Button size="sm" onClick={() => void handleBreakdown(m)} className={isDown ? 'h-8 text-xs bg-green-600 text-white' : 'h-8 text-xs bg-red-600 text-white gap-1'}>
                      {!isDown && <AlertTriangle className="size-3" />}{isDown ? (isHi ? 'चालू करें' : 'Restore') : (isHi ? 'ब्रेकडाउन' : 'Breakdown')}
                    </Button>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-green-200">
            <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'गाँववार बकाया' : 'Dues by Village'}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {villageDues.map((v) => (
                <div key={v.village} className="flex justify-between rounded-lg bg-green-50/60 px-3 py-2 text-sm">
                  <span>{getVillageDisplayName(v.village, lang)}</span><strong className="tabular-nums">{formatINR(v.amount)}</strong>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-green-200">
            <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'ऑपरेटर वेतन' : 'Operator Pay'}</CardTitle></CardHeader>
            <CardContent className="space-y-2 max-h-72 overflow-y-auto">
              {operators.map((op) => (
                <div key={op.id} className="flex justify-between rounded-lg bg-green-50/60 px-3 py-2 text-sm">
                  <div><p className="font-semibold text-green-900">{isHi ? op.nameHi : op.name}</p><p className="text-xs text-green-700 tabular-nums">{op.hoursLogged} hrs × {formatINR(op.hourlyPayRate)}</p></div>
                  <strong className="tabular-nums">{formatINR(Math.round(op.hoursLogged * op.hourlyPayRate))}</strong>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-green-200">
            <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'स्पेयर पार्ट्स स्टॉक' : 'Spare Parts Inventory'}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {spareParts.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-green-100 bg-white px-3 py-2 text-sm">
                  <div><p className="font-semibold text-green-900">{isHi ? p.nameHi : p.name}</p><p className={`text-xs ${p.qty < p.minQty ? 'text-amber-700 font-semibold' : 'text-green-700'}`}>{formatINR(p.unitCost)}</p></div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => void handlePart(p, -1)} className="size-8 inline-flex items-center justify-center rounded border border-green-200 cursor-pointer"><Minus className="size-3.5" /></button>
                    <span className="w-7 text-center font-bold tabular-nums">{p.qty}</span>
                    <button type="button" onClick={() => void handlePart(p, 1)} className="size-8 inline-flex items-center justify-center rounded border border-green-200 cursor-pointer"><Plus className="size-3.5" /></button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-amber-200 bg-amber-50/50">
            <CardHeader>
              <div className="flex items-center gap-2"><BadgeIndianRupee className="size-5 text-amber-700" /><CardTitle className="text-lg text-green-900">{isHi ? '40% हार्वेस्टर सब्सिडी ट्रैकर (डेमो)' : '40% Harvester Subsidy Tracker (Demo)'}</CardTitle></div>
              <CardDescription>{isHi ? 'प्रदर्शन के लिए नकली सब्सिडी ट्रैकिंग।' : 'Simulated tracker for demo only.'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {fleet.filter((u) => u.subsidyEligible).map((h) => {
                const cost = h.purchaseCost ?? 2200000
                const sub = Math.round(cost * 0.4)
                return (
                  <div key={h.id} className="rounded-lg bg-white p-3 space-y-2 border border-amber-200">
                    <div className="flex justify-between gap-2 text-sm">
                      <strong>{h.code} · {isHi ? h.labelHi : h.label}</strong>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{isHi ? (SUBSIDY_LABELS_HI[h.subsidyStatus ?? 'Pending Docs'] ?? h.subsidyStatus) : h.subsidyStatus}</span>
                    </div>
                    <p className="text-xs text-green-800 tabular-nums">{isHi ? 'कुल:' : 'Cost:'} {formatINR(cost)} · 40%: <strong>{formatINR(sub)}</strong></p>
                    <Button size="sm" onClick={() => void handleSubsidy(h)} className="bg-amber-600 hover:bg-amber-700 text-white">{isHi ? 'अगले चरण पर बढ़ाएं (डेमो)' : 'Advance Status (Demo)'}</Button>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

export function OwnerAppPage() {
  return (
    <RoleRouteGuard allowedRole="owner">
      <OwnerAppContent />
    </RoleRouteGuard>
  )
}
