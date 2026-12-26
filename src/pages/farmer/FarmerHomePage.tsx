import { Link } from 'react-router-dom'
import {
  Bug,
  CalendarCheck,
  CalendarPlus,
  CloudFog,
  CloudRain,
  Droplets,
  IndianRupee,
  MessageSquare,
  Phone,
  Sun,
  Tractor,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DEMO_SUPPORT_PHONE, MACHINE_LISTINGS, TODAY_ISO } from '@/data/farmerDemoData'
import {
  formatINR,
  formatShortDate,
  getSeasonForDate,
  getVillageDisplayName,
  TIME_SLOTS,
} from '@/lib/scheduling'
import { fieldDisplayName, seasonLabel, statusLabel } from '@/lib/farmerTranslations'
import { useFarmer } from '@/store/FarmerContext'

export function FarmerHomePage() {
  const { farmer, ownBookings, queuePositions, totalDue, alerts, smsLog, lang, t } = useFarmer()

  const nextBooking = ownBookings.find(
    (b) => b.status === 'Confirmed' || b.status === 'Queued' || b.status === 'In Progress',
  )
  const pendingConfirm = ownBookings.filter((b) => b.status === 'Awaiting Confirmation').length
  const nextMachine = nextBooking
    ? MACHINE_LISTINGS.find((m) => m.id === nextBooking.machineTypeId)
    : null
  const nextSlotLabel = nextBooking
    ? TIME_SLOTS.find((s) => s.id === nextBooking.slotId)?.label ?? ''
    : ''

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900 dark:text-green-100">
            {t.home.greeting}, {lang === 'hi' ? farmer.nameHi : farmer.name}
          </h1>
          <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200">
            {seasonLabel(getSeasonForDate(TODAY_ISO), lang)}
          </span>
        </div>
        <p className="text-sm sm:text-base text-green-700 dark:text-green-300">
          {getVillageDisplayName(farmer.village, lang)} · {t.home.subtitle}
        </p>
      </div>

      {/* 4 Large Mobile-First Action Buttons */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <Button
          asChild
          size="lg"
          className="h-14 sm:h-18 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[13px] sm:text-base font-semibold shadow-sm justify-start px-3 sm:px-5 min-w-0"
        >
          <Link to="/farmer/bookings" className="gap-2 sm:gap-3 min-w-0">
            <CalendarPlus className="size-4.5 sm:size-6 shrink-0" />
            <span className="leading-tight whitespace-normal">{t.home.bookMachine}</span>
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          size="lg"
          className="h-14 sm:h-18 rounded-xl bg-white/90 hover:bg-white border-green-200 text-green-900 text-[13px] sm:text-base font-semibold shadow-sm justify-start px-3 sm:px-5 min-w-0 dark:bg-green-950/60 dark:border-green-800 dark:text-green-100"
        >
          <Link to="/farmer/bookings#my-bookings" className="gap-2 sm:gap-3 min-w-0">
            <CalendarCheck className="size-4.5 sm:size-6 shrink-0 text-green-700 dark:text-green-400" />
            <span className="leading-tight whitespace-normal">{t.home.myBookings}</span>
          </Link>
        </Button>

        <Button
          asChild
          size="lg"
          className="h-14 sm:h-18 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[13px] sm:text-base font-semibold shadow-sm justify-start px-3 sm:px-5 min-w-0"
        >
          <Link to="/farmer/payments" className="gap-2 sm:gap-3 min-w-0">
            <IndianRupee className="size-4.5 sm:size-6 shrink-0" />
            <span className="leading-tight whitespace-normal">{t.home.payDues}</span>
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          size="lg"
          className="h-14 sm:h-18 rounded-xl bg-white/90 hover:bg-white border-green-200 text-green-900 text-[13px] sm:text-base font-semibold shadow-sm justify-start px-3 sm:px-5 min-w-0 dark:bg-green-950/60 dark:border-green-800 dark:text-green-100"
        >
          <a href={`tel:${DEMO_SUPPORT_PHONE}`} className="gap-2 sm:gap-3 min-w-0">
            <Phone className="size-4.5 sm:size-6 shrink-0 text-blue-700 dark:text-blue-400" />
            <span className="leading-tight whitespace-normal">{t.home.callUs}</span>
          </a>
        </Button>
      </div>

      {/* Next Booking & Amount Due */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="border-green-200 dark:border-green-800">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900">
                  <Tractor className="size-5 text-green-700 dark:text-green-400" />
                </div>
                <CardTitle className="text-green-900 dark:text-green-100">
                  {t.home.nextBooking}
                </CardTitle>
              </div>
              {nextBooking && (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200">
                  {statusLabel(nextBooking.status, lang)}
                  {nextBooking.status === 'Queued' && queuePositions[nextBooking.id]
                    ? ` #${queuePositions[nextBooking.id]}`
                    : ''}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {nextBooking && nextMachine ? (
              <>
                <div>
                  <p className="text-lg font-bold text-green-900 dark:text-green-100">
                    {lang === 'hi' ? nextMachine.nameHi : nextMachine.name}
                  </p>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    {fieldDisplayName(nextBooking.fieldName, lang)} ({nextBooking.acres} {t.bookings.acresShort} · {getVillageDisplayName(nextBooking.village, lang)})
                  </p>
                </div>
                <p className="text-sm font-medium text-green-800 dark:text-green-200 tabular-nums">
                  {formatShortDate(nextBooking.date, lang)} · {nextSlotLabel}
                </p>
                {pendingConfirm > 0 && (
                  <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-200">
                    {lang === 'hi'
                      ? `${pendingConfirm} काम की पुष्टि बाकी है (घंटे, रकबा व फोटो देखें)`
                      : `${pendingConfirm} completed job waiting for your confirmation`}
                  </p>
                )}
                <Button asChild variant="outline" size="sm" className="border-green-200 text-green-900 hover:bg-green-50 dark:border-green-800 dark:text-green-100">
                  <Link to="/farmer/bookings#my-bookings">{t.home.viewAll}</Link>
                </Button>
              </>
            ) : (
              <p className="text-sm text-green-700 dark:text-green-300">{t.home.noNextBooking}</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-green-200 dark:border-green-800">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900">
                <IndianRupee className="size-5 text-amber-700 dark:text-amber-400" />
              </div>
              <div>
                <CardTitle className="text-green-900 dark:text-green-100">
                  {t.home.amountDue}
                </CardTitle>
                <CardDescription className="text-green-700/80 dark:text-green-300/80">
                  {t.home.noGstNote}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-3xl sm:text-4xl font-bold tracking-tight text-green-900 dark:text-green-100 tabular-nums">
              {formatINR(totalDue)}
            </p>
            <p className="text-sm text-green-700 dark:text-green-300">
              {totalDue > 0
                ? lang === 'hi'
                  ? 'नकद, UPI (डेमो) या फसल बिकने के बाद भुगतान करें।'
                  : 'Pay by Cash, UPI (demo), or after your crop sale.'
                : t.home.allPaid}
            </p>
            <Button
              asChild
              size="lg"
              className={totalDue > 0 ? 'w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white' : 'w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white'}
            >
              <Link to="/farmer/payments">{totalDue > 0 ? t.home.payDues : t.home.viewAll}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Seasonal Farm & Weather Alerts */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-green-900 dark:text-green-100">
            {t.home.alertsTitle}
          </h2>
          <span className="text-xs font-medium text-green-700 dark:text-green-300">
            {formatShortDate(TODAY_ISO, lang)} · {seasonLabel(getSeasonForDate(TODAY_ISO), lang)}
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {alerts.map((alert) => {
            const isWarn = alert.severity === 'warning'
            const AlertIcon =
              alert.type === 'rain'
                ? CloudRain
                : alert.type === 'fog'
                  ? CloudFog
                  : alert.type === 'heat'
                    ? Sun
                    : alert.type === 'irrigation'
                      ? Droplets
                      : Bug
            return (
              <Card
                key={alert.id}
                className={
                  isWarn
                    ? 'border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/40'
                    : 'border-blue-200 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/40'
                }
              >
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${
                        isWarn
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                      }`}
                    >
                      <AlertIcon className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-green-900 dark:text-green-100 leading-snug">
                        {lang === 'hi' ? alert.titleHi : alert.title}
                      </CardTitle>
                      <p className="mt-1 text-xs text-green-700/80 dark:text-green-300/80">
                        {lang === 'hi' ? alert.issuedAtHi : alert.issuedAt}
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="text-green-800 dark:text-green-200">
                    {lang === 'hi' ? alert.summaryHi : alert.summary}
                  </p>
                  <p className="font-medium text-green-900 dark:text-green-100">
                    {lang === 'hi' ? alert.actionHintHi : alert.actionHint}
                  </p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Compact Recent Simulated SMS Preview */}
      <Card className="border-green-200 dark:border-green-800">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <MessageSquare className="size-5 text-green-700 dark:text-green-400" />
            <CardTitle className="text-base text-green-900 dark:text-green-100">
              {t.home.smsLogTitle}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {smsLog.slice(0, 2).map((sms) => (
            <div
              key={sms.id}
              className="rounded-lg border border-green-100 bg-green-50/60 px-3.5 py-2.5 text-sm dark:border-green-800 dark:bg-green-950/50"
            >
              <p className="text-green-900 dark:text-green-100">
                {lang === 'hi' ? (sms.messageHi ?? sms.message) : sms.message}
              </p>
              <p className="mt-1 text-xs text-green-700/80 dark:text-green-300/80 tabular-nums">
                {sms.toPhone} · {lang === 'hi' ? (sms.timestampHi ?? sms.timestamp) : sms.timestamp}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
