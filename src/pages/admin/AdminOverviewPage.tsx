import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TODAY_ISO } from '@/data/farmerDemoData'
import { formatINR, getVillageDisplayName } from '@/lib/scheduling'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

type Period = 'today' | 'week' | 'season'

export function AdminOverviewPage() {
  const { lang } = useAuth()
  const isHi = lang === 'hi'
  const { fleetUnits, billItems, dieselEntries, villageDues, bookings } = useAdmin()
  const [period, setPeriod] = useState<Period>('season')

  const cutoff = (() => {
    const d = new Date(TODAY_ISO)
    if (period === 'today') return TODAY_ISO
    if (period === 'week') d.setDate(d.getDate() - 7)
    else d.setDate(d.getDate() - 120)
    return d.toISOString().slice(0, 10)
  })()

  const scopedBills = billItems.filter((b) => b.billDate >= cutoff)
  const scopedDiesel = dieselEntries.filter((d) => d.entryDate >= cutoff)

  const income = period === 'season'
    ? fleetUnits.reduce((s, u) => s + u.baseRevenueTotal, 0) + scopedBills.reduce((s, b) => s + b.amount, 0)
    : scopedBills.reduce((s, b) => s + b.amount, 0) || bookings.filter((b) => b.date >= cutoff && b.estimatedAmount).reduce((s, b) => s + (b.estimatedAmount ?? 0), 0)

  const runningCost = period === 'season'
    ? fleetUnits.reduce((s, u) => s + u.dieselCostTotal + u.maintenanceCostTotal, 0)
    : scopedDiesel.reduce((s, d) => s + d.totalCost, 0)

  const avgUtil = fleetUnits.length
    ? Math.round(fleetUnits.reduce((s, u) => s + u.utilizationPct, 0) / fleetUnits.length)
    : 0
  const totalDues = villageDues.reduce((s, v) => s + v.amount, 0)

  const chartData = [
    { id: 'tractor-rotavator', name: isHi ? 'ट्रैक्टर (8)' : 'Tractors (8)' },
    { id: 'seed-drill', name: isHi ? 'सीड ड्रिल (5)' : 'Seed Drills (5)' },
    { id: 'combine-harvester', name: isHi ? 'हार्वेस्टर (2)' : 'Harvesters (2)' },
    { id: 'straw-reaper', name: isHi ? 'स्ट्रॉ रीपर (2)' : 'Reapers (2)' },
  ].map((cat) => {
    const units = fleetUnits.filter((u) => u.machineTypeId === cat.id)
    const rev = scopedBills.filter((b) => b.machineTypeId === cat.id).reduce((s, b) => s + b.amount, 0)
    const base = period === 'season' ? units.reduce((s, u) => s + u.baseRevenueTotal, 0) : 0
    const cost = period === 'season'
      ? units.reduce((s, u) => s + u.dieselCostTotal + u.maintenanceCostTotal, 0)
      : scopedDiesel.filter((d) => units.some((u) => u.id === d.machineUnitId)).reduce((s, d) => s + d.totalCost, 0)
    return { name: cat.name, income: base + rev, cost }
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-green-900">{isHi ? 'व्यवसाय सारांश' : 'Overview'}</h1>
          <p className="text-sm text-green-700">{isHi ? 'आय, चालू खर्च, उपयोग दर और गाँववार बकाया।' : 'Income, running costs, utilisation, and dues by village.'}</p>
        </div>
        <div className="inline-flex rounded-full border border-green-200 bg-white p-1">
          {([
            ['today', isHi ? 'आज' : 'Today'],
            ['week', isHi ? 'सप्ताह' : 'Week'],
            ['season', isHi ? 'सीज़न' : 'Season'],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setPeriod(id)} className={`h-8 rounded-full px-3.5 text-xs font-semibold cursor-pointer ${period === id ? 'bg-green-600 text-white' : 'text-green-800'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'आय' : 'Income'}</p><p className="text-xl sm:text-2xl font-bold text-green-900 tabular-nums">{formatINR(income)}</p></CardContent></Card>
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'चालू खर्च' : 'Running Cost'}</p><p className="text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">{formatINR(runningCost)}</p></CardContent></Card>
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'उपयोग दर' : 'Utilisation'}</p><p className="text-xl sm:text-2xl font-bold text-green-900 tabular-nums">{avgUtil}%</p></CardContent></Card>
        <Card className="border-amber-200 bg-amber-50/40 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-amber-800">{isHi ? 'कुल बकाया' : 'Total Dues'}</p><p className="text-xl sm:text-2xl font-bold text-amber-900 tabular-nums">{formatINR(totalDues)}</p></CardContent></Card>
      </div>

      <Card className="border-green-200">
        <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'आय बनाम खर्च (फ्लीट श्रेणी)' : 'Income vs Running Cost by Fleet Group'}</CardTitle></CardHeader>
        <CardContent>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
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
        <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'गाँववार बकाया' : 'Dues by Village'}</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {villageDues.map((v) => (
            <div key={v.village} className="flex justify-between rounded-lg bg-green-50/70 px-3.5 py-2.5 text-sm">
              <span className="font-medium text-green-900">{getVillageDisplayName(v.village, lang)}</span>
              <strong className="tabular-nums text-green-900">{formatINR(v.amount)}</strong>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
