import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { REGULAR_TIME_SLOTS, getSlotLabel, getTravelMinutes, getVillageDisplayName } from '@/lib/scheduling'
import type { BookingRecord, FleetUnit, Operator } from '@/types/farmer'

export function DayAvailabilityBoard({
  defaultDate,
  selectedDate,
  onDateChange,
  fleetUnits,
  operators,
  bookings,
  lang,
}: {
  defaultDate: string
  selectedDate?: string
  onDateChange?: (date: string) => void
  fleetUnits: FleetUnit[]
  operators: Operator[]
  bookings: BookingRecord[]
  lang: 'en' | 'hi'
}) {
  const isHi = lang === 'hi'
  const [internalDate, setInternalDate] = useState(defaultDate)
  const date = selectedDate ?? internalDate
  const setDate = (next: string) => {
    const val = next || defaultDate
    if (onDateChange) onDateChange(val)
    else setInternalDate(val)
  }
  const [tab, setTab] = useState<'machines' | 'operators'>('machines')

  const dayActive = bookings.filter(
    (b) => b.date === date && (b.status === 'Confirmed' || b.status === 'In Progress'),
  )

  return (
    <Card className="border-green-200">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-5 text-green-700" />
            <CardTitle className="text-lg text-green-900">
              {isHi ? 'दैनिक उपलब्धता बोर्ड (सफर समय सहित)' : 'Day Availability Board (with Travel Time)'}
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-green-200 bg-white p-0.5 text-xs font-semibold">
              <button type="button" onClick={() => setTab('machines')} className={`h-7 rounded-full px-3 cursor-pointer ${tab === 'machines' ? 'bg-green-600 text-white' : 'text-green-900'}`}>
                {isHi ? `मशीनें (${fleetUnits.length})` : `Machines (${fleetUnits.length})`}
              </button>
              <button type="button" onClick={() => setTab('operators')} className={`h-7 rounded-full px-3 cursor-pointer ${tab === 'operators' ? 'bg-green-600 text-white' : 'text-green-900'}`}>
                {isHi ? `ऑपरेटर (${operators.length})` : `Operators (${operators.length})`}
              </button>
            </div>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label={isHi ? 'उपलब्धता बोर्ड की तारीख' : 'Availability board date'} className="h-9 w-auto bg-white text-xs" />
          </div>
        </div>
        <CardDescription className="text-xs">
          {isHi ? 'हरा: खाली · पीला: व्यस्त (गाँव सफर समय सहित) · लाल: ब्रेकडाउन।' : 'Green: Free · Amber: Busy (with village travel buffer) · Red: Breakdown.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-xs text-left min-w-[540px]">
          <thead>
            <tr className="border-b border-green-200 text-green-800">
              <th className="py-2 pr-3">{tab === 'machines' ? (isHi ? 'मशीन' : 'Machine') : (isHi ? 'ऑपरेटर' : 'Operator')}</th>
              {REGULAR_TIME_SLOTS.map((slot) => (
                <th key={slot.id} className="py-2 px-2 text-center tabular-nums">{slot.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-green-100">
            {tab === 'machines'
              ? fleetUnits.map((u) => {
                  let prevVillage = u.homeVillage
                  const fullDayJob = u.status !== 'Breakdown'
                    ? dayActive.find(
                        (b) => b.slotId === 'full-day' && (b.machineUnitId === u.id || b.tractorUnitId === u.id),
                      )
                    : undefined
                  return (
                    <tr key={u.id}>
                      <td className="py-2 pr-3 font-semibold text-green-900 whitespace-nowrap">
                        {u.code} <span className="font-normal text-green-700">· {getVillageDisplayName(u.homeVillage, lang)}</span>
                      </td>
                      {fullDayJob ? (
                        <td colSpan={3} className="py-1.5 px-1.5">
                          <div className="rounded-lg bg-amber-100 border border-amber-300 text-amber-950 px-3 py-1.5 text-center">
                            <span className="font-bold">{getSlotLabel('full-day', lang)}</span>
                            {' · '}
                            <span className="font-semibold">{fullDayJob.id}</span> · {getVillageDisplayName(fullDayJob.village, lang)}
                            <span className="ml-1.5 text-[10px] opacity-80">
                              +{getTravelMinutes(prevVillage, fullDayJob.village)}m {isHi ? 'सफर' : 'travel'}
                            </span>
                          </div>
                        </td>
                      ) : (
                        REGULAR_TIME_SLOTS.map((slot) => {
                          if (u.status === 'Breakdown') {
                            return (
                              <td key={slot.id} className="py-1.5 px-1.5">
                                <div className="rounded-lg bg-red-100 text-red-800 px-2 py-1 text-center font-semibold">
                                  {isHi ? 'ब्रेकडाउन' : 'Breakdown'}
                                </div>
                              </td>
                            )
                          }
                          const job = dayActive.find(
                            (b) =>
                              (b.machineUnitId === u.id || b.tractorUnitId === u.id) &&
                              b.startMin < slot.endMin &&
                              slot.startMin < b.endMin,
                          )
                          if (!job) {
                            return (
                              <td key={slot.id} className="py-1.5 px-1.5">
                                <div className="rounded-lg bg-green-50 text-green-800 px-2 py-1 text-center font-medium">
                                  {isHi ? 'खाली' : 'Free'}
                                </div>
                              </td>
                            )
                          }
                          const travel = getTravelMinutes(prevVillage, job.village)
                          prevVillage = job.village
                          return (
                            <td key={slot.id} className="py-1.5 px-1.5">
                              <div className="rounded-lg bg-amber-100 text-amber-900 px-2 py-1 text-center">
                                <span className="font-semibold">{job.id}</span> · {getVillageDisplayName(job.village, lang)}
                                <span className="block text-[10px] opacity-80">+{travel}m {isHi ? 'सफर' : 'travel'}</span>
                              </div>
                            </td>
                          )
                        })
                      )}
                    </tr>
                  )
                })
              : operators.map((op) => {
                  let prevVillage = op.homeVillage
                  const fullDayJob = dayActive.find(
                    (b) => b.slotId === 'full-day' && b.operatorId === op.id,
                  )
                  return (
                    <tr key={op.id}>
                      <td className="py-2 pr-3 font-semibold text-green-900 whitespace-nowrap">
                        {isHi ? op.nameHi : op.name} <span className="font-normal text-green-700">· {getVillageDisplayName(op.homeVillage, lang)}</span>
                      </td>
                      {fullDayJob ? (
                        <td colSpan={3} className="py-1.5 px-1.5">
                          <div className="rounded-lg bg-amber-100 border border-amber-300 text-amber-950 px-3 py-1.5 text-center">
                            <span className="font-bold">{getSlotLabel('full-day', lang)}</span>
                            {' · '}
                            <span className="font-semibold">{fullDayJob.id}</span> · {getVillageDisplayName(fullDayJob.village, lang)}
                            <span className="ml-1.5 text-[10px] opacity-80">
                              +{getTravelMinutes(prevVillage, fullDayJob.village)}m {isHi ? 'सफर' : 'travel'}
                            </span>
                          </div>
                        </td>
                      ) : (
                        REGULAR_TIME_SLOTS.map((slot) => {
                          const job = dayActive.find(
                            (b) =>
                              b.operatorId === op.id &&
                              b.startMin < slot.endMin &&
                              slot.startMin < b.endMin,
                          )
                          if (!job) {
                            return (
                              <td key={slot.id} className="py-1.5 px-1.5">
                                <div className="rounded-lg bg-green-50 text-green-800 px-2 py-1 text-center font-medium">
                                  {isHi ? 'खाली' : 'Free'}
                                </div>
                              </td>
                            )
                          }
                          const travel = getTravelMinutes(prevVillage, job.village)
                          prevVillage = job.village
                          return (
                            <td key={slot.id} className="py-1.5 px-1.5">
                              <div className="rounded-lg bg-amber-100 text-amber-900 px-2 py-1 text-center">
                                <span className="font-semibold">{job.id}</span> · {getVillageDisplayName(job.village, lang)}
                                <span className="block text-[10px] opacity-80">+{travel}m {isHi ? 'सफर' : 'travel'}</span>
                              </div>
                            </td>
                          )
                        })
                      )}
                    </tr>
                  )
                })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}
