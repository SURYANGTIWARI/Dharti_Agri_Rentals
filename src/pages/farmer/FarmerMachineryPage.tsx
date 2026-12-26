import { useNavigate } from 'react-router-dom'
import { CalendarPlus, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { MACHINE_LISTINGS } from '@/data/farmerDemoData'
import { formatINR } from '@/lib/scheduling'
import { useFarmer } from '@/store/FarmerContext'

export function FarmerMachineryPage() {
  const navigate = useNavigate()
  const { lang, t, setPreselectedMachine, requestRateSms, fleetSummary } = useFarmer()

  const handleBook = (id: (typeof MACHINE_LISTINGS)[number]['id']) => {
    setPreselectedMachine(id)
    navigate('/farmer/bookings')
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900 dark:text-green-100">
          {t.machinery.title}
        </h1>
        <p className="text-sm sm:text-base text-green-700 dark:text-green-300">
          {t.machinery.subtitle}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MACHINE_LISTINGS.map((m) => {
          const priceLabel =
            m.rate === null
              ? t.machinery.askForRate
              : `${formatINR(m.rate)}${m.unit === 'hour' ? t.machinery.perHour : t.machinery.perAcre}`

          return (
            <Card
              key={m.id}
              className="flex flex-col overflow-hidden gap-0 py-0 border-green-200 dark:border-green-800"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-green-100 dark:bg-green-900">
                <img
                  src={m.image}
                  alt={m.imageAlt}
                  className="h-full w-full object-cover object-center"
                />
                <span className="absolute right-2.5 top-2.5 inline-flex items-center rounded-full bg-green-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm ring-1 ring-white/20 backdrop-blur-xs whitespace-nowrap">
                  {priceLabel}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-3 p-3.5 sm:p-4">
                <CardHeader className="p-0 gap-1">
                  <CardTitle className="text-base sm:text-lg leading-snug text-green-900 dark:text-green-100">
                    {lang === 'hi' ? m.nameHi : m.name}
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm leading-relaxed text-green-700 dark:text-green-300 line-clamp-2">
                    {lang === 'hi' ? m.shortDescHi : m.shortDesc}
                  </CardDescription>
                </CardHeader>

                <CardContent className="mt-auto p-0 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                    <span className="font-bold text-sm text-green-900 dark:text-green-100 tabular-nums">
                      {priceLabel}
                    </span>
                    {(m.includesNote || m.includesNoteHi) && (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-800 dark:bg-green-900 dark:text-green-200">
                        {lang === 'hi' ? m.includesNoteHi : m.includesNote}
                      </span>
                    )}
                  </div>
                  {(() => {
                    const summary = fleetSummary.find((f) => f.machineTypeId === m.id)
                    if (!summary) return null
                    return (
                      <p className="text-[11px] font-medium text-green-700 dark:text-green-300 tabular-nums">
                        {lang === 'hi'
                          ? `${summary.operationalCount}/${summary.totalCount} मशीनें चालू`
                          : `${summary.operationalCount}/${summary.totalCount} operational`}
                      </p>
                    )
                  })()}

                  {m.rate === null ? (
                    <Button
                      type="button"
                      size="default"
                      onClick={() => requestRateSms(m.id)}
                      className="w-full h-10 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold gap-2"
                    >
                      <Phone className="size-4" />
                      <span>{t.machinery.askForRate}</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="default"
                      onClick={() => handleBook(m.id)}
                      className="w-full h-10 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold gap-2"
                    >
                      <CalendarPlus className="size-4" />
                      <span>{t.machinery.bookThis}</span>
                    </Button>
                  )}
                </CardContent>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
