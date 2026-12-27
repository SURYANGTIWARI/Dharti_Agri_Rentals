import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  Sprout,
  Users,
  Volume2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  MACHINE_LISTINGS,
  TOMORROW_ISO,
} from '@/data/farmerDemoData'
import { DISTRICT_BIGHA_PRESETS, bighaToAcres } from '@/lib/bigha'
import { getTodayIST, isPastDateIST, isSlotPastIST } from '@/lib/dateUtils'
import {
  INDORE_VILLAGES,
  TIME_SLOTS,
  estimateMachineAmount,
  formatINR,
  formatShortDate,
  getSlotLabel,
  getVillageDisplayName,
} from '@/lib/scheduling'
import { speakHindi } from '@/lib/speech'
import {
  cropLabel,
  fieldDisplayName,
  landmarkDisplayName,
  statusLabel,
} from '@/lib/farmerTranslations'
import type { MachineTypeId } from '@/types/farmer'
import {
  useFarmer,
  type BatchAvailabilityResult,
  type BatchBookingResult,
} from '@/store/FarmerContext'

export function FarmerBookingsPage() {
  const {
    lang,
    t,
    fields,
    ownBookings,
    queuePositions,
    liveQueue,
    preselectedMachine,
    setPreselectedMachine,
    addField,
    checkOrderAvailability,
    createBookingBatch,
    requestRateSms,
    confirmOperatorWork,
    selectedVillage,
  } = useFarmer()

  const todayIST = getTodayIST()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [quantities, setQuantities] = useState<Record<MachineTypeId, number>>(() => {
    const initial: Record<MachineTypeId, number> = {
      'tractor-rotavator': 0,
      'seed-drill': 0,
      'combine-harvester': 0,
      'straw-reaper': 0,
    }
    initial[preselectedMachine ?? 'tractor-rotavator'] = 1
    return initial
  })
  const [fieldId, setFieldId] = useState<string>(fields[0]?.id ?? '')
  const [date, setDate] = useState<string>(TOMORROW_ISO)
  const [slotId, setSlotId] = useState<string>(TIME_SLOTS[0].id)
  const [showAddField, setShowAddField] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [orderAvailability, setOrderAvailability] = useState<BatchAvailabilityResult | null>(null)
  const [bighaDistrict, setBighaDistrict] = useState<string>('indore')
  const [bighaInput, setBighaInput] = useState<string>('')
  const [lastOrderConfirmation, setLastOrderConfirmation] = useState<{
    date: string
    slotLabel: string
    result: BatchBookingResult
  } | null>(null)
  const [newField, setNewField] = useState({
    name: '',
    village: selectedVillage,
    crop: 'Wheat',
    acres: '2',
    landmark: '',
  })
  const [strawSuggestVisible, setStrawSuggestVisible] = useState(false)

  useEffect(() => {
    if (!fieldId && fields[0]?.id) {
      setFieldId(fields[0].id)
    }
  }, [fields, fieldId])

  const selectedItems = useMemo(
    () =>
      MACHINE_LISTINGS.filter((m) => (quantities[m.id] ?? 0) > 0).map((m) => ({
        machine: m,
        machineTypeId: m.id,
        quantity: quantities[m.id] ?? 0,
      })),
    [quantities],
  )
  const totalSelectedCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0)
  const selectedField = fields.find((f) => f.id === fieldId) ?? fields[0]
  const currentSlot = TIME_SLOTS.find((s) => s.id === slotId) ?? TIME_SLOTS[0]
  const selectedDatePast = isPastDateIST(date)
  const selectedSlotPast = isSlotPastIST(date, currentSlot.startMin)

  const handleDateChange = (nextDate: string) => {
    setBookingError(null)
    setDate(nextDate)
    if (isSlotPastIST(nextDate, currentSlot.startMin)) {
      const nextValid = TIME_SLOTS.find((s) => !isSlotPastIST(nextDate, s.startMin))
      if (nextValid) setSlotId(nextValid.id)
    }
  }

  const updateQty = (id: MachineTypeId, delta: number) => {
    setBookingError(null)
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(5, (prev[id] ?? 0) + delta)),
    }))
  }

  useEffect(() => {
    if (!selectedField || selectedItems.length === 0) {
      setOrderAvailability(null)
      return
    }
    let cancelled = false
    void checkOrderAvailability({
      items: selectedItems.map((i) => ({ machineTypeId: i.machineTypeId, quantity: i.quantity })),
      village: selectedField.village,
      date,
      slotId,
    })
      .then((res) => {
        if (!cancelled) setOrderAvailability(res)
      })
      .catch(() => {
        if (!cancelled) setOrderAvailability(null)
      })
    return () => {
      cancelled = true
    }
  }, [selectedItems, selectedField, date, slotId, checkOrderAvailability, ownBookings.length])

  const hasAskForRate = selectedItems.some((i) => i.machine.rate === null)
  const estimateTotal = useMemo(() => {
    if (!selectedField) return null
    let total = 0
    let anyPriced = false
    for (const item of selectedItems) {
      const perUnit = estimateMachineAmount(item.machine.rate, item.machine.unit, selectedField.acres, slotId)
      if (perUnit !== null) {
        total += perUnit * item.quantity
        anyPriced = true
      }
    }
    return anyPriced ? total : null
  }, [selectedItems, selectedField, slotId])

  const handleSaveField = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newField.name.trim()) return
    const saved = await addField({
      name: newField.name.trim(),
      village: newField.village,
      crop: newField.crop,
      acres: Math.max(0.5, Number(newField.acres) || 1),
      landmark: newField.landmark.trim() || 'Main village road',
    })
    setFieldId(saved.id)
    setNewField({ name: '', village: selectedVillage, crop: 'Wheat', acres: '2', landmark: '' })
    setShowAddField(false)
  }

  const handleSubmitBooking = async () => {
    if (!selectedField || submitting || selectedItems.length === 0) return
    if (selectedDatePast || selectedSlotPast) {
      setBookingError(
        lang === 'hi'
          ? 'पिछली तारीख या बीत चुके समय स्लॉट की बुकिंग नहीं हो सकती (भारत समय)।'
          : 'Past date or past time slot cannot be booked (India time).',
      )
      return
    }
    setSubmitting(true)
    setBookingError(null)
    try {
      const res = await createBookingBatch({
        items: selectedItems.map((i) => ({ machineTypeId: i.machineTypeId, quantity: i.quantity })),
        fieldId: selectedField.id,
        date,
        slotId,
      })
      setPreselectedMachine(null)
      setStrawSuggestVisible(res.showStrawReaperSuggestion)
      setLastOrderConfirmation({
        date,
        slotLabel: getSlotLabel(slotId, lang),
        result: res,
      })
      setStep(1)
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-green-900 dark:text-green-100">
          {t.bookings.title}
        </h1>
        <p className="text-sm sm:text-base text-green-700 dark:text-green-300">
          {t.bookings.subtitle}
        </p>
      </div>

      {/* Booking Order Confirmation Card (one row per machine) */}
      {lastOrderConfirmation && (
        <Card className={`border-green-300 ${lastOrderConfirmation.result.queuedCount > 0 ? 'bg-amber-50/70' : 'bg-green-50'} dark:border-green-700 dark:bg-green-950/50`}>
          <CardContent className="space-y-2.5 py-3 text-sm text-green-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="font-bold">
                  {lang === 'hi'
                    ? `${lastOrderConfirmation.result.confirmedCount} बुकिंग पक्की${lastOrderConfirmation.result.queuedCount > 0 ? `, ${lastOrderConfirmation.result.queuedCount} कतार में` : ''}`
                    : `${lastOrderConfirmation.result.confirmedCount} booking(s) confirmed${lastOrderConfirmation.result.queuedCount > 0 ? `, ${lastOrderConfirmation.result.queuedCount} queued` : ''}`}
                </p>
                <p className="text-xs text-green-800">
                  {formatShortDate(lastOrderConfirmation.date, lang)} · {lastOrderConfirmation.slotLabel}
                  {lastOrderConfirmation.result.totalEstimate !== null
                    ? ` · ${lang === 'hi' ? 'कुल अनुमान' : 'Total est.'}: ${formatINR(lastOrderConfirmation.result.totalEstimate)}${lastOrderConfirmation.result.hasAskForRate ? ' +' : ''}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    speakHindi(
                      `आपकी ${lastOrderConfirmation.result.confirmedCount} बुकिंग पक्की हुई हैं${lastOrderConfirmation.result.queuedCount > 0 ? ` और ${lastOrderConfirmation.result.queuedCount} कतार में रखी गई हैं` : ''}।`,
                    )
                  }
                  className="h-9 border-green-400 bg-white text-green-900 gap-1.5 text-xs font-semibold"
                >
                  <Volume2 className="size-3.5" />
                  <span>हिंदी में सुनें</span>
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setLastOrderConfirmation(null)}>✕</Button>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs">
              {lastOrderConfirmation.result.bookings.map((bk) => {
                const m = MACHINE_LISTINGS.find((x) => x.id === bk.machineTypeId)
                return (
                  <li
                    key={bk.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                      bk.wasQueued
                        ? 'border-amber-300 bg-amber-50 text-amber-950'
                        : 'border-green-200 bg-white text-green-900'
                    }`}
                  >
                    <div>
                      <span className="font-semibold">{lang === 'hi' ? m?.nameHi : m?.name}</span>
                      {' · '}
                      <span className="font-mono">{bk.id}</span>
                      {!bk.wasQueued && (
                        <span>
                          {' '}· {bk.machineUnitId}
                          {bk.tractorUnitId ? ` + ${bk.tractorUnitId}` : ''} · {bk.operatorId}
                        </span>
                      )}
                      {bk.wasQueued && (
                        <span className="block text-[11px] opacity-90">
                          {lang === 'hi' ? (bk.conflictReasonHi ?? bk.conflictReason) : bk.conflictReason}
                        </span>
                      )}
                    </div>
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${bk.wasQueued ? 'bg-amber-200 text-amber-900' : 'bg-green-100 text-green-800'}`}>
                      {bk.wasQueued
                        ? `${t.bookings.queueBadge}${bk.queuePosition ? ` #${bk.queuePosition}` : ''}`
                        : statusLabel('Confirmed', lang)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Harvest -> Straw Reaper Smart Suggestion */}
      {strawSuggestVisible && (
        <Card className="border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/50">
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-1">
            <div className="flex items-start gap-3">
              <Sprout className="size-7 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-bold text-base text-green-900 dark:text-green-100">
                  {t.bookings.harvestSuggestTitle}
                </h2>
                <p className="text-sm text-green-800 dark:text-green-200 mt-0.5">
                  {t.bookings.harvestSuggestDesc}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  requestRateSms('straw-reaper')
                  setStrawSuggestVisible(false)
                }}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                {t.bookings.askStrawReaper}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStrawSuggestVisible(false)}
              >
                ✕
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3-Step Booking Wizard */}
      <Card className="border-green-200 dark:border-green-800">
        <CardHeader>
          <div className="grid grid-cols-3 gap-2">
            {([
              [1, t.bookings.step1],
              [2, t.bookings.step2],
              [3, t.bookings.step3],
            ] as const).map(([num, label]) => (
              <button
                key={num}
                type="button"
                onClick={() => setStep(num)}
                className={`rounded-lg px-2 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  step === num
                    ? 'bg-green-600 text-white shadow-sm'
                    : step > num
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                      : 'bg-green-50 text-green-700/75 dark:bg-green-950/60 dark:text-green-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Step 1: Multi-machine selection with quantity per type */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-green-900 dark:text-green-100">
                  {lang === 'hi' ? 'मशीनें और संख्या चुनें' : 'Choose machines & quantities'}
                </h2>
                <span className="text-xs font-semibold text-green-700 dark:text-green-300 tabular-nums">
                  {lang === 'hi' ? `${totalSelectedCount} मशीन चुनी गईं` : `${totalSelectedCount} machine${totalSelectedCount === 1 ? '' : 's'} selected`}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {MACHINE_LISTINGS.map((m) => {
                  const qty = quantities[m.id] ?? 0
                  const selected = qty > 0
                  const rateStr =
                    m.rate === null
                      ? t.machinery.askForRate
                      : `${formatINR(m.rate)}${m.unit === 'hour' ? t.machinery.perHour : t.machinery.perAcre}`
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? 'border-green-600 bg-green-50 ring-2 ring-green-600/20 dark:bg-green-900/40'
                          : 'border-green-200 bg-white hover:border-green-400 dark:border-green-800 dark:bg-green-950/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => updateQty(m.id, qty === 0 ? 1 : 0)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                      >
                        <img
                          src={m.image}
                          alt={m.imageAlt}
                          className="size-16 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-green-900 dark:text-green-100 truncate">
                            {lang === 'hi' ? m.nameHi : m.name}
                          </p>
                          <p className="text-sm font-medium text-green-700 dark:text-green-300">
                            {rateStr}
                          </p>
                          {m.id === 'seed-drill' && (
                            <p className="text-[11px] text-green-700/80">
                              {lang === 'hi' ? 'अलग ट्रैक्टर + ऑपरेटर सहित' : 'Includes free tractor + operator'}
                            </p>
                          )}
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`${lang === 'hi' ? 'कम करें' : 'Decrease'} ${m.name}`}
                          disabled={qty === 0}
                          onClick={() => updateQty(m.id, -1)}
                          className="size-8 border-green-300 bg-white text-green-900"
                        >
                          <Minus className="size-3.5" />
                        </Button>
                        <span className="w-6 text-center text-sm font-bold tabular-nums text-green-900 dark:text-green-100">
                          {qty}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`${lang === 'hi' ? 'बढ़ाएं' : 'Increase'} ${m.name}`}
                          disabled={qty >= 5}
                          onClick={() => updateQty(m.id, 1)}
                          className="size-8 border-green-300 bg-white text-green-900"
                        >
                          <Plus className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
              {selectedItems.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50/70 px-4 py-2.5 text-sm">
                  <span className="text-green-900">
                    {selectedItems
                      .map((i) => `${i.quantity} × ${lang === 'hi' ? i.machine.nameHi : i.machine.name}`)
                      .join(', ')}
                  </span>
                  <span className="font-bold text-green-900 tabular-nums">
                    {estimateTotal === null
                      ? t.machinery.askForRate
                      : `${t.bookings.estimate}: ${formatINR(estimateTotal)}${hasAskForRate ? ' +' : ''}`}
                  </span>
                </div>
              )}
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="lg"
                  disabled={totalSelectedCount === 0}
                  onClick={() => setStep(2)}
                  className="h-12 px-8 bg-green-600 hover:bg-green-700 text-white disabled:opacity-50"
                >
                  {t.bookings.next}
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Saved Field */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-green-900 dark:text-green-100">
                  {t.bookings.chooseField}
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddField((v) => !v)}
                  className="border-green-200 text-green-900 hover:bg-green-50 dark:border-green-800 dark:text-green-100 gap-1.5"
                >
                  <Plus className="size-4" />
                  {t.bookings.addField}
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {fields.map((f) => {
                  const selected = fieldId === f.id
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFieldId(f.id)}
                      className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-green-600 bg-green-50 ring-2 ring-green-600/20 dark:bg-green-900/40'
                          : 'border-green-200 bg-white hover:border-green-400 dark:border-green-800 dark:bg-green-950/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-green-900 dark:text-green-100">
                          {fieldDisplayName(f.name, lang)}
                        </p>
                        <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200 tabular-nums">
                          {f.acres} {t.bookings.acresShort}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-green-700 dark:text-green-300 flex items-center gap-1.5">
                        <MapPin className="size-3.5 shrink-0" />
                        {getVillageDisplayName(f.village, lang)} · {cropLabel(f.crop, lang)}
                      </p>
                      <p className="mt-0.5 text-xs text-green-600 dark:text-green-400">
                        {landmarkDisplayName(f.landmark, lang)}
                      </p>
                    </button>
                  )
                })}
              </div>

              {showAddField && (
                <form
                  onSubmit={handleSaveField}
                  className="rounded-xl border border-green-200 bg-green-50/70 p-4 space-y-3 dark:border-green-800 dark:bg-green-950/50"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor="fld-name" className="text-xs font-medium text-green-900 dark:text-green-100">
                        {t.bookings.fieldName} *
                      </label>
                      <Input
                        id="fld-name"
                        required
                        value={newField.name}
                        onChange={(e) => setNewField((s) => ({ ...s, name: e.target.value }))}
                        placeholder={lang === 'hi' ? 'जैसे: नदी किनारे वाला खेत' : 'e.g. River Side Plot'}
                        className="h-11 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="fld-village" className="text-xs font-medium text-green-900 dark:text-green-100">
                        {t.bookings.village}
                      </label>
                      <select
                        id="fld-village"
                        value={newField.village}
                        onChange={(e) => setNewField((s) => ({ ...s, village: e.target.value }))}
                        className="h-11 w-full rounded-md border border-input bg-white px-3 text-sm dark:bg-slate-900"
                      >
                        {INDORE_VILLAGES.map((v) => (
                          <option key={v} value={v}>{getVillageDisplayName(v, lang)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label htmlFor="fld-crop" className="text-xs font-medium text-green-900 dark:text-green-100">
                        {t.bookings.crop}
                      </label>
                      <select
                        id="fld-crop"
                        value={newField.crop}
                        onChange={(e) => setNewField((s) => ({ ...s, crop: e.target.value }))}
                        className="h-11 w-full rounded-md border border-input bg-white px-3 text-sm dark:bg-slate-900"
                      >
                        {['Wheat', 'Soybean', 'Chana', 'Garlic', 'Onion', 'Potato'].map((c) => (
                          <option key={c} value={c}>{cropLabel(c, lang)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="fld-acres" className="text-xs font-medium text-green-900 dark:text-green-100">
                        {t.bookings.acres}
                      </label>
                      <Input
                        id="fld-acres"
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={newField.acres}
                        onChange={(e) => setNewField((s) => ({ ...s, acres: e.target.value }))}
                        className="h-11 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="fld-landmark" className="text-xs font-medium text-green-900 dark:text-green-100">
                        {t.bookings.landmark}
                      </label>
                      <Input
                        id="fld-landmark"
                        value={newField.landmark}
                        onChange={(e) => setNewField((s) => ({ ...s, landmark: e.target.value }))}
                        placeholder={lang === 'hi' ? 'बोरवेल के पास' : 'Near borewell'}
                        className="h-11 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                  <div className="rounded-lg border border-green-200 bg-white p-3 space-y-2">
                    <p className="text-xs font-semibold text-green-900">
                      {lang === 'hi' ? 'बीघा से एकड़ बदलें (खेत हमेशा एकड़ में सेव होगा)' : 'Bigha to Acre Converter (fields always saved in acres)'}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select
                        value={bighaDistrict}
                        onChange={(e) => {
                          const nextDist = e.target.value
                          setBighaDistrict(nextDist)
                          const b = Number(bighaInput)
                          if (b > 0) setNewField((s) => ({ ...s, acres: String(bighaToAcres(b, nextDist)) }))
                        }}
                        className="h-10 rounded-md border border-input bg-white px-2.5 text-xs sm:col-span-2"
                      >
                        {DISTRICT_BIGHA_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {lang === 'hi' ? `${p.districtHi} (${p.acresPerBigha} एकड़)` : `${p.district} (${p.acresPerBigha} ac)`}
                          </option>
                        ))}
                      </select>
                      <Input
                        type="number"
                        step="0.5"
                        min="0"
                        value={bighaInput}
                        onChange={(e) => {
                          const val = e.target.value
                          setBighaInput(val)
                          const b = Number(val)
                          if (b > 0) setNewField((s) => ({ ...s, acres: String(bighaToAcres(b, bighaDistrict)) }))
                        }}
                        placeholder={lang === 'hi' ? 'बीघा लिखें' : 'Enter bigha'}
                        className="h-10 bg-white text-sm"
                      />
                    </div>
                  </div>
                  <Button type="submit" className="bg-green-600 hover:bg-green-700 text-white">
                    {t.bookings.saveField}
                  </Button>
                </form>
              )}

              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)} className="h-12">
                  {t.bookings.back}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => setStep(3)}
                  className="h-12 px-8 bg-green-600 hover:bg-green-700 text-white"
                >
                  {t.bookings.next}
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Date, Time Slot & Live Travel-Time Conflict Check */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-green-900 dark:text-green-100">
                {t.bookings.chooseDate}
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="bk-date" className="text-sm font-medium text-green-900 dark:text-green-100">
                    {t.bookings.dateLabel}
                  </label>
                  <Input
                    id="bk-date"
                    type="date"
                    min={todayIST}
                    value={date}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="h-12 text-base bg-white dark:bg-slate-900"
                  />
                  {selectedDatePast && (
                    <p className="text-xs font-medium text-red-700">
                      {lang === 'hi' ? 'पिछली तारीख चुनी नहीं जा सकती (भारत समय)।' : 'Past dates cannot be booked (India time).'}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <span className="text-sm font-medium text-green-900 dark:text-green-100 block">
                    {t.bookings.slotLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {TIME_SLOTS.map((slot) => {
                      const past = isSlotPastIST(date, slot.startMin)
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={past}
                          onClick={() => {
                            setBookingError(null)
                            setSlotId(slot.id)
                          }}
                          className={`h-12 rounded-lg border px-2 text-xs font-semibold tabular-nums transition-colors ${
                            past
                              ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed line-through'
                              : slotId === slot.id
                                ? 'border-green-600 bg-green-600 text-white cursor-pointer'
                                : 'border-green-200 bg-white text-green-900 hover:bg-green-50 cursor-pointer dark:border-green-800 dark:bg-slate-900 dark:text-green-100'
                          }`}
                        >
                          {getSlotLabel(slot.id, lang)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {bookingError && (
                <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                  {bookingError}
                </div>
              )}

              {/* Live Availability / Conflict Feedback per selected machine type */}
              {orderAvailability && (
                <div
                  role="status"
                  className={`rounded-xl border p-4 text-sm space-y-1.5 ${
                    orderAvailability.isPast
                      ? 'border-red-300 bg-red-50 text-red-900'
                      : orderAvailability.allAvailable
                        ? 'border-green-200 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-900/40 dark:text-green-100'
                        : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100'
                  }`}
                >
                  <div className="flex items-start gap-2.5 font-semibold">
                    {orderAvailability.allAvailable ? (
                      <CheckCircle2 className="size-5 text-green-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className={`size-5 shrink-0 mt-0.5 ${orderAvailability.isPast ? 'text-red-600' : 'text-amber-600'}`} />
                    )}
                    <span>
                      {orderAvailability.isPast
                        ? (lang === 'hi' ? orderAvailability.reasonHi : orderAvailability.reason)
                        : orderAvailability.allAvailable
                          ? (lang === 'hi'
                              ? `सभी ${orderAvailability.confirmedCount} मशीनें उपलब्ध हैं (${t.bookings.travelNote}: ${orderAvailability.travelMinutes} ${t.bookings.min})।`
                              : `All ${orderAvailability.confirmedCount} machine(s) available (${t.bookings.travelNote}: ${orderAvailability.travelMinutes} ${t.bookings.min}).`)
                          : (lang === 'hi'
                              ? `${orderAvailability.confirmedCount} पक्की होंगी, ${orderAvailability.queuedCount} निष्पक्ष कतार में जुड़ेंगी।`
                              : `${orderAvailability.confirmedCount} will be confirmed, ${orderAvailability.queuedCount} will join the fair queue.`)}
                    </span>
                  </div>
                  {!orderAvailability.isPast && orderAvailability.items.length > 0 && (
                    <ul className="pl-7 space-y-0.5 text-xs opacity-95">
                      {orderAvailability.items.map((it) => {
                        const m = MACHINE_LISTINGS.find((x) => x.id === it.machineTypeId)
                        return (
                          <li key={it.machineTypeId}>
                            {lang === 'hi' ? m?.nameHi : m?.name}:{' '}
                            <strong>{it.available}/{it.requested}</strong>{' '}
                            {lang === 'hi' ? 'उपलब्ध' : 'free'}
                            {it.queued > 0 && (
                              <span className="font-semibold text-amber-800">
                                {' '}· {it.queued} {lang === 'hi' ? 'कतार में' : 'will be queued'}
                              </span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* Estimate Summary */}
              <div className="space-y-2 rounded-xl border border-green-200 bg-white px-4 py-3 dark:border-green-800 dark:bg-slate-900/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm space-y-0.5">
                    <p className="font-semibold text-green-900 dark:text-green-100">
                      {selectedItems
                        .map((i) => `${i.quantity} × ${lang === 'hi' ? i.machine.nameHi : i.machine.name}`)
                        .join(' + ')}
                    </p>
                    <p className="text-xs text-green-700 dark:text-green-300">
                      {selectedField ? fieldDisplayName(selectedField.name, lang) : ''} ({selectedField?.acres} {t.bookings.acresShort}) · {getSlotLabel(slotId, lang)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block text-xs text-green-700 dark:text-green-300">
                      {lang === 'hi' ? 'कुल अनुमानित खर्च' : 'Total estimate'}
                    </span>
                    <span className="text-lg font-bold text-green-900 dark:text-green-100 tabular-nums">
                      {estimateTotal === null
                        ? t.machinery.askForRate
                        : `${formatINR(estimateTotal)}${hasAskForRate ? ' +' : ''}`}
                    </span>
                  </div>
                </div>
                {slotId === 'full-day' && (
                  <p className="text-xs text-green-700">
                    {lang === 'hi'
                      ? 'पूरा दिन (06:30–19:30): तीनों स्लॉट बुक रहते हैं (ट्रैक्टर अनुमान 9 घंटे)।'
                      : 'Full Day (06:30–19:30): blocks Morning, Midday, and Evening slots (Tractor estimate: 9 hrs).'}
                  </p>
                )}
              </div>
              {hasAskForRate && (
                <p className="text-xs text-amber-700 dark:text-amber-300">{t.bookings.askRateNote}</p>
              )}

              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="outline" size="lg" onClick={() => setStep(2)} className="h-12">
                  {t.bookings.back}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={submitting || totalSelectedCount === 0 || selectedDatePast || selectedSlotPast || Boolean(orderAvailability?.isPast)}
                  onClick={handleSubmitBooking}
                  className={`h-12 px-7 text-white font-semibold disabled:opacity-50 ${
                    orderAvailability?.allAvailable
                      ? 'bg-green-600 hover:bg-green-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {submitting
                    ? (lang === 'hi' ? 'बुक हो रहा है...' : 'Booking...')
                    : orderAvailability?.allAvailable
                      ? (totalSelectedCount > 1
                          ? (lang === 'hi' ? `${totalSelectedCount} बुकिंग पक्की करें` : `Confirm ${totalSelectedCount} Bookings`)
                          : t.bookings.confirmBooking)
                      : (lang === 'hi' ? 'उपलब्ध बुक करें / बाकी कतार में' : 'Book Available / Queue Rest')}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* My Bookings List + Operator Work Confirmation */}
      <section id="my-bookings" className="space-y-4 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-green-900 dark:text-green-100">
              {t.bookings.myBookingsTitle}
            </h2>
            <p className="text-sm text-green-700 dark:text-green-300">{t.bookings.fcfsNote}</p>
          </div>
        </div>

        {ownBookings.length === 0 ? (
          <Card className="border-green-200 dark:border-green-800">
            <CardContent className="text-sm text-green-700 dark:text-green-300">
              {t.bookings.emptyBookings}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {ownBookings.map((b) => {
              const machine = MACHINE_LISTINGS.find((m) => m.id === b.machineTypeId)
              const slotLabel = getSlotLabel(b.slotId, lang)
              const qPos = queuePositions[b.id]

              return (
                <Card key={b.id} className="border-green-200 dark:border-green-800">
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-lg text-green-900 dark:text-green-100">
                          {lang === 'hi' ? machine?.nameHi : machine?.name}
                        </CardTitle>
                        <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-green-700 dark:text-green-300">
                          <span className="font-mono text-xs">
                          {b.id} · {b.machineUnitId}
                          {b.tractorUnitId ? ` + ${b.tractorUnitId}` : ''}
                        </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" />
                            {fieldDisplayName(b.fieldName, lang)} ({getVillageDisplayName(b.village, lang)} · {b.acres} {t.bookings.acresShort})
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <CalendarDays className="size-3.5" />
                            {formatShortDate(b.date, lang)}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="size-3.5" />
                            {slotLabel}
                          </span>
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {b.status === 'Queued' && qPos && (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900 dark:text-amber-200">
                            {t.bookings.queueBadge} #{qPos}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                            b.status === 'Completed' || b.status === 'Confirmed'
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                          }`}
                        >
                          {statusLabel(b.status, lang)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            speakHindi(
                              `${machine?.nameHi ?? ''} की बुकिंग ${b.id}, खेत ${fieldDisplayName(b.fieldName, 'hi')}, गाँव ${getVillageDisplayName(b.village, 'hi')}, तारीख ${formatShortDate(b.date, 'hi')}, स्थिति ${statusLabel(b.status, 'hi')}${b.operatorReport ? `, काम के घंटे ${b.operatorReport.hoursWorked}, रकबा ${b.operatorReport.completedAcres} एकड़` : ''}।`,
                            )
                          }
                          aria-label="Listen in Hindi"
                          className="h-7 px-2 text-xs border-green-300 text-green-900 gap-1"
                        >
                          <Volume2 className="size-3.5" />
                          <span>{lang === 'hi' ? 'सुनें' : 'Listen (HI)'}</span>
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  {/* Operator Work Confirmation Block */}
                  {b.operatorReport && (
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-[180px_1fr] items-center rounded-xl border border-green-100 bg-green-50/60 p-3.5 dark:border-green-800 dark:bg-green-950/50">
                        <img
                          src={b.operatorReport.photoUrl}
                          alt={b.operatorReport.photoCaption}
                          className="aspect-[4/3] w-full rounded-lg object-cover border border-green-200 dark:border-green-800"
                        />
                        <div className="space-y-2.5 text-sm">
                          <p className="font-semibold text-green-900 dark:text-green-100">
                            {t.bookings.confirmWorkTitle}
                          </p>
                          <div className="flex flex-wrap gap-4 tabular-nums text-green-800 dark:text-green-200">
                            <span>
                              {t.bookings.hoursWorked}: <strong>{b.operatorReport.hoursWorked} {t.bookings.hoursWord}</strong>
                            </span>
                            <span>
                              {t.bookings.areaDone}: <strong>{b.operatorReport.completedAcres} {t.bookings.acresWord}</strong>
                            </span>
                          </div>
                          {(b.operatorReport.waitingMinutes ?? 0) > 0 && (
                            <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                              {lang === 'hi' ? 'इंतज़ार / कीचड़ में फंसे समय:' : 'Waiting / stuck-in-mud time:'}{' '}
                              <strong>{b.operatorReport.waitingMinutes} min</strong>
                              {b.operatorReport.waitingReason ? ` (${b.operatorReport.waitingReason})` : ''} —{' '}
                              {(b.waitingCharge ?? 0) > 0
                                ? <strong>{formatINR(b.waitingCharge ?? 0)}</strong>
                                : <strong>{lang === 'hi' ? '₹0 (कोई शुल्क नहीं)' : '₹0 (not charged)'}</strong>}
                            </p>
                          )}
                          <p className="text-xs text-green-700 dark:text-green-300">
                            {t.bookings.fieldPhoto}:{' '}
                            {lang === 'hi'
                              ? (b.operatorReport.photoCaptionHi ?? b.operatorReport.photoCaption)
                              : b.operatorReport.photoCaption}{' '}
                            · {lang === 'hi' ? (b.operatorReport.reportedAtHi ?? b.operatorReport.reportedAt) : b.operatorReport.reportedAt}
                          </p>
                          {b.farmerConfirmed ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 dark:text-green-300">
                              <CheckCircle2 className="size-4" />
                              {t.bookings.confirmedTag}
                            </span>
                          ) : (
                            <Button
                              type="button"
                              size="lg"
                              onClick={() => confirmOperatorWork(b.id)}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              {t.bookings.confirmWorkBtn}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  )}

                  {b.conflictReason && !b.operatorReport && (
                    <CardContent className="pt-0 text-xs text-amber-800 dark:text-amber-200">
                      {lang === 'hi' ? (b.conflictReasonHi ?? b.conflictReason) : b.conflictReason}
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* Transparent Fair FCFS Queue */}
      <Card className="border-green-200 dark:border-green-800">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <Users className="size-5 text-green-700 dark:text-green-400" />
            <CardTitle className="text-lg text-green-900 dark:text-green-100">
              {t.bookings.liveQueueTitle}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {liveQueue.length === 0 ? (
            <p className="text-sm text-green-700 dark:text-green-300">
              {lang === 'hi' ? 'अभी कतार खाली है — सभी मशीनें उपलब्ध हैं!' : 'Queue is empty — free machines are available now.'}
            </p>
          ) : (
            liveQueue.map((q) => (
              <div
                key={q.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
                  q.isOwnBooking
                    ? 'border-green-500 bg-green-50 dark:bg-green-900/40'
                    : 'border-green-100 bg-white dark:border-green-800 dark:bg-green-950/40'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-7 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white tabular-nums">
                    {q.position}
                  </span>
                  <div>
                    <p className="font-semibold text-green-900 dark:text-green-100">
                      {q.isOwnBooking ? (lang === 'hi' ? 'आप (आपकी बुकिंग)' : 'You') : (lang === 'hi' ? 'कतार में किसान' : q.farmerLabel)}
                    </p>
                    <p className="text-xs text-green-700 dark:text-green-300">
                      {formatShortDate(q.date, lang)} · {getSlotLabel(q.slotId, lang)} · {getVillageDisplayName(q.village, lang)}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-green-700 dark:text-green-300">{q.id}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
