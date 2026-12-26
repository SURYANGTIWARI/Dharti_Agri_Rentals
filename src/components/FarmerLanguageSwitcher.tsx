import { useEffect, useRef, useState } from 'react'
import { Globe, ChevronDown, Check } from 'lucide-react'
import type { FarmerLang } from '@/types/farmer'

const OPTIONS: { code: FarmerLang; native: string }[] = [
  { code: 'en', native: 'English' },
  { code: 'hi', native: 'हिंदी' },
]

export function FarmerLanguageSwitcher({
  lang,
  onChange,
  frosted = false,
}: {
  lang: FarmerLang
  onChange: (lang: FarmerLang) => void
  frosted?: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const current = OPTIONS.find((o) => o.code === lang) ?? OPTIONS[0]

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Switch language"
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-green-950 transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 cursor-pointer ${
          frosted
            ? 'border-white/50 bg-white/65 backdrop-blur-md hover:bg-white/75'
            : 'border-green-200 dark:border-green-700 bg-white dark:bg-slate-900 text-green-800 dark:text-green-200 hover:border-green-400 dark:hover:border-green-500'
        }`}
      >
        <Globe className="size-4 flex-shrink-0" />
        <span className="hidden sm:inline">{current.native}</span>
        <ChevronDown
          className={`size-3.5 text-green-600 dark:text-green-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select language"
          className="absolute right-0 top-full mt-2 w-32 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50 overflow-hidden"
        >
          {OPTIONS.map((o) => (
            <button
              key={o.code}
              type="button"
              role="option"
              aria-selected={lang === o.code}
              onClick={() => {
                onChange(o.code)
                setOpen(false)
              }}
              className="flex w-full items-center justify-between px-4 py-2.5 text-sm hover:bg-green-50 dark:hover:bg-green-950 transition-colors text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <span className="font-medium">{o.native}</span>
              {lang === o.code && <Check className="size-4 text-green-600 dark:text-green-400" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
