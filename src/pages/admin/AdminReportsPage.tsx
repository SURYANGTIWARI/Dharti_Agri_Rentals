import { BadgeIndianRupee, Download, Fuel, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatINR, formatShortDate, getVillageDisplayName } from '@/lib/scheduling'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

export function AdminReportsPage() {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const isOwner = user?.role === 'owner'
  const { fleetUnits, operators, dieselEntries, villageDues, advanceSubsidy } = useAdmin()

  const totalDiesel = dieselEntries.reduce((s, d) => s + d.totalCost, 0)
  const totalLitres = dieselEntries.reduce((s, d) => s + d.litres, 0)

  const handleDownloadCsv = () => {
    const header = 'Code,Label,Village,EngineHours,DieselCost,MaintenanceCost,BaseRevenue,Status\n'
    const rows = fleetUnits
      .map((u) => `${u.code},"${u.label}",${u.homeVillage},${u.engineHours},${u.dieselCostTotal},${u.maintenanceCostTotal},${u.baseRevenueTotal},${u.status}`)
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dharti-fleet-report-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleShare = async () => {
    const text = `Dharti Agri Rentals Report: ${fleetUnits.length} machines, ${operators.length} operators, ${totalLitres.toFixed(1)}L diesel (${formatINR(totalDiesel)}), Village dues ${formatINR(villageDues.reduce((s, v) => s + v.amount, 0))}.`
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
          <p className="text-sm text-green-700">{isHi ? 'प्रति मशीन व गाँव रिपोर्ट, ऑपरेटर वेतन, डीजल लॉग और 40% सब्सिडी।' : 'Per-machine & village summary, operator pay, diesel log, 40% subsidy tracker, download & share.'}</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={handleDownloadCsv} className="gap-1.5 border-green-300 text-green-900">
            <Download className="size-4" />{isHi ? 'CSV डाउनलोड' : 'Download CSV'}
          </Button>
          <Button type="button" onClick={() => void handleShare()} className="gap-1.5 bg-green-600 hover:bg-green-700 text-white">
            <Share2 className="size-4" />{isHi ? 'शेयर करें' : 'Share'}
          </Button>
        </div>
      </div>

      {/* Per-Machine Report */}
      <Card className="border-green-200">
        <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'प्रति मशीन रिपोर्ट' : 'Per-Machine Summary'}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left min-w-[560px]">
            <thead>
              <tr className="border-b border-green-200 text-green-700">
                <th className="py-2 pr-3">{isHi ? 'मशीन' : 'Machine'}</th>
                <th className="py-2 pr-3">{isHi ? 'गाँव' : 'Village'}</th>
                <th className="py-2 pr-3 text-right">{isHi ? 'घंटे' : 'Hrs'}</th>
                <th className="py-2 pr-3 text-right">{isHi ? 'आय' : 'Income'}</th>
                <th className="py-2 pr-3 text-right">{isHi ? 'डीजल+सर्विस' : 'Cost'}</th>
                <th className="py-2 text-right">{isHi ? 'शुद्ध' : 'Net'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-100 tabular-nums">
              {fleetUnits.map((u) => {
                const cost = u.dieselCostTotal + u.maintenanceCostTotal
                return (
                  <tr key={u.id}>
                    <td className="py-2 pr-3 font-medium text-green-900">{u.code} · {isHi ? u.labelHi : u.label}</td>
                    <td className="py-2 pr-3">{getVillageDisplayName(u.homeVillage, lang)}</td>
                    <td className="py-2 pr-3 text-right">{u.engineHours}</td>
                    <td className="py-2 pr-3 text-right">{formatINR(u.baseRevenueTotal)}</td>
                    <td className="py-2 pr-3 text-right text-amber-700">{formatINR(cost)}</td>
                    <td className="py-2 text-right font-semibold text-green-800">{formatINR(u.baseRevenueTotal - cost)}</td>
                  </tr>
                )
              })}
            </tbody>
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
                <div><p className="font-semibold text-green-900">{isHi ? op.nameHi : op.name}</p><p className="text-xs text-green-700 tabular-nums">{op.hoursLogged} hrs × {formatINR(op.hourlyPayRate)}</p></div>
                <strong className="tabular-nums text-green-900">{formatINR(Math.round(op.hoursLogged * op.hourlyPayRate))}</strong>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Diesel Log */}
        <Card className="border-green-200">
          <CardHeader>
            <div className="flex items-center gap-2"><Fuel className="size-5 text-amber-600" /><CardTitle className="text-lg text-green-900">{isHi ? 'डीजल प्रविष्टियाँ' : 'Diesel Entries'}</CardTitle></div>
            <CardDescription>{totalLitres.toFixed(1)} L · {formatINR(totalDiesel)}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 max-h-80 overflow-y-auto">
            {dieselEntries.map((d) => (
              <div key={d.id} className="flex justify-between rounded-lg border border-green-100 bg-white px-3 py-2 text-xs">
                <span><strong>{d.machineUnitId}</strong> · {formatShortDate(d.entryDate, lang)} · {d.litres} L</span>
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
            return (
              <div key={h.id} className="rounded-lg bg-white p-3.5 border border-amber-200 space-y-2 text-sm">
                <div className="flex justify-between"><strong>{h.code} · {isHi ? h.labelHi : h.label}</strong><span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{h.subsidyStatus}</span></div>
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
