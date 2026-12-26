import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { DhartiLogo } from '@/components/DhartiLogo'
import { FarmerLanguageSwitcher } from '@/components/FarmerLanguageSwitcher'
import { useAuth } from '@/store/AuthContext'

export function RoleHeader({
  roleTitle,
  roleTitleHi,
  badgeClass = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
}: {
  roleTitle: string
  roleTitleHi: string
  badgeClass?: string
}) {
  const { user, lang, setLang, logout } = useAuth()
  const navigate = useNavigate()
  const isHi = lang === 'hi'

  const handleLogout = async () => {
    await logout()
    navigate(user?.role === 'farmer' ? '/login/farmer' : '/login/admin', { replace: true })
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-green-200/80 bg-white/90 backdrop-blur-md shadow-xs dark:border-green-800 dark:bg-green-950/90">
      <div className="mx-auto flex h-16 sm:h-20 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden sm:flex shrink-0">
            <DhartiLogo to="/" />
          </div>
          <img
            src="/dharti-agri-rentals-logo.png"
            alt="Dharti Agri Rentals logo"
            className="h-10 w-auto shrink-0 object-contain sm:hidden"
          />
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${badgeClass}`}>
            {isHi ? roleTitleHi : roleTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="hidden md:inline text-sm font-medium text-green-900 dark:text-green-100 truncate max-w-[180px]">
            {isHi ? user?.nameHi : user?.name}
          </span>
          <FarmerLanguageSwitcher lang={lang} onChange={setLang} />
          <button
            type="button"
            onClick={handleLogout}
            aria-label={isHi ? 'लॉग आउट करें' : 'Log out'}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-green-200 bg-white px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-green-900 hover:bg-green-50 transition-colors shadow-sm cursor-pointer dark:border-green-700 dark:bg-slate-900 dark:text-green-100"
          >
            <LogOut className="size-3.5 sm:size-4 shrink-0 text-green-700 dark:text-green-400" />
            <span className="hidden sm:inline">{isHi ? 'लॉग आउट' : 'Logout'}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
