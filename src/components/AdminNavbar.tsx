import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LogOut, Menu, X } from 'lucide-react'
import { DhartiLogo } from '@/components/DhartiLogo'
import { FarmerLanguageSwitcher } from '@/components/FarmerLanguageSwitcher'
import { useAuth } from '@/store/AuthContext'

const NAV_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1] as const,
}

export function AdminNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, lang, setLang, logout } = useAuth()
  const navigate = useNavigate()
  const isHi = lang === 'hi'

  const isOwner = user?.role === 'owner'
  const items = isOwner
    ? ([
        { label: isHi ? 'होम' : 'Home', to: '/admin', end: true },
        { label: isHi ? 'मशीनें' : 'Machinery', to: '/admin/machinery', end: false },
        { label: isHi ? 'किसान' : 'Farmers', to: '/admin/farmers', end: false },
        { label: isHi ? 'सारांश' : 'Overview', to: '/admin/overview', end: false },
        { label: isHi ? 'बिल' : 'Bills', to: '/admin/bills', end: false },
        { label: isHi ? 'रिपोर्ट' : 'Reports', to: '/admin/reports', end: false },
      ] as const)
    : ([
        { label: isHi ? 'होम' : 'Home', to: '/admin', end: true },
        { label: isHi ? 'मशीनें' : 'Machinery', to: '/admin/machinery', end: false },
        { label: isHi ? 'किसान' : 'Farmers', to: '/admin/farmers', end: false },
        { label: isHi ? 'बिल' : 'Bills', to: '/admin/bills', end: false },
      ] as const)

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const handleLogout = async () => {
    await logout()
    navigate('/login/admin', { replace: true })
  }

  const roleBadge = user?.role === 'owner'
    ? (isHi ? 'मालिक' : 'Owner')
    : (isHi ? 'स्टाफ / मैनेजर' : 'Staff / Manager')

  return (
    <header className="sticky top-0 z-40 w-full border-b border-green-200/80 bg-white/90 backdrop-blur-md shadow-xs dark:border-green-800 dark:bg-green-950/90">
      <div className="mx-auto flex h-16 sm:h-20 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4">
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex shrink-0">
            <DhartiLogo to="/" />
          </div>
          <Link to="/" className="inline-flex sm:hidden items-center gap-1.5 shrink-0" aria-label="Dharti Agri Rentals home">
            <img src="/dharti-agri-rentals-logo.png" alt="Dharti Agri Rentals logo" className="h-10 w-auto shrink-0 object-contain" />
            <span className="hidden min-[360px]:inline text-base font-bold tracking-tight text-green-900">Dharti</span>
          </Link>
        </div>

        {/* Desktop horizontal navigation — exact same design as FarmerNavbar */}
        <nav aria-label="Admin dashboard navigation" className="hidden lg:flex items-center gap-1 xl:gap-1.5">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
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
                      layoutId="admin-nav-active-pill"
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
          <span className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800 whitespace-nowrap">
            {roleBadge}
          </span>
          <FarmerLanguageSwitcher lang={lang} onChange={setLang} />
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label={isHi ? 'लॉग आउट करें' : 'Log out'}
            className="hidden lg:inline-flex size-9 items-center justify-center rounded-full border border-green-200 bg-white text-green-800 hover:bg-green-50 transition-colors shadow-sm cursor-pointer"
          >
            <LogOut className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="admin-mobile-nav"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-md border border-green-200 bg-white text-green-800 shadow-xs hover:bg-green-50 lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.nav
            id="admin-mobile-nav"
            aria-label="Admin mobile navigation"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-green-200/80 bg-white/95 px-4 py-3 shadow-sm lg:hidden"
          >
            <ul className="flex flex-col gap-1">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex h-11 w-full items-center rounded-md px-3.5 text-sm font-medium transition-colors ${
                        isActive ? 'bg-green-600 text-white shadow-sm' : 'text-green-800 hover:bg-green-100/80'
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
                  onClick={() => { setMobileOpen(false); void handleLogout() }}
                  className="flex h-11 w-full items-center gap-2 rounded-md px-3.5 text-sm font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="size-4" />
                  <span>{isHi ? 'लॉग आउट' : 'Logout'}</span>
                </button>
              </li>
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
