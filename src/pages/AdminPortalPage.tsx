import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { MessageSquare, X } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { AdminNavbar } from '@/components/AdminNavbar'
import { DhartiFooter } from '@/components/DhartiFooter'
import { AdminProvider, useAdmin } from '@/store/AdminContext'
import { useAuth } from '@/store/AuthContext'

const SECTION_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1] as const,
}

function AdminShell() {
  const location = useLocation()
  const { toast, clearToast } = useAdmin()
  const { lang } = useAuth()

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950 dark:via-emerald-950 dark:to-teal-950">
        <AdminNavbar />

        <div className="mx-auto max-w-7xl px-4 pt-5 pb-14">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
              {lang === 'hi' ? 'डेमो SMS व मैप' : 'Demo SMS & Map'}
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.main
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SECTION_TRANSITION}
            >
              <Outlet />
            </motion.main>
          </AnimatePresence>
        </div>

        <DhartiFooter lang={lang} mode="admin" />

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 flex items-start gap-3 rounded-xl border border-green-200 bg-white p-4 shadow-xl"
            >
              <MessageSquare className={`size-5 shrink-0 mt-0.5 ${toast.tone === 'error' ? 'text-red-600' : toast.tone === 'warning' ? 'text-amber-600' : 'text-green-600'}`} />
              <p className="flex-1 text-sm font-medium text-green-900">{toast.text}</p>
              <button type="button" onClick={clearToast} aria-label="Close message" className="rounded p-1 text-green-700 hover:bg-green-50 cursor-pointer">
                <X className="size-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

export function OwnerOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, lang } = useAuth()
  if (user?.role === 'owner') return <>{children}</>
  return (
    <div className="mx-auto max-w-md rounded-xl border border-amber-200 bg-white p-6 text-center space-y-3 shadow-sm mt-8">
      <h1 className="text-xl font-bold text-green-900">
        {lang === 'hi' ? 'अनुमति नहीं है (403)' : 'Access Denied (403)'}
      </h1>
      <p className="text-sm text-green-700">
        {lang === 'hi'
          ? 'यह पेज (आय, EMI, सब्सिडी और ऑपरेटर वेतन) केवल मालिक के लिए है।'
          : 'This page (income, EMIs, subsidy, and operator pay) is restricted to the Owner account.'}
      </p>
      <a href="/admin" className="inline-flex h-10 items-center rounded-md bg-green-600 px-5 text-sm font-semibold text-white">
        {lang === 'hi' ? 'होम पर वापस जाएँ' : 'Back to Admin Home'}
      </a>
    </div>
  )
}

export function AdminPortalPage() {
  const { user, loading, lang } = useAuth()
  if (loading) return null
  if (!user) return <Navigate to="/login/admin" replace />
  if (!['owner', 'staff'].includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4">
        <div className="rounded-xl border border-amber-200 bg-white p-6 max-w-md text-center space-y-3 shadow-sm">
          <h1 className="text-xl font-bold text-green-900">
            {lang === 'hi' ? 'अनुमति नहीं है (403)' : 'Access Denied (403)'}
          </h1>
          <p className="text-sm text-green-700">
            {lang === 'hi' ? 'यह पेज केवल मालिक और स्टाफ के लिए है।' : 'Admin portal is restricted to Owner and Staff accounts.'}
          </p>
          <a href={user.role === 'farmer' ? '/farmer' : '/operator'} className="inline-flex h-10 items-center rounded-md bg-green-600 px-5 text-sm font-semibold text-white">
            {lang === 'hi' ? 'अपने डैशबोर्ड पर जाएँ' : 'Go to My Dashboard'}
          </a>
        </div>
      </div>
    )
  }

  return (
    <AdminProvider>
      <AdminShell />
    </AdminProvider>
  )
}
