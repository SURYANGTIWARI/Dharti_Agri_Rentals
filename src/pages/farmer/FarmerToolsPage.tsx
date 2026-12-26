import { useState } from 'react'
import { Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TOOL_CATALOG } from '@/data/farmerDemoData'
import { formatINR, formatShortDate } from '@/lib/scheduling'
import { statusLabel } from '@/lib/farmerTranslations'
import { useFarmer } from '@/store/FarmerContext'

export function FarmerToolsPage() {
  const { toolRentals, rentTool, lang, t } = useFarmer()
  const [daysByTool, setDaysByTool] = useState<Record<string, number>>({})

  const getDays = (id: string) => daysByTool[id] ?? 2

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900 dark:text-green-100">
          {t.tools.title}
        </h1>
        <p className="text-sm sm:text-base text-green-700 dark:text-green-300">
          {t.tools.subtitle}
        </p>
      </div>

      {/* Tool Catalog */}
      <div className="grid gap-5 sm:grid-cols-2">
        {TOOL_CATALOG.map((tool) => {
          const days = getDays(tool.id)
          const rentAmount = tool.dailyRate * days
          const totalPayable = rentAmount + tool.deposit
          return (
            <Card key={tool.id} className="overflow-hidden gap-0 py-0 border-green-200 dark:border-green-800">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-green-100 dark:bg-green-900">
                <img
                  src={tool.image}
                  alt={tool.imageAlt}
                  className="h-full w-full object-cover object-center"
                />
                <span className="absolute right-2.5 top-2.5 inline-flex items-center rounded-full bg-green-900/90 px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm ring-1 ring-white/20 backdrop-blur-xs">
                  {formatINR(tool.dailyRate)}{t.tools.perDay}
                </span>
              </div>

              <div className="p-4 space-y-3.5">
                <CardHeader className="p-0 gap-1">
                  <CardTitle className="text-lg sm:text-xl text-green-900 dark:text-green-100">
                    {lang === 'hi' ? tool.nameHi : tool.name}
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm text-green-700 dark:text-green-300">
                    {t.tools.deposit}: {formatINR(tool.deposit)} · {t.tools.lateFee}: {formatINR(tool.lateFeePerDay)}{t.tools.perDay}
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-0 space-y-3">
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-green-50/70 px-3 py-2 text-sm dark:bg-green-950/50">
                    <span className="font-medium text-green-900 dark:text-green-100">
                      {t.tools.daysLabel}
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      {[1, 2, 3].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDaysByTool((prev) => ({ ...prev, [tool.id]: d }))}
                          className={`size-9 rounded-md text-sm font-bold transition-colors cursor-pointer ${
                            days === d
                              ? 'bg-green-600 text-white'
                              : 'border border-green-200 bg-white text-green-900 dark:border-green-800 dark:bg-slate-900 dark:text-green-100'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Rent + Refundable Deposit = Total Breakdown */}
                  <div className="rounded-lg border border-green-200 bg-white px-3.5 py-2.5 text-sm space-y-1.5 dark:border-green-800 dark:bg-slate-900/60 tabular-nums">
                    <div className="flex items-center justify-between text-green-700 dark:text-green-300">
                      <span>
                        {t.tools.rentLabel} ({days} {days === 1 ? t.tools.dayUnit : t.tools.daysUnit} × {formatINR(tool.dailyRate)})
                      </span>
                      <span className="font-semibold text-green-900 dark:text-green-100">{formatINR(rentAmount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-green-700 dark:text-green-300">
                      <span>{t.tools.deposit}</span>
                      <span className="font-semibold text-green-900 dark:text-green-100">+ {formatINR(tool.deposit)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-green-100 pt-1.5 font-bold text-green-900 dark:border-green-800 dark:text-green-100">
                      <span>{t.tools.totalPayableLabel}</span>
                      <span>{formatINR(totalPayable)}</span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="lg"
                    onClick={() => rentTool(tool.id, tool.name, tool.nameHi, days)}
                    className="w-full h-11 bg-green-600 hover:bg-green-700 text-white text-sm sm:text-base font-semibold gap-2"
                  >
                    <Wrench className="size-4" />
                    <span>
                      {t.tools.rentTool} · {formatINR(totalPayable)}
                    </span>
                  </Button>
                </CardContent>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Active & Returned Tool Rentals */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-green-900 dark:text-green-100">
          {t.tools.activeRentals}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {toolRentals.map((r) => {
            const lateFee = r.lateDays * r.lateFeePerDay
            const refund = Math.max(0, r.deposit - lateFee - r.damageDeduction)
            return (
              <Card key={r.id} className="border-green-200 dark:border-green-800">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg text-green-900 dark:text-green-100">
                        {lang === 'hi' ? r.toolNameHi : r.toolName}
                      </CardTitle>
                      <CardDescription className="text-xs font-mono text-green-700 dark:text-green-300">
                        {r.id} · {t.tools.dueDate}: {formatShortDate(r.dueDate, lang)}
                      </CardDescription>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        r.status === 'Returned'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                      }`}
                    >
                      {statusLabel(r.status, lang)}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 text-sm">
                    <div className="rounded-lg bg-green-50/70 p-3 dark:bg-green-950/50">
                      <span className="block text-xs text-green-700 dark:text-green-300">
                        {t.tools.deposit}
                      </span>
                      <span className="font-bold text-green-900 dark:text-green-100 tabular-nums">
                        {formatINR(r.deposit)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-green-50/70 p-3 dark:bg-green-950/50">
                      <span className="block text-xs text-green-700 dark:text-green-300">
                        {t.tools.lateDays} ({t.tools.demoRateNote})
                      </span>
                      <span className={`font-bold tabular-nums ${r.lateDays > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-green-900 dark:text-green-100'}`}>
                        {r.lateDays} ({formatINR(lateFee)})
                      </span>
                    </div>
                    <div className="rounded-lg bg-green-50/70 p-3 dark:bg-green-950/50">
                      <span className="block text-xs text-green-700 dark:text-green-300">
                        {t.tools.damageDeduction}
                      </span>
                      <span className="font-bold text-green-900 dark:text-green-100 tabular-nums">
                        {formatINR(r.damageDeduction)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-green-100/80 p-3 dark:bg-green-900/60">
                      <span className="block text-xs text-green-800 dark:text-green-200">
                        {t.tools.netRefund}
                      </span>
                      <span className="font-bold text-green-900 dark:text-green-100 tabular-nums">
                        {formatINR(refund)}
                      </span>
                    </div>
                  </div>

                  {r.damageNote && (
                    <p className="text-xs text-amber-800 dark:text-amber-200">
                      {lang === 'hi' ? (r.damageNoteHi ?? r.damageNote) : r.damageNote}
                    </p>
                  )}

                  {r.status === 'Active' && (
                    <p className="rounded-lg bg-green-50/70 px-3 py-2 text-xs text-green-800 dark:bg-green-950/50 dark:text-green-200">
                      {lang === 'hi'
                        ? 'औजार वापसी और जमा राशि रिफंड स्टाफ ऑफिस में दर्ज किया जाता है।'
                        : 'Tool returns and refundable deposit settlement are processed by Staff.'}
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}
