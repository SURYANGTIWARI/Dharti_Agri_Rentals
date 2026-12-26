import { useEffect, useState } from 'react'
import { AlertTriangle, Fuel, Minus, Play, Plus, Pause, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { LiveFleetMap } from '@/components/LiveFleetMap'
import { getVillageDisplayName } from '@/lib/scheduling'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

export function AdminMachineryPage() {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const isOwner = user?.role === 'owner'
  const { fleetUnits, operators, farmers, bookings, spareParts, locations, toggleBreakdown, logService, updateSparePart, logDieselRefill, simulateMapTick } = useAdmin()
  const [simRunning, setSimRunning] = useState(true)
  const [refill, setRefill] = useState({ machineUnitId: 'TR-1', litres: '20', rate: '95', note: '' })

  useEffect(() => {
    if (!simRunning) return
    const timer = window.setInterval(() => simulateMapTick(), 3000)
    return () => window.clearInterval(timer)
  }, [simRunning, simulateMapTick])

  const operatorByUnit: Record<string, string> = {}
  const activeJobByUnit: Record<string, string> = {}
  for (const unit of fleetUnits) {
    const job = bookings.find((b) => b.machineUnitId === unit.id && (b.status === 'In Progress' || b.status === 'Confirmed'))
    if (job) {
      const op = operators.find((o) => o.id === job.operatorId)
      const f = farmers.find((x) => x.id === job.farmerId)
      const fLabel = isHi ? (f?.nameHi ?? job.farmerLabel) : job.farmerLabel
      operatorByUnit[unit.id] = isHi ? (op?.nameHi ?? '') : (op?.name ?? '')
      activeJobByUnit[unit.id] = `${fLabel} (${getVillageDisplayName(job.village, lang)})`
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-green-900">
            {isHi ? 'मशीनें और लाइव नक्शा' : 'Machinery & Live Fleet Map'}
          </h1>
          <p className="text-sm text-green-700">
            {isHi
              ? `सभी ${fleetUnits.length} मशीनें और उनकी वर्तमान स्थिति।`
              : `All ${fleetUnits.length} machines and their current status.`}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => setSimRunning((v) => !v)} className="border-amber-300 bg-amber-50 text-amber-900 gap-2">
          {simRunning ? <Pause className="size-4" /> : <Play className="size-4" />}
          <span>{simRunning ? (isHi ? 'डेमो चाल रोकें' : 'Pause Demo Movement') : (isHi ? 'डेमो चाल शुरू करें' : 'Resume Demo Movement')}</span>
        </Button>
      </div>

      {/* Live Fleet Map */}
      <Card className="border-green-200">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg text-green-900">{isHi ? 'फ्लीट मैप' : 'Fleet Map'}</CardTitle>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{isHi ? 'डेमो' : 'Demo'}</span>
          </div>
          <CardDescription>
            {isHi ? 'हरा: चालू · पीला: सक्रिय/चलती हुई · लाल: ब्रेकडाउन।' : 'Green: Operational · Amber: Moving/Active · Red: Breakdown.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LiveFleetMap
            fleetUnits={fleetUnits}
            locations={locations}
            lang={lang}
            operatorByUnit={operatorByUnit}
            activeJobByUnit={activeJobByUnit}
          />
        </CardContent>
      </Card>

      {/* Full Machine List */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {fleetUnits.map((u) => {
          const loc = locations.find((l) => l.machineUnitId === u.id)
          const hrsLeft = Math.max(0, Math.round(u.serviceDueHours - u.engineHours))
          const isDown = u.status === 'Breakdown'
          return (
            <Card key={u.id} className={`gap-3 py-4 ${isDown ? 'border-red-300 bg-red-50/50' : 'border-green-200'}`}>
              <CardContent className="px-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="mr-2 font-mono text-[11px] font-bold rounded bg-green-900 text-white px-1.5 py-0.5">{u.code}</span>
                    <strong className="text-sm text-green-900">{isHi ? u.labelHi : u.label}</strong>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 font-semibold shrink-0 ${isDown ? 'bg-red-100 text-red-800' : hrsLeft <= 35 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>
                    {isDown ? (isHi ? 'ब्रेकडाउन' : 'Breakdown') : (isHi ? 'चालू' : 'Operational')}
                  </span>
                </div>
                <p className="text-green-800">{isHi ? 'गाँव:' : 'Village:'} <strong>{getVillageDisplayName(u.homeVillage, lang)}</strong> · {isHi ? 'ऑपरेटर:' : 'Operator:'} {operatorByUnit[u.id] || '—'}</p>
                <p className="text-green-700">{isHi ? 'काम:' : 'Job:'} {activeJobByUnit[u.id] || (isHi ? 'उपलब्ध' : 'Standby')}</p>
                <p className="text-green-700 tabular-nums">{isHi ? 'इंजन:' : 'Engine:'} <strong>{u.engineHours}</strong> / {u.serviceDueHours} {isHi ? 'घंटे' : 'hrs'} ({hrsLeft} {isHi ? 'घंटे बाकी' : 'hrs left'})</p>
                <p className="text-green-700">
                  {isHi ? 'अपडेट:' : 'Updated:'} {loc ? new Date(loc.updatedAt).toLocaleTimeString('en-IN') : '—'}{' '}
                  {loc?.isSimulated && <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">{isHi ? 'डेमो' : 'Demo'}</span>}
                </p>
                {isOwner && (
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={() => void logService(u)} className="h-8 text-xs">{isHi ? 'सर्विस दर्ज' : 'Log Service'}</Button>
                    <Button size="sm" onClick={() => void toggleBreakdown(u)} className={isDown ? 'h-8 text-xs bg-green-600 text-white' : 'h-8 text-xs bg-red-600 text-white gap-1'}>
                      {!isDown && <AlertTriangle className="size-3" />}{isDown ? (isHi ? 'चालू करें' : 'Restore') : (isHi ? 'ब्रेकडाउन' : 'Breakdown')}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Standalone Diesel Tank Refill Entry (Owner & Staff — deduplicated) */}
      <Card className="border-green-200">
        <CardHeader>
          <div className="flex items-center gap-2"><Fuel className="size-5 text-amber-600" /><CardTitle className="text-lg text-green-900">{isHi ? 'डीजल टैंक रीफिल दर्ज करें' : 'Log Diesel Tank Refill'}</CardTitle></div>
          <CardDescription>{isHi ? 'अलग से भरा गया डीजल दर्ज करें (एक ही प्रविष्टि दो बार नहीं जुड़ती)।' : 'Record standalone tank refills against a machine (duplicate submissions are ignored).'}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const l = Number(refill.litres)
              if (!l || l <= 0) return
              void logDieselRefill({
                machineUnitId: refill.machineUnitId,
                litres: l,
                ratePerLitre: Number(refill.rate) || 95,
                note: refill.note.trim() || undefined,
              })
              setRefill((s) => ({ ...s, note: '' }))
            }}
            className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 items-end text-xs"
          >
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'मशीन' : 'Machine'}</span>
              <select value={refill.machineUnitId} onChange={(e) => setRefill((s) => ({ ...s, machineUnitId: e.target.value }))} className="h-10 w-full rounded-md border border-input bg-white px-2.5 text-sm">
                {fleetUnits.map((u) => <option key={u.id} value={u.id}>{u.code} · {isHi ? u.labelHi : u.label}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'लीटर' : 'Litres'}</span>
              <Input type="number" min="1" step="0.5" value={refill.litres} onChange={(e) => setRefill((s) => ({ ...s, litres: e.target.value }))} className="h-10 bg-white tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'दर (₹/ली)' : 'Rate (₹/L)'}</span>
              <Input type="number" min="50" step="0.5" value={refill.rate} onChange={(e) => setRefill((s) => ({ ...s, rate: e.target.value }))} className="h-10 bg-white tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'नोट / पंप' : 'Note / Pump'}</span>
              <Input value={refill.note} onChange={(e) => setRefill((s) => ({ ...s, note: e.target.value }))} placeholder={isHi ? 'पंप पर्ची #' : 'Pump slip #'} className="h-10 bg-white" />
            </label>
            <Button type="submit" className="h-10 bg-amber-600 hover:bg-amber-700 text-white font-semibold">{isHi ? 'डीजल दर्ज करें' : 'Save Refill'}</Button>
          </form>
        </CardContent>
      </Card>

      {/* Spare Parts */}
      <Card className="border-green-200">
        <CardHeader><div className="flex items-center gap-2"><Wrench className="size-5 text-green-700" /><CardTitle className="text-lg text-green-900">{isHi ? 'स्पेयर पार्ट्स स्टॉक' : 'Spare Parts Inventory'}</CardTitle></div></CardHeader>
        <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {spareParts.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-lg border border-green-100 bg-white px-3.5 py-2.5 text-sm">
              <div>
                <p className="font-semibold text-green-900">{isHi ? p.nameHi : p.name}</p>
                <p className={`text-xs ${p.qty < p.minQty ? 'text-amber-700 font-semibold' : 'text-green-700'}`}>{p.qty < p.minQty ? (isHi ? `कम स्टॉक (मिनिमम ${p.minQty})` : `Low stock (min ${p.minQty})`) : (isHi ? 'ठीक' : 'OK')}</p>
              </div>
              {isOwner ? (
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => void updateSparePart(p, -1)} className="size-7 inline-flex items-center justify-center rounded border border-green-200 cursor-pointer"><Minus className="size-3" /></button>
                  <span className="w-6 text-center font-bold tabular-nums">{p.qty}</span>
                  <button type="button" onClick={() => void updateSparePart(p, 1)} className="size-7 inline-flex items-center justify-center rounded border border-green-200 cursor-pointer"><Plus className="size-3" /></button>
                </div>
              ) : (
                <strong className="tabular-nums">{p.qty}</strong>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
