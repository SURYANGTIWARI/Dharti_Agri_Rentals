import { useState } from 'react'
import { Landmark } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { addDaysIST, getTodayIST } from '@/lib/dateUtils'
import { formatINR, formatShortDate, getVillageDisplayName } from '@/lib/scheduling'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

type Period = 'today' | 'week' | 'season'

export function AdminOverviewPage() {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const isOwner = user?.role === 'owner'
  const { fleetUnits, billItems, dieselEntries, loanEmis, waitingRatePerHour, setWaitingRate, toggleLoanEmiPaid } = useAdmin()
  const [period, setPeriod] = useState<Period>('season')
  const [rateDraft, setRateDraft] = useState<string>(String(waitingRatePerHour))

  const todayIst = getTodayIST()
  const cutoff = period === 'today' ? todayIst : period === 'week' ? addDaysIST(-7, todayIst) : addDaysIST(-120, todayIst)

  // Single source of truth: Income, Paid, Due, and Village Dues ALL come from the exact same bill_items date range!
  const scopedBills = billItems.filter((b) => b.billDate >= cutoff && b.billDate <= todayIst)
  const scopedDiesel = dieselEntries.filter((d) => d.entryDate >= cutoff && d.entryDate <= todayIst)

  const income = scopedBills.reduce((s, b) => s + b.amount, 0)
  const paidTotal = scopedBills.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0)
  const totalDues = scopedBills.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0)
  const runningCost = scopedDiesel.reduce((s, d) => s + d.totalCost, 0)
  const totalMonthlyEmi = loanEmis.reduce((s, e) => s + e.monthlyEmi, 0)

  const villageDuesMap = new Map<string, number>()
  for (const b of scopedBills) {
    if (!b.paid) villageDuesMap.set(b.village, (villageDuesMap.get(b.village) ?? 0) + b.amount)
  }
  const scopedVillageDues = Array.from(villageDuesMap.entries())
    .map(([village, amount]) => ({ village, amount }))
    .sort((a, b) => b.amount - a.amount)

  const avgUtil = fleetUnits.length
    ? Math.round(fleetUnits.reduce((s, u) => s + u.utilizationPct, 0) / fleetUnits.length)
    : 0

  const chartData = [
    { id: 'tractor-rotavator', name: isHi ? 'ट्रैक्टर (8)' : 'Tractors (8)' },
    { id: 'seed-drill', name: isHi ? 'सीड ड्रिल (5)' : 'Seed Drills (5)' },
    { id: 'combine-harvester', name: isHi ? 'हार्वेस्टर (2)' : 'Harvesters (2)' },
    { id: 'straw-reaper', name: isHi ? 'स्ट्रॉ रीपर (2)' : 'Reapers (2)' },
  ].map((cat) => {
    const units = fleetUnits.filter((u) => u.machineTypeId === cat.id)
    const rev = scopedBills.filter((b) => b.machineTypeId === cat.id).reduce((s, b) => s + b.amount, 0)
    const cost = scopedDiesel.filter((d) => units.some((u) => u.id === d.machineUnitId)).reduce((s, d) => s + d.totalCost, 0)
    return { name: cat.name, income: rev, cost }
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

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'बिल आय (समान रेंज)' : 'Billed Income'}</p><p className="text-xl sm:text-2xl font-bold text-green-900 tabular-nums">{formatINR(income)}</p></CardContent></Card>
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'चुकता (Paid)' : 'Paid'}</p><p className="text-xl sm:text-2xl font-bold text-green-700 tabular-nums">{formatINR(paidTotal)}</p></CardContent></Card>
        <Card className="border-amber-200 bg-amber-50/40 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-amber-800">{isHi ? 'बकाया (Due)' : 'Due'}</p><p className="text-xl sm:text-2xl font-bold text-amber-900 tabular-nums">{formatINR(totalDues)}</p></CardContent></Card>
        <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'डीजल खर्च' : 'Diesel Cost'}</p><p className="text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">{formatINR(runningCost)}</p></CardContent></Card>
        <Card className="border-green-200 py-4 gap-1 col-span-2 lg:col-span-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'उपयोग दर' : 'Utilisation'}</p><p className="text-xl sm:text-2xl font-bold text-green-900 tabular-nums">{avgUtil}%</p></CardContent></Card>
      </div>
      <p className="text-xs text-green-700">
        {isHi
          ? `एकल स्रोत जाँच (${cutoff} से ${todayIst} IST): चुकता ${formatINR(paidTotal)} + बकाया ${formatINR(totalDues)} = कुल आय ${formatINR(income)}।`
          : `Reconciled from bill_items (${cutoff} to ${todayIst} IST): Paid ${formatINR(paidTotal)} + Due ${formatINR(totalDues)} = Billed ${formatINR(income)}.`}
      </p>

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
        <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'गाँववार बकाया (चयनित रेंज)' : 'Dues by Village (Selected Range)'}</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {scopedVillageDues.length === 0 ? (
            <p className="text-sm text-green-700">{isHi ? 'इस अवधि में कोई बकाया नहीं।' : 'No pending dues in this range.'}</p>
          ) : scopedVillageDues.map((v) => (
            <div key={v.village} className="flex justify-between rounded-lg bg-green-50/70 px-3.5 py-2.5 text-sm">
              <span className="font-medium text-green-900">{getVillageDisplayName(v.village, lang)}</span>
              <strong className="tabular-nums text-green-900">{formatINR(v.amount)}</strong>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Owner Tractor / Harvester Loan EMIs (Demo) */}
      <Card className="border-green-200">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Landmark className="size-5 text-green-700" />
              <CardTitle className="text-lg text-green-900">{isHi ? 'ट्रैक्टर व हार्वेस्टर लोन EMI (डेमो)' : 'Tractor & Harvester Loan EMIs (Demo)'}</CardTitle>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 tabular-nums">
              {isHi ? `कुल मासिक EMI: ${formatINR(totalMonthlyEmi)}` : `Monthly Total: ${formatINR(totalMonthlyEmi)}`}
            </span>
          </div>
          <CardDescription>{isHi ? 'डेमो वित्त आंकड़े — केवल मालिक/स्टाफ के लिए।' : 'Sample demo EMI figures visible only to Owner/Staff.'}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {loanEmis.map((e) => (
            <div key={e.id} className="rounded-xl border border-green-100 bg-white p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <strong className="text-sm text-green-900">{e.machineUnitId} · {isHi ? e.lenderNameHi : e.lenderName}</strong>
                <span className={`rounded-full px-2 py-0.5 font-semibold shrink-0 ${e.paidThisMonth ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                  {e.paidThisMonth ? (isHi ? 'चुकता' : 'Paid') : (isHi ? 'बाकी' : 'Due')}
                </span>
              </div>
              <p className="text-green-800 tabular-nums">{isHi ? 'मासिक EMI:' : 'EMI:'} <strong>{formatINR(e.monthlyEmi)}</strong> · {e.remainingMonths} {isHi ? 'किस्त बाकी' : 'months left'}</p>
              <p className="text-green-700 tabular-nums">{isHi ? 'अगली तारीख:' : 'Next due:'} {formatShortDate(e.nextDueDate, lang)}</p>
              {isOwner && (
                <Button size="sm" variant="outline" onClick={() => void toggleLoanEmiPaid(e)} className="h-8 w-full text-xs">
                  {e.paidThisMonth ? (isHi ? 'बाकी चिह्नित करें' : 'Mark Due') : (isHi ? 'चुकता चिह्नित करें (डेमो)' : 'Mark Paid (Demo)')}
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Owner Waiting / Stuck-in-Mud Rate Setting */}
      {isOwner && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader>
            <CardTitle className="text-base text-green-900">{isHi ? 'इंतज़ार / कीचड़ में फंसे समय का शुल्क (मालिक सेटिंग)' : 'Waiting / Stuck-in-Mud Rate (Owner Setting)'}</CardTitle>
            <CardDescription>{isHi ? 'डिफ़ॉल्ट ₹0/घंटा है — जब तक आप दर तय न करें, किसान से कोई शुल्क नहीं लिया जाता।' : 'Defaults to ₹0/hr — waiting/mud time is never charged unless you set a rate.'}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Input type="number" min="0" max="2000" value={rateDraft} onChange={(e) => setRateDraft(e.target.value)} className="h-10 w-36 bg-white tabular-nums" />
            <Button type="button" onClick={() => void setWaitingRate(Number(rateDraft) || 0)} className="h-10 bg-amber-600 hover:bg-amber-700 text-white font-semibold">
              {isHi ? `दर सेव करें (वर्तमान: ₹${waitingRatePerHour}/घंटा)` : `Save Rate (Current: ₹${waitingRatePerHour}/hr)`}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
