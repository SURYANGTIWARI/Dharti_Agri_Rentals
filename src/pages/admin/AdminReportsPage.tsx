import { useState } from 'react'
import { BadgeIndianRupee, Download, Fuel, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { addDaysIST, getTodayIST } from '@/lib/dateUtils'
import { formatINR, formatShortDate, getVillageDisplayName } from '@/lib/scheduling'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

type Period = 'today' | 'week' | 'season'

export function AdminReportsPage() {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const isOwner = user?.role === 'owner'
  const { fleetUnits, operators, bookings, billItems, dieselEntries, advanceSubsidy } = useAdmin()
  const [period, setPeriod] = useState<Period>('season')

  const todayIst = getTodayIST()
  const cutoff = period === 'today' ? todayIst : period === 'week' ? addDaysIST(-7, todayIst) : addDaysIST(-120, todayIst)

  // Single source of truth matching Overview & Bills: bill_items + diesel_entries in the same date range
  const scopedBills = billItems.filter((b) => b.billDate >= cutoff && b.billDate <= todayIst)
  const scopedDiesel = dieselEntries.filter((d) => d.entryDate >= cutoff && d.entryDate <= todayIst)

  const bookingUnitMap = new Map<string, string>()
  for (const bk of bookings) bookingUnitMap.set(bk.id, bk.machineUnitId)

  const fallbackUnitByType = new Map<string, string>()
  for (const u of fleetUnits) {
    if (!fallbackUnitByType.has(u.machineTypeId)) fallbackUnitByType.set(u.machineTypeId, u.id)
  }

  const perMachine = fleetUnits.map((u) => {
    const rev = scopedBills
      .filter((b) => {
        const mapped = (b.bookingId && bookingUnitMap.get(b.bookingId)) || fallbackUnitByType.get(b.machineTypeId)
        return mapped === u.id
      })
      .reduce((s, b) => s + b.amount, 0)
    const diesel = scopedDiesel.filter((d) => d.machineUnitId === u.id).reduce((s, d) => s + d.totalCost, 0)
    return { unit: u, rev, diesel, net: rev - diesel }
  })

  const totalIncome = perMachine.reduce((s, r) => s + r.rev, 0)
  const totalPaid = scopedBills.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0)
  const totalDue = scopedBills.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0)
  const totalDiesel = scopedDiesel.reduce((s, d) => s + d.totalCost, 0)
  const totalLitres = scopedDiesel.reduce((s, d) => s + d.litres, 0)
  const avgUtil = fleetUnits.length
    ? Math.round(fleetUnits.reduce((s, u) => s + u.utilizationPct, 0) / fleetUnits.length)
    : 0

  const handleDownloadCsv = () => {
    const header = 'Code,Label,Village,EngineHours,BilledIncome,DieselCost,Net,Status\n'
    const rows = perMachine
      .map(({ unit: u, rev, diesel, net }) => `${u.code},"${u.label}",${u.homeVillage},${u.engineHours},${rev},${diesel},${net},${u.status}`)
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dharti-fleet-report-${todayIst}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleShare = async () => {
    const text = `Dharti Agri Rentals (${cutoff} to ${todayIst}): Billed ${formatINR(totalIncome)} (Paid ${formatINR(totalPaid)} + Due ${formatINR(totalDue)}), Diesel ${totalLitres.toFixed(1)}L (${formatINR(totalDiesel)}), Net ${formatINR(totalIncome - totalDiesel)}.`
    if (navigator.share) {
      await navigator.share({ title: 'Dharti Agri Rentals Report', text }).catch(() => {})
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text).catch(() => {})
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-green-900">{isHi ? 'रिपोर्ट और विश्लेषण' : 'Reports'}</h1>
          <p className="text-sm text-green-700">{isHi ? 'प्रति मशीन रिपोर्ट, ऑपरेटर वेतन, डीजल लॉग और 40% सब्सिडी।' : 'Per-machine report, operator pay, diesel log, 40% subsidy tracker, download & share.'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-green-200 bg-white p-1">
            {([
              ['today', isHi ? 'आज' : 'Today'],
              ['week', isHi ? 'सप्ताह' : 'Week'],
              ['season', isHi ? 'सीज़न' : 'Season'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setPeriod(id)} className={`h-8 rounded-full px-3 text-xs font-semibold cursor-pointer ${period === id ? 'bg-green-600 text-white' : 'text-green-800'}`}>
                {label}
              </button>
            ))}
          </div>
          <Button type="button" variant="outline" onClick={handleDownloadCsv} className="gap-1.5 border-green-300 text-green-900">
            <Download className="size-4" />{isHi ? 'CSV डाउनलोड' : 'Download CSV'}
          </Button>
          <Button type="button" onClick={() => void handleShare()} className="gap-1.5 bg-green-600 hover:bg-green-700 text-white">
            <Share2 className="size-4" />{isHi ? 'शेयर करें' : 'Share'}
          </Button>
        </div>
      </div>

      {/* Per-Machine Report — exact same bill_items & diesel_entries records as Overview & Bills */}
      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-lg text-green-900">{isHi ? 'प्रति मशीन रिपोर्ट' : 'Per-Machine Summary'}</CardTitle>
          <CardDescription>
            {isHi
              ? `${cutoff} से ${todayIst}: कुल बिल ${formatINR(totalIncome)} (चुकता ${formatINR(totalPaid)} + बकाया ${formatINR(totalDue)}) · डीजल ${formatINR(totalDiesel)} · उपयोग दर ${avgUtil}%`
              : `${cutoff} to ${todayIst}: Billed ${formatINR(totalIncome)} (Paid ${formatINR(totalPaid)} + Due ${formatINR(totalDue)}) · Diesel ${formatINR(totalDiesel)} · Utilisation ${avgUtil}%`}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left min-w-[620px]">
            <thead>
              <tr className="border-b border-green-200 text-green-700">
                <th className="py-2 pr-3">{isHi ? 'मशीन' : 'Machine'}</th>
                <th className="py-2 pr-3">{isHi ? 'गाँव' : 'Village'}</th>
                <th className="py-2 pr-3 text-right">{isHi ? 'घंटे' : 'Hrs'}</th>
                <th className="py-2 pr-3 text-right">{isHi ? 'उपयोग %' : 'Util %'}</th>
                <th className="py-2 pr-3 text-right">{isHi ? 'बिल आय' : 'Billed'}</th>
                <th className="py-2 pr-3 text-right">{isHi ? 'डीजल खर्च' : 'Diesel'}</th>
                <th className="py-2 text-right">{isHi ? 'शुद्ध' : 'Net'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-100 tabular-nums">
              {perMachine.map(({ unit: u, rev, diesel, net }) => (
                <tr key={u.id}>
                  <td className="py-2 pr-3 font-medium text-green-900">{u.code} · {isHi ? u.labelHi : u.label}</td>
                  <td className="py-2 pr-3">{getVillageDisplayName(u.homeVillage, lang)}</td>
                  <td className="py-2 pr-3 text-right">{u.engineHours}</td>
                  <td className="py-2 pr-3 text-right">{u.utilizationPct}%</td>
                  <td className="py-2 pr-3 text-right">{formatINR(rev)}</td>
                  <td className="py-2 pr-3 text-right text-amber-700">{formatINR(diesel)}</td>
                  <td className={`py-2 text-right font-semibold ${net < 0 ? 'text-red-700' : 'text-green-800'}`}>{formatINR(net)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-green-200 font-bold text-green-900 tabular-nums">
                <td className="py-2.5 pr-3" colSpan={3}>{isHi ? 'कुल योग' : 'Total'}</td>
                <td className="py-2.5 pr-3 text-right">{avgUtil}%</td>
                <td className="py-2.5 pr-3 text-right">{formatINR(totalIncome)}</td>
                <td className="py-2.5 pr-3 text-right text-amber-800">{formatINR(totalDiesel)}</td>
                <td className="py-2.5 text-right">{formatINR(totalIncome - totalDiesel)}</td>
              </tr>
            </tfoot>
          </table>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Operator Pay */}
        <Card className="border-green-200">
          <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'ऑपरेटर वेतन (10)' : 'Operator Pay (10)'}</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-80 overflow-y-auto">
            {operators.map((op) => (
              <div key={op.id} className="flex justify-between rounded-lg bg-green-50/60 px-3 py-2 text-sm">
                <div><p className="font-semibold text-green-900">{isHi ? op.nameHi : op.name}</p><p className="text-xs text-green-700 tabular-nums">{op.hoursLogged} {isHi ? 'घंटे' : 'hrs'} × {formatINR(op.hourlyPayRate)}</p></div>
                <strong className="tabular-nums text-green-900">{formatINR(Math.round(op.hoursLogged * op.hourlyPayRate))}</strong>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Diesel Log */}
        <Card className="border-green-200">
          <CardHeader>
            <div className="flex items-center gap-2"><Fuel className="size-5 text-amber-600" /><CardTitle className="text-lg text-green-900">{isHi ? 'डीजल प्रविष्टियाँ' : 'Diesel Entries'}</CardTitle></div>
            <CardDescription>{totalLitres.toFixed(1)} {isHi ? 'ली.' : 'L'} · {formatINR(totalDiesel)}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 max-h-80 overflow-y-auto">
            {scopedDiesel.length === 0 ? (
              <p className="text-sm text-green-700">{isHi ? 'इस अवधि में कोई डीजल प्रविष्टि नहीं।' : 'No diesel entries in this range.'}</p>
            ) : scopedDiesel.map((d) => (
              <div key={d.id} className="flex justify-between rounded-lg border border-green-100 bg-white px-3 py-2 text-xs">
                <span><strong>{d.machineUnitId}</strong> · {formatShortDate(d.entryDate, lang)} · {d.litres} {isHi ? 'ली.' : 'L'}</span>
                <strong className="tabular-nums text-amber-800">{formatINR(d.totalCost)}</strong>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* 40% Subsidy Status */}
      <Card className="border-amber-200 bg-amber-50/50">
        <CardHeader>
          <div className="flex items-center gap-2"><BadgeIndianRupee className="size-5 text-amber-700" /><CardTitle className="text-lg text-green-900">{isHi ? '40% हार्वेस्टर सब्सिडी स्थिति (डेमो)' : '40% Harvester Subsidy Status (Demo)'}</CardTitle></div>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {fleetUnits.filter((u) => u.subsidyEligible).map((h) => {
            const cost = h.purchaseCost ?? 2200000
            const subHi: Record<string, string> = {
              'Pending Docs': 'दस्तावेज़ बाकी',
              Applied: 'आवेदन दर्ज',
              Approved: 'स्वीकृत',
              Disbursed: 'जारी',
            }
            const statusText = isHi ? (subHi[h.subsidyStatus ?? ''] ?? h.subsidyStatus) : h.subsidyStatus
            return (
              <div key={h.id} className="rounded-lg bg-white p-3.5 border border-amber-200 space-y-2 text-sm">
                <div className="flex justify-between"><strong>{h.code} · {isHi ? h.labelHi : h.label}</strong><span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{statusText}</span></div>
                <p className="text-xs text-green-800 tabular-nums">{formatINR(cost)} · 40%: <strong>{formatINR(Math.round(cost * 0.4))}</strong></p>
                {isOwner && (
                  <Button size="sm" onClick={() => void advanceSubsidy(h)} className="bg-amber-600 hover:bg-amber-700 text-white">{isHi ? 'अगला चरण (डेमो)' : 'Advance Stage (Demo)'}</Button>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
