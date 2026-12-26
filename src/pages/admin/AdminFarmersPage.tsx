import { useMemo, useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { INDORE_VILLAGES, formatINR, getVillageDisplayName } from '@/lib/scheduling'
import { useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

export function AdminFarmersPage() {
  const { lang } = useAuth()
  const isHi = lang === 'hi'
  const { farmers, fields, bookings, billItems, toolRentals } = useAdmin()
  const [query, setQuery] = useState('')
  const [villageFilter, setVillageFilter] = useState('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return farmers.filter((f) => {
      if (villageFilter !== 'all' && f.village !== villageFilter) return false
      if (!q) return true
      return (
        f.name.toLowerCase().includes(q) ||
        f.nameHi.toLowerCase().includes(q) ||
        f.phone.toLowerCase().includes(q) ||
        f.village.toLowerCase().includes(q)
      )
    })
  }, [farmers, query, villageFilter])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-green-900">
          {isHi ? `किसान निर्देशिका (${farmers.length})` : `Farmers Directory (${farmers.length})`}
        </h1>
        <p className="text-sm text-green-700">
          {isHi ? 'सभी पंजीकृत किसान (नए साइनअप सहित), खेत (एकड़), बुकिंग, बकाया और औजार किराया।' : 'All registered farmers (including new signups), fields in acres, bookings, dues, and tool rentals.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="size-4 text-green-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isHi ? 'नाम, फ़ोन या गाँव खोजें...' : 'Search name, phone, or village...'}
            className="h-10 pl-9 bg-white"
          />
        </div>
        <select value={villageFilter} onChange={(e) => setVillageFilter(e.target.value)} className="h-10 rounded-md border border-input bg-white px-3 text-sm">
          <option value="all">{isHi ? 'सभी गाँव' : 'All Villages'}</option>
          {INDORE_VILLAGES.map((v) => <option key={v} value={v}>{getVillageDisplayName(v, lang)}</option>)}
        </select>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((f) => {
          const fFields = fields.filter((x) => x.farmerId === f.id)
          const totalAcres = fFields.reduce((s, x) => s + x.acres, 0)
          const fBookings = bookings.filter((b) => b.farmerId === f.id)
          const due = billItems.filter((i) => i.farmerId === f.id && !i.paid).reduce((s, i) => s + i.amount, 0)
          const activeTools = toolRentals.filter((t) => t.farmerId === f.id && t.status === 'Active')
          return (
            <Card key={f.id} className="border-green-200 py-4 gap-2">
              <CardContent className="px-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-green-900">{isHi ? f.nameHi : f.name}</p>
                    <p className="text-green-700 inline-flex items-center gap-1 mt-0.5">
                      <MapPin className="size-3.5" />{getVillageDisplayName(f.village, lang)} · {f.phone || '—'}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] rounded bg-green-100 px-1.5 py-0.5 text-green-800">{f.id}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
                  <div className="rounded bg-green-50 p-2"><span className="block text-[10px] text-green-700">{isHi ? 'खेत' : 'Fields'}</span><strong>{fFields.length} ({totalAcres} ac)</strong></div>
                  <div className="rounded bg-green-50 p-2"><span className="block text-[10px] text-green-700">{isHi ? 'बुकिंग' : 'Bookings'}</span><strong>{fBookings.length}</strong></div>
                  <div className={`rounded p-2 ${due > 0 ? 'bg-amber-50 text-amber-900' : 'bg-green-50'}`}><span className="block text-[10px]">{isHi ? 'बकाया' : 'Due'}</span><strong>{formatINR(due)}</strong></div>
                </div>
                {activeTools.length > 0 && (
                  <p className="text-amber-800 font-medium">{isHi ? 'सक्रिय औजार:' : 'Active tools:'} {activeTools.map((t) => isHi ? t.toolNameHi : t.toolName).join(', ')}</p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
