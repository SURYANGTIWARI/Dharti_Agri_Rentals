import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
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
import {
  INDORE_VILLAGES,
  TIME_SLOTS,
  formatINR,
  formatShortDate,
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
import { useFarmer } from '@/store/FarmerContext'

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
    checkSlot,
    createBooking,
    requestRateSms,
    confirmOperatorWork,
    selectedVillage,
  } = useFarmer()

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [machineId, setMachineId] = useState<MachineTypeId>(
    preselectedMachine ?? 'tractor-rotavator',
  )
  const [fieldId, setFieldId] = useState<string>(fields[0]?.id ?? '')
  const [date, setDate] = useState<string>(TOMORROW_ISO)
  const [slotId, setSlotId] = useState<string>(TIME_SLOTS[0].id)
  const [showAddField, setShowAddField] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [slotCheck, setSlotCheck] = useState<{
    available: boolean
    assignedMachineId: string
    assignedTractorId?: string | null
    assignedOperatorId: string
    travelMinutes: number
    reason?: string
    reasonHi?: string
  } | null>(null)
  const [bighaDistrict, setBighaDistrict] = useState<string>('indore')
  const [bighaInput, setBighaInput] = useState<string>('')
  const [lastBookingConfirmation, setLastBookingConfirmation] = useState<{
    id: string
    machineNameHi: string
    date: string
    slotLabel: string
    unitId: string
    tractorId?: string | null
    wasQueued: boolean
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

  const selectedMachine = MACHINE_LISTINGS.find((m) => m.id === machineId) ?? MACHINE_LISTINGS[0]
  const selectedField = fields.find((f) => f.id === fieldId) ?? fields[0]

  useEffect(() => {
    if (!selectedField) {
      setSlotCheck(null)
      return
    }
    let cancelled = false
    void checkSlot({
      machineTypeId: machineId,
      village: selectedField.village,
      date,
      slotId,
    })
      .then((res) => {
        if (!cancelled) setSlotCheck(res)
      })
      .catch(() => {
        if (!cancelled) setSlotCheck(null)
      })
    return () => {
      cancelled = true
    }
  }, [machineId, selectedField, date, slotId, checkSlot, ownBookings.length])

  const estimate =
    selectedMachine.rate === null || !selectedField
      ? null
      : selectedMachine.unit === 'hour'
        ? selectedMachine.rate * 3
        : Math.round(selectedMachine.rate * selectedField.acres)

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
    if (!selectedField || submitting) return
    setSubmitting(true)
    try {
      const res = await createBooking({
        machineTypeId: machineId,
        fieldId: selectedField.id,
        date,
        slotId,
      })
      setPreselectedMachine(null)
      setStrawSuggestVisible(res.showStrawReaperSuggestion)
      setLastBookingConfirmation({
        id: res.booking.id,
        machineNameHi: selectedMachine.nameHi,
        date,
        slotLabel: TIME_SLOTS.find((s) => s.id === slotId)?.label ?? '',
        unitId: res.booking.machineUnitId,
        tractorId: res.booking.tractorUnitId ?? null,
        wasQueued: res.wasQueued,
      })
      setStep(1)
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

      {/* Simple Hindi Booking Confirmation Card */}
      {lastBookingConfirmation && (
        <Card className="border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-950/50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-green-900">
            <div className="space-y-0.5">
              <p className="font-bold">
                {lastBookingConfirmation.wasQueued
                  ? `आपकी बुकिंग ${lastBookingConfirmation.id} निष्पक्ष कतार में जुड़ गई है।`
                  : `बधाई! आपकी बुकिंग ${lastBookingConfirmation.id} पक्की हो गई है।`}
              </p>
              <p className="text-xs text-green-800">
                {lastBookingConfirmation.machineNameHi} · {formatShortDate(lastBookingConfirmation.date, 'hi')} · {lastBookingConfirmation.slotLabel} · मशीन: {lastBookingConfirmation.unitId}
                {lastBookingConfirmation.tractorId ? ` + ट्रैक्टर: ${lastBookingConfirmation.tractorId}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  speakHindi(
                    lastBookingConfirmation.wasQueued
                      ? `आपकी ${lastBookingConfirmation.machineNameHi} की बुकिंग ${lastBookingConfirmation.id} निष्पक्ष कतार में जुड़ गई है।`
                      : `आपकी ${lastBookingConfirmation.machineNameHi} की बुकिंग ${lastBookingConfirmation.id} ${formatShortDate(lastBookingConfirmation.date, 'hi')} को पक्की हो गई है।`,
                  )
                }
                className="h-9 border-green-400 bg-white text-green-900 gap-1.5 text-xs font-semibold"
              >
                <Volume2 className="size-3.5" />
                <span>हिंदी में सुनें</span>
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setLastBookingConfirmation(null)}>✕</Button>
            </div>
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
          {/* Step 1: Machine */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-green-900 dark:text-green-100">
                {t.bookings.chooseMachine}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {MACHINE_LISTINGS.map((m) => {
                  const selected = machineId === m.id
                  const rateStr =
                    m.rate === null
                      ? t.machinery.askForRate
                      : `${formatINR(m.rate)}${m.unit === 'hour' ? t.machinery.perHour : t.machinery.perAcre}`
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMachineId(m.id)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-green-600 bg-green-50 ring-2 ring-green-600/20 dark:bg-green-900/40'
                          : 'border-green-200 bg-white hover:border-green-400 dark:border-green-800 dark:bg-green-950/40'
                      }`}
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
                      </div>
                    </button>
                  )
                })}
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => setStep(2)}
                  className="h-12 px-8 bg-green-600 hover:bg-green-700 text-white"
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
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-12 text-base bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-sm font-medium text-green-900 dark:text-green-100 block">
                    {t.bookings.slotLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSlotId(slot.id)}
                        className={`h-12 rounded-lg border px-2 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          slotId === slot.id
                            ? 'border-green-600 bg-green-600 text-white'
                            : 'border-green-200 bg-white text-green-900 hover:bg-green-50 dark:border-green-800 dark:bg-slate-900 dark:text-green-100'
                        }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Availability / Conflict Feedback */}
              {slotCheck && (
                <div
                  role="status"
                  className={`rounded-xl border p-4 text-sm space-y-1 ${
                    slotCheck.available
                      ? 'border-green-200 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-900/40 dark:text-green-100'
                      : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100'
                  }`}
                >
                  <div className="flex items-start gap-2.5 font-semibold">
                    {slotCheck.available ? (
                      <CheckCircle2 className="size-5 text-green-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="size-5 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>{slotCheck.available ? t.bookings.slotFree : t.bookings.slotBusy}</span>
                  </div>
                  <p className="pl-7 text-xs opacity-90">
                    {slotCheck.available
                      ? `${t.bookings.travelNote}: ${slotCheck.travelMinutes} ${t.bookings.min}.${slotCheck.assignedTractorId ? (lang === 'hi' ? ` (सीड ड्रिल + ट्रैक्टर ${slotCheck.assignedTractorId} आरक्षित)` : ` (Reserves Seed Drill + Tractor ${slotCheck.assignedTractorId})`) : ''}`
                      : lang === 'hi'
                        ? slotCheck.reasonHi
                        : slotCheck.reason}
                  </p>
                </div>
              )}

              {/* Estimate Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-green-200 bg-white px-4 py-3 dark:border-green-800 dark:bg-slate-900/70">
                <div className="text-sm">
                  <span className="font-semibold text-green-900 dark:text-green-100">
                    {lang === 'hi' ? selectedMachine.nameHi : selectedMachine.name}
                  </span>
                  <span className="text-green-700 dark:text-green-300">
                    {' '}· {selectedField ? fieldDisplayName(selectedField.name, lang) : ''} ({selectedField?.acres} {t.bookings.acresShort})
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-xs text-green-700 dark:text-green-300">
                    {t.bookings.estimate}
                  </span>
                  <span className="text-lg font-bold text-green-900 dark:text-green-100 tabular-nums">
                    {estimate === null ? t.machinery.askForRate : formatINR(estimate)}
                  </span>
                </div>
              </div>
              {estimate === null && (
                <p className="text-xs text-amber-700 dark:text-amber-300">{t.bookings.askRateNote}</p>
              )}

              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="outline" size="lg" onClick={() => setStep(2)} className="h-12">
                  {t.bookings.back}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={handleSubmitBooking}
                  className={`h-12 px-7 text-white font-semibold ${
                    slotCheck?.available
                      ? 'bg-green-600 hover:bg-green-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {slotCheck?.available ? t.bookings.confirmBooking : t.bookings.joinQueue}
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
              const slotLabel = TIME_SLOTS.find((s) => s.id === b.slotId)?.label ?? ''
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
                      {formatShortDate(q.date, lang)} · {TIME_SLOTS.find((s) => s.id === q.slotId)?.label} · {getVillageDisplayName(q.village, lang)}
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
