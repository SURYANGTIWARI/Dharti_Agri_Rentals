import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LogOut, Menu, X, MapPin } from 'lucide-react'
import { DhartiLogo } from '@/components/DhartiLogo'
import { FarmerLanguageSwitcher } from '@/components/FarmerLanguageSwitcher'
import { getVillageDisplayName } from '@/lib/scheduling'
import { useAuth } from '@/store/AuthContext'
import { useFarmer } from '@/store/FarmerContext'

const NAV_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1] as const,
}

export function FarmerNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { lang, setLang, t, selectedVillage, setLocationModalOpen } = useFarmer()
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login/farmer', { replace: true })
  }

  const items = [
    { label: t.nav.home, to: '/farmer', end: true },
    { label: t.nav.machinery, to: '/farmer/machinery', end: false },
    { label: t.nav.bookings, to: '/farmer/bookings', end: false },
    { label: t.nav.payments, to: '/farmer/payments', end: false },
    { label: t.nav.tools, to: '/farmer/tools', end: false },
  ] as const

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  return (
    <header className="sticky top-0 z-40 w-full border-b border-green-200/80 bg-white/90 backdrop-blur-md shadow-xs dark:border-green-800 dark:bg-green-950/90">
      <div className="mx-auto flex h-16 sm:h-20 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4">
        <div className="hidden sm:flex shrink-0">
          <DhartiLogo to="/" />
        </div>
        <Link
          to="/"
          aria-label="Dharti Agri Rentals home"
          className="inline-flex sm:hidden items-center gap-1.5 shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
        >
          <img
            src="/dharti-agri-rentals-logo.png"
            alt="Dharti Agri Rentals logo"
            className="h-10 w-auto shrink-0 object-contain"
          />
          <span className="hidden min-[360px]:inline text-base font-bold tracking-tight text-green-900 dark:text-green-100 whitespace-nowrap">
            Dharti
          </span>
        </Link>

        {/* Desktop horizontal navigation — 5 items (Subsidy removed for farmers) */}
        <nav aria-label="Farmer dashboard navigation" className="hidden lg:flex items-center gap-1 xl:gap-2">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative inline-flex items-center justify-center rounded-md px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
                  isActive
                    ? 'text-white'
                    : 'text-green-800 hover:bg-green-100/80 hover:text-green-900 dark:text-green-200 dark:hover:bg-green-900/70 dark:hover:text-green-50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="farmer-nav-active-pill"
                      transition={NAV_TRANSITION}
                      className="absolute inset-0 z-0 rounded-md bg-green-600 shadow-sm"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800 whitespace-nowrap">
            {lang === 'hi' ? 'किसान' : 'Farmer'}
          </span>
          {/* Village Chip beside language selector */}
          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            aria-label={lang === 'hi' ? 'गाँव बदलें' : 'Change service village'}
            className="inline-flex items-center gap-1 rounded-full border border-green-200 dark:border-green-700 bg-green-50/90 dark:bg-green-900/60 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-green-800 dark:text-green-200 hover:border-green-400 dark:hover:border-green-500 transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 cursor-pointer max-w-[110px] sm:max-w-none"
          >
            <MapPin className="size-3.5 sm:size-4 shrink-0 text-green-600 dark:text-green-400" />
            <span className="truncate">{getVillageDisplayName(selectedVillage, lang)}</span>
          </button>

          <FarmerLanguageSwitcher lang={lang} onChange={setLang} />

          <button
            type="button"
            onClick={handleLogout}
            aria-label={lang === 'hi' ? 'लॉग आउट करें' : 'Log out'}
            className="hidden lg:inline-flex size-9 items-center justify-center rounded-full border border-green-200 bg-white text-green-800 hover:bg-green-50 transition-colors shadow-sm cursor-pointer dark:border-green-700 dark:bg-slate-900 dark:text-green-200"
          >
            <LogOut className="size-4" />
          </button>

          {/* Mobile / tablet menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="farmer-mobile-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-md border border-green-200 bg-white text-green-800 shadow-xs transition-colors hover:bg-green-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 lg:hidden dark:border-green-700 dark:bg-green-950 dark:text-green-200 dark:hover:bg-green-900 cursor-pointer"
          >
            {mobileOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile / tablet vertical navigation panel */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.nav
            id="farmer-mobile-nav"
            aria-label="Farmer dashboard mobile navigation"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-green-200/80 bg-white/95 px-4 py-3 shadow-sm lg:hidden dark:border-green-800 dark:bg-green-950/95"
          >
            <ul className="flex flex-col gap-1">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex h-11 w-full items-center rounded-md px-3.5 text-sm font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
                        isActive
                          ? 'bg-green-600 text-white shadow-sm'
                          : 'text-green-800 hover:bg-green-100/80 hover:text-green-900 dark:text-green-200 dark:hover:bg-green-900/70 dark:hover:text-green-50'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    void handleLogout()
                  }}
                  className="flex h-11 w-full items-center gap-2 rounded-md px-3.5 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer dark:text-red-300 dark:hover:bg-red-950/50"
                >
                  <LogOut className="size-4" />
                  <span>{lang === 'hi' ? 'लॉग आउट' : 'Logout'}</span>
                </button>
              </li>
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
