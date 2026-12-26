import { useState } from 'react'
import { CheckCircle2, ReceiptText, Sprout, Smartphone, Banknote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { MACHINE_LISTINGS } from '@/data/farmerDemoData'
import { formatINR, formatShortDate, getVillageDisplayName } from '@/lib/scheduling'
import { fieldDisplayName, statusLabel } from '@/lib/farmerTranslations'
import type { PaymentMethod } from '@/types/farmer'
import { useFarmer } from '@/store/FarmerContext'

export function FarmerPaymentsPage() {
  const { billItems, payments, totalBilled, totalPaid, totalDue, recordPayment, lang, t } = useFarmer()
  const [method, setMethod] = useState<PaymentMethod>('UPI')

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900 dark:text-green-100">
          {t.payments.title}
        </h1>
        <p className="text-sm sm:text-base text-green-700 dark:text-green-300">
          {t.payments.subtitle}
        </p>
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Card className="border-green-200 dark:border-green-800 py-4 gap-1">
          <CardContent className="px-4">
            <p className="text-xs text-green-700 dark:text-green-300">{t.payments.totalBill}</p>
            <p className="mt-1 text-lg sm:text-2xl font-bold text-green-900 dark:text-green-100 tabular-nums">
              {formatINR(totalBilled)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-green-200 dark:border-green-800 py-4 gap-1">
          <CardContent className="px-4">
            <p className="text-xs text-green-700 dark:text-green-300">{t.payments.totalPaid}</p>
            <p className="mt-1 text-lg sm:text-2xl font-bold text-green-700 dark:text-green-400 tabular-nums">
              {formatINR(totalPaid)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/40 py-4 gap-1">
          <CardContent className="px-4">
            <p className="text-xs text-amber-800 dark:text-amber-300">{t.payments.balanceDue}</p>
            <p className="mt-1 text-lg sm:text-2xl font-bold text-amber-900 dark:text-amber-100 tabular-nums">
              {formatINR(totalDue)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* One Consolidated Bill — NO GST */}
      <Card className="border-green-200 dark:border-green-800">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ReceiptText className="size-5 text-green-700 dark:text-green-400" />
              <CardTitle className="text-xl text-green-900 dark:text-green-100">
                {t.payments.billTitle}
              </CardTitle>
            </div>
            <span className="inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200">
              {t.payments.noGst}
            </span>
          </div>
          <CardDescription className="text-green-700 dark:text-green-300">
            {t.home.noGstNote}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {billItems.length === 0 ? (
            <p className="text-sm text-green-700 dark:text-green-300">{t.payments.noJobs}</p>
          ) : (
            <div className="divide-y divide-green-100 rounded-xl border border-green-200 dark:divide-green-800 dark:border-green-800 overflow-hidden">
              {billItems.map((item) => {
                const m = MACHINE_LISTINGS.find((x) => x.id === item.machineTypeId)
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5 text-sm dark:bg-green-950/40"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-green-900 dark:text-green-100">
                        {lang === 'hi' ? m?.nameHi : m?.name}
                      </p>
                      <p className="text-xs text-green-700 dark:text-green-300 tabular-nums">
                        {fieldDisplayName(item.fieldName, lang)} ({getVillageDisplayName(item.village, lang)}) · {formatShortDate(item.date, lang)} · {item.quantity}{' '}
                        {t.payments.unitLabels[item.unit] ?? item.unit} × {formatINR(item.rate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-bold text-green-900 dark:text-green-100 tabular-nums">
                        {formatINR(item.amount)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.paid
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                        }`}
                      >
                        {item.paid ? t.payments.paidLabel : t.payments.dueLabel}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Pay Options */}
          {totalDue > 0 ? (
            <div className="mt-4 rounded-xl border border-green-200 bg-green-50/70 p-4 space-y-4 dark:border-green-800 dark:bg-green-950/50">
              <div className="grid gap-2.5 sm:grid-cols-3">
                {([
                  ['Cash', t.payments.cashOption, Banknote],
                  ['UPI', t.payments.upiOption, Smartphone],
                  ['After Crop Sale', t.payments.cropSaleOption, Sprout],
                ] as const).map(([val, label, Icon]) => {
                  const active = method === val
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMethod(val)}
                      className={`flex h-13 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all cursor-pointer ${
                        active
                          ? 'border-green-600 bg-green-600 text-white shadow-sm'
                          : 'border-green-200 bg-white text-green-900 hover:bg-green-50 dark:border-green-800 dark:bg-slate-900 dark:text-green-100'
                      }`}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span>{label}</span>
                    </button>
                  )
                })}
              </div>

              <p className="text-xs text-green-800 dark:text-green-200">
                {method === 'Cash'
                  ? t.payments.cashNote
                  : method === 'UPI'
                    ? t.payments.upiNote
                    : t.payments.cropSaleNote}
              </p>

              <Button
                type="button"
                size="lg"
                onClick={() => recordPayment(method)}
                className="w-full h-12 bg-amber-600 hover:bg-amber-700 text-white text-base font-semibold"
              >
                {t.payments.confirmPayment} · {formatINR(totalDue)}
              </Button>
            </div>
          ) : (
            <p className="inline-flex items-center gap-2 rounded-lg bg-green-50 px-3.5 py-2.5 text-sm font-semibold text-green-800 dark:bg-green-900/40 dark:text-green-200">
              <CheckCircle2 className="size-4" />
              {t.payments.nothingDue}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card className="border-green-200 dark:border-green-800">
        <CardHeader>
          <CardTitle className="text-lg text-green-900 dark:text-green-100">
            {t.payments.historyTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {payments.length === 0 ? (
            <p className="text-sm text-green-700 dark:text-green-300">{t.payments.noHistory}</p>
          ) : (
            payments.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-green-100 bg-green-50/50 px-4 py-3 text-sm dark:border-green-800 dark:bg-green-950/40"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-green-900 dark:text-green-100">
                    {lang === 'hi' ? (p.noteHi ?? p.note) : p.note}
                  </p>
                  <p className="text-xs text-green-700 dark:text-green-300 tabular-nums">
                    {formatShortDate(p.date, lang)} · {t.payments.methodLabels[p.method] ?? p.method} · {p.smsRef}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200">
                    {statusLabel(p.status, lang)}
                  </span>
                  <span className="font-bold text-green-900 dark:text-green-100 tabular-nums">
                    {formatINR(p.amount)}
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
