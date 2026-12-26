import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { MessageSquare, X } from 'lucide-react'
import { Outlet, useLocation } from 'react-router-dom'
import { DhartiFooter } from '@/components/DhartiFooter'
import { FarmerNavbar } from '@/components/FarmerNavbar'
import { LocationPromptModal } from '@/components/LocationPromptModal'
import { RoleRouteGuard } from '@/components/RoleRouteGuard'
import { WhatsAppButton } from '@/components/WhatsAppButton'
import { FarmerProvider, useFarmer } from '@/store/FarmerContext'

const SECTION_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1] as const,
}

function FarmerShell() {
  const location = useLocation()
  const { lang, t, toast, clearToast } = useFarmer()

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950 dark:via-emerald-950 dark:to-teal-950">
        <FarmerNavbar />
        <LocationPromptModal />

        <div className="mx-auto max-w-7xl px-4 pt-5 pb-24 sm:pb-14">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              {t.demoBadge}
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

        <DhartiFooter lang={lang} mode="farmer" />
        <WhatsAppButton />

        {/* Simulated SMS Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-20 sm:bottom-24 right-4 left-4 sm:left-auto sm:max-w-md z-50 flex items-start gap-3 rounded-xl border border-green-200 bg-white p-4 shadow-xl dark:border-green-800 dark:bg-slate-900"
            >
              <MessageSquare
                className={`size-5 shrink-0 mt-0.5 ${
                  toast.tone === 'warning'
                    ? 'text-amber-600'
                    : toast.tone === 'info'
                      ? 'text-blue-600'
                      : 'text-green-600'
                }`}
              />
              <p className="flex-1 text-sm font-medium text-green-900 dark:text-green-100">
                {lang === 'hi' ? toast.textHi : toast.text}
              </p>
              <button
                type="button"
                onClick={clearToast}
                aria-label={lang === 'hi' ? 'संदेश बंद करें' : 'Close message'}
                className="rounded p-1 text-green-700 hover:bg-green-50 dark:text-green-300 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

export function FarmerDashboardPage() {
  return (
    <RoleRouteGuard allowedRole="farmer">
      <FarmerProvider>
        <FarmerShell />
      </FarmerProvider>
    </RoleRouteGuard>
  )
}
