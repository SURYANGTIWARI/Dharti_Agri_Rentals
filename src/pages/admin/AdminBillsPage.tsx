import { useState } from 'react'
import { Bell, MessageCircle, RotateCcw, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getTodayIST } from '@/lib/dateUtils'
import { formatINR, formatShortDate, getVillageDisplayName } from '@/lib/scheduling'
import { fieldDisplayName, statusLabel } from '@/lib/farmerTranslations'
import { buildBillWhatsAppUrl } from '@/lib/whatsappShare'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

function computeOverdueDays(dueIso: string, todayIso: string): number {
  const dueMs = new Date(`${dueIso}T00:00:00Z`).getTime()
  const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime()
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs)) return 0
  return Math.max(0, Math.floor((todayMs - dueMs) / 86400000))
}

export function AdminBillsPage() {
  const { user, lang } = useAuth()
  const isHi = lang === 'hi'
  const isOwner = user?.role === 'owner'
  const todayIso = getTodayIST()
  const { billItems, payments, farmers, toolRentals, toolRequests, runDailyPaymentReminders, sendPaymentReminder, checkoutTool, returnTool, issueToolRequest, dismissToolRequest } = useAdmin()
  const [filter, setFilter] = useState<'all' | 'due' | 'paid'>('all')
  const [reminderBusy, setReminderBusy] = useState(false)
  const [checkout, setCheckout] = useState({ farmerId: 'FRM-01', toolId: 'TOOL-SPR', days: '2', condition: 'Good' })
  const [returns, setReturns] = useState<Record<string, { lateDays: string; damage: string; note: string; returnCondition: string }>>({})

  const visibleBills = billItems.filter((b) => (filter === 'all' ? true : filter === 'due' ? !b.paid : b.paid))
  const totalDue = billItems.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0)
  const totalPaid = billItems.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0)
  const unitLabel = (u: string) => (isHi ? (u === 'hour' ? 'घंटा' : u === 'acre' ? 'एकड़' : u) : u)
  const methodLabel = (m: string) => {
    if (!isHi) return m
    if (m === 'Cash') return 'नकद'
    if (m === 'After Crop Sale') return 'फसल बिकने के बाद'
    return m
  }
  const conditionLabel = (c?: string) => {
    const val = c ?? 'Good'
    if (!isHi) return val
    if (val === 'Good') return 'अच्छी'
    if (val === 'Minor Wear') return 'हल्की घिसावट'
    if (val === 'Needs Check') return 'जांच आवश्यक'
    if (val === 'Damaged') return 'क्षतिग्रस्त'
    return val
  }
  const farmerNameById = (id: string | undefined, fallback: string | undefined) => {
    if (!isHi) return fallback ?? id ?? ''
    const f = id ? farmers.find((x) => x.id === id) : undefined
    return f?.nameHi ?? fallback ?? id ?? ''
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-green-900">{isHi ? 'बिल और भुगतान' : 'Bills & Refunds'}</h1>
          <p className="text-sm text-green-700">{isHi ? 'चुकता/बाकी बिल (कोई GST नहीं), भुगतान माध्यम, ऑटो रिमाइंडर (दिन में 1 बार) और औजार जमा रिफंड।' : 'Paid and due bills (No GST), payment modes, auto reminders (max 1/day per farmer), and tool deposit refunds.'}</p>
        </div>
        <Button
          type="button"
          disabled={reminderBusy}
          onClick={async () => {
            setReminderBusy(true)
            try { await runDailyPaymentReminders() } finally { setReminderBusy(false) }
          }}
          className="h-10 bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-1.5 text-xs sm:text-sm"
        >
          <Bell className="size-4" />
          <span>{isHi ? 'ऑटो बकाया रिमाइंडर चलाएं (1/दिन)' : 'Run Auto Reminders (Max 1/Day)'}</span>
        </Button>
      </div>

      <div className={`grid gap-3 ${isOwner ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
        {isOwner && (
          <Card className="border-green-200 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'जमा राशि' : 'Paid Total'}</p><p className="text-xl font-bold text-green-700 tabular-nums">{formatINR(totalPaid)}</p></CardContent></Card>
        )}
        <Card className="border-amber-200 bg-amber-50/40 py-4 gap-1"><CardContent className="px-4"><p className="text-xs text-amber-800">{isHi ? 'बाकी राशि' : 'Due Total'}</p><p className="text-xl font-bold text-amber-900 tabular-nums">{formatINR(totalDue)}</p></CardContent></Card>
        <Card className={`border-green-200 py-4 gap-1 ${isOwner ? 'col-span-2 sm:col-span-1' : ''}`}><CardContent className="px-4"><p className="text-xs text-green-700">{isHi ? 'दर्ज भुगतान' : 'Payment Entries'}</p><p className="text-xl font-bold text-green-900 tabular-nums">{payments.length}</p></CardContent></Card>
      </div>

      <Card className="border-green-200">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg text-green-900">{isHi ? 'सभी बिल (कोई GST नहीं)' : 'All Bills (No GST)'}</CardTitle>
            <div className="flex gap-1.5">
              {(['all', 'due', 'paid'] as const).map((f) => (
                <button key={f} type="button" onClick={() => setFilter(f)} className={`h-8 rounded-full px-3 text-xs font-semibold cursor-pointer ${filter === f ? 'bg-green-600 text-white' : 'border border-green-200 bg-white text-green-900'}`}>
                  {f === 'all' ? (isHi ? 'सभी' : 'All') : f === 'due' ? (isHi ? 'बाकी' : 'Due') : (isHi ? 'चुकता' : 'Paid')}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {visibleBills.map((b) => {
            const farmer = farmers.find((f) => f.id === b.farmerId)
            return (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-green-100 bg-white px-3.5 py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-green-900">{farmer ? (isHi ? farmer.nameHi : farmer.name) : b.farmerId} · {fieldDisplayName(b.fieldName, lang)}</p>
                  <p className="text-xs text-green-700 tabular-nums">{getVillageDisplayName(b.village, lang)} · {formatShortDate(b.billDate, lang)} · {b.quantity} {unitLabel(b.unit)} × {formatINR(b.rate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <strong className="tabular-nums text-green-900">{formatINR(b.amount)}</strong>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${b.paid ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                    {b.paid ? (isHi ? 'चुकता' : 'Paid') : (isHi ? 'बाकी' : 'Due')}
                  </span>
                  {!b.paid && farmer && (
                    <Button size="sm" variant="outline" onClick={() => void sendPaymentReminder(farmer, b.amount)} className="h-7 text-xs gap-1">
                      <Bell className="size-3" />{isHi ? 'रिमाइंडर' : 'Remind'}
                    </Button>
                  )}
                  <Button asChild size="sm" variant="outline" className="h-7 text-xs gap-1 border-green-300 text-green-900">
                    <a
                      href={buildBillWhatsAppUrl({
                        farmerName: farmer ? (isHi ? farmer.nameHi : farmer.name) : b.farmerId,
                        village: getVillageDisplayName(b.village, lang),
                        totalBilled: b.amount,
                        totalPaid: b.paid ? b.amount : 0,
                        totalDue: b.paid ? 0 : b.amount,
                        lang,
                        phone: farmer?.phone,
                        lines: [`${b.fieldName} · ${b.quantity} ${b.unit} × ₹${b.rate} = ₹${b.amount}`],
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="size-3 text-green-600" />
                      <span>WhatsApp</span>
                    </a>
                  </Button>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Payments Log */}
      <Card className="border-green-200">
        <CardHeader><CardTitle className="text-lg text-green-900">{isHi ? 'भुगतान माध्यम व इतिहास' : 'Payment Modes & History'}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {payments.slice(0, 12).map((p) => {
            const farmer = farmers.find((f) => f.id === p.farmerId)
            return (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-green-50/50 px-3.5 py-2 text-xs">
                <span><strong>{farmer ? (isHi ? farmer.nameHi : farmer.name) : p.farmerId}</strong> · {methodLabel(p.method)} · {formatShortDate(p.paymentDate, lang)} · <span className="font-mono">{p.smsRef}</span></span>
                <strong className="text-sm text-green-900 tabular-nums">{formatINR(p.amount)}</strong>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Tool Deposit Refunds */}
      <Card className="border-green-200">
        <CardHeader>
          <div className="flex items-center gap-2"><Wrench className="size-5 text-green-700" /><CardTitle className="text-lg text-green-900">{isHi ? 'औजार चेक-आउट व जमा रिफंड' : 'Tool Check-out & Deposit Refunds'}</CardTitle></div>
          <CardDescription>{isHi ? '₹300/दिन · ₹1,000 वापसी योग्य जमा · लेट चार्ज ₹100/दिन (डेमो दर)' : '₹300/day · ₹1,000 refundable deposit · ₹100/day late fee (demo rate)'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Farmer Tool Requests (visible to Staff & Owner!) */}
          {toolRequests.filter((r) => r.status === 'Pending').length > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
              <p className="text-xs font-bold text-amber-900">
                {isHi ? 'किसानों के लंबित औजार अनुरोध' : 'Pending Farmer Tool Requests'}
              </p>
              {toolRequests.filter((r) => r.status === 'Pending').map((req) => (
                <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs border border-amber-200">
                  <span><strong>{farmerNameById(req.farmerId, req.farmerName)}</strong> · {isHi ? req.toolNameHi : req.toolName} · {req.days} {isHi ? 'दिन' : 'day(s)'}</span>
                  <div className="flex gap-1.5">
                    <Button size="sm" onClick={() => void issueToolRequest(req, 'Good')} className="h-7 text-xs bg-green-600 text-white">{isHi ? 'जारी करें' : 'Issue Tool'}</Button>
                    <Button size="sm" variant="outline" onClick={() => void dismissToolRequest(req.id)} className="h-7 text-xs">{isHi ? 'हटाएं' : 'Dismiss'}</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); void checkoutTool(checkout.farmerId, checkout.toolId, Number(checkout.days) || 2, checkout.condition) }} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 items-end text-xs">
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'किसान' : 'Farmer'}</span>
              <select value={checkout.farmerId} onChange={(e) => setCheckout((s) => ({ ...s, farmerId: e.target.value }))} className="h-10 w-full rounded-md border border-input bg-white px-2.5 text-sm">
                {farmers.map((f) => <option key={f.id} value={f.id}>{isHi ? f.nameHi : f.name} ({getVillageDisplayName(f.village, lang)})</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'औजार' : 'Tool'}</span>
              <select value={checkout.toolId} onChange={(e) => setCheckout((s) => ({ ...s, toolId: e.target.value }))} className="h-10 w-full rounded-md border border-input bg-white px-2.5 text-sm">
                <option value="TOOL-SPR">{isHi ? 'बैटरी स्प्रेयर (16L)' : 'Battery Sprayer (16L)'}</option>
                <option value="TOOL-PMP">{isHi ? 'पानी खींचने का पंप' : 'Portable Water Pump'}</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'दिन' : 'Days'}</span>
              <Input type="number" min="1" max="30" value={checkout.days} onChange={(e) => setCheckout((s) => ({ ...s, days: e.target.value }))} className="h-10 bg-white" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-green-900">{isHi ? 'चेक-आउट हालत' : 'Condition (Check-out)'}</span>
              <select value={checkout.condition} onChange={(e) => setCheckout((s) => ({ ...s, condition: e.target.value }))} className="h-10 w-full rounded-md border border-input bg-white px-2.5 text-sm">
                <option value="Good">{isHi ? 'अच्छी' : 'Good'}</option>
                <option value="Minor Wear">{isHi ? 'हल्की घिसावट' : 'Minor Wear'}</option>
                <option value="Needs Check">{isHi ? 'जांच आवश्यक' : 'Needs Check'}</option>
              </select>
            </label>
            <Button type="submit" className="h-10 bg-green-600 text-white font-semibold">{isHi ? 'औजार जारी करें' : 'Check Out'}</Button>
          </form>

          <div className="grid gap-3 md:grid-cols-2">
            {toolRentals.map((r) => {
              const autoLate = r.status === 'Active' ? computeOverdueDays(r.dueDate, todayIso) : r.lateDays
              const isOverdue = r.status === 'Active' && autoLate > 0
              const inp = returns[r.id] ?? { lateDays: String(autoLate), damage: String(r.damageDeduction), note: r.damageNote ?? '', returnCondition: r.returnCondition ?? 'Good' }
              const refund = Math.max(0, r.deposit - (Number(inp.lateDays) || 0) * r.lateFeePerDay - (Number(inp.damage) || 0))
              return (
                <div key={r.id} className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${isOverdue ? 'border-red-300 bg-red-50/40' : 'border-green-200 bg-white'}`}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <strong className="text-sm text-green-900">{isHi ? r.toolNameHi : r.toolName} · {farmerNameById(r.farmerId, r.farmerName)}</strong>
                      <p className="text-[11px] text-green-700 mt-0.5">
                        {isHi ? 'वापसी तारीख:' : 'Due:'} {formatShortDate(r.dueDate, lang)} · {isHi ? 'चेक-आउट हालत:' : 'Out:'} <strong>{conditionLabel(r.checkoutCondition)}</strong>
                        {r.returnCondition ? ` · ${isHi ? 'वापसी हालत:' : 'In:'} ${conditionLabel(r.returnCondition)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isOverdue && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-800">
                          {isHi ? `देर · ${autoLate} दिन` : `Overdue · ${autoLate}d`}
                        </span>
                      )}
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${r.status === 'Returned' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{statusLabel(r.status, lang)}</span>
                    </div>
                  </div>
                  {r.status === 'Active' ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-green-900">{isHi ? 'देरी के दिन' : 'Late days'}</span>
                          <Input type="number" min="0" value={inp.lateDays} onChange={(e) => setReturns((p) => ({ ...p, [r.id]: { ...inp, lateDays: e.target.value } }))} className="h-9 bg-white tabular-nums" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-green-900">{isHi ? 'नुकसान कटौती (₹)' : 'Damage (₹)'}</span>
                          <Input type="number" min="0" value={inp.damage} onChange={(e) => setReturns((p) => ({ ...p, [r.id]: { ...inp, damage: e.target.value } }))} className="h-9 bg-white tabular-nums" />
                        </label>
                        <label className="space-y-1 col-span-2 sm:col-span-1">
                          <span className="text-[11px] font-medium text-green-900">{isHi ? 'वापसी हालत' : 'Condition (Return)'}</span>
                          <select value={inp.returnCondition} onChange={(e) => setReturns((p) => ({ ...p, [r.id]: { ...inp, returnCondition: e.target.value } }))} className="h-9 w-full rounded-md border border-input bg-white px-2 text-xs">
                            <option value="Good">{isHi ? 'अच्छी' : 'Good'}</option>
                            <option value="Minor Wear">{isHi ? 'हल्की घिसावट' : 'Minor Wear'}</option>
                            <option value="Damaged">{isHi ? 'क्षतिग्रस्त' : 'Damaged'}</option>
                          </select>
                        </label>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-green-900">{isHi ? 'नुकसान नोट (वैकल्पिक)' : 'Damage note (optional)'}</span>
                        <Input value={inp.note} onChange={(e) => setReturns((p) => ({ ...p, [r.id]: { ...inp, note: e.target.value } }))} placeholder={isHi ? 'जैसे: टैंक में दरार' : 'e.g. Cracked tank'} className="h-9 bg-white text-xs" />
                      </label>
                      <Button size="sm" onClick={() => void returnTool(r, Number(inp.lateDays) || 0, Number(inp.damage) || 0, inp.note, inp.returnCondition)} className="w-full h-9 bg-green-600 text-white gap-1.5">
                        <RotateCcw className="size-3.5" />{isHi ? `रिफंड दर्ज (${formatINR(refund)})` : `Settle Refund (${formatINR(refund)})`}
                      </Button>
                    </>
                  ) : (
                    <p className="text-green-700 tabular-nums">{isHi ? 'रिफंड राशि:' : 'Refund settled:'} <strong>{formatINR(refund)}</strong></p>
                  )}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
