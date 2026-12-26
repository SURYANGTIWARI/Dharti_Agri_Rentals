import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import {
  LOADER_EVENT_NAME,
  getNavigationLoaderReason,
  type LoaderTriggerReason,
} from '@/lib/loaderRules'

// Exact verified duration of public/dharti-loader.gif (30 frames × 100ms)
const GIF_DURATION_MS = 3000
const FADE_OUT_MS = 220

// Module-level guard prevents StrictMode double-triggers during initial load
let hasPlayedInitialOnBoot = false

interface LoaderEventDetail {
  reason: LoaderTriggerReason
  onComplete?: () => void
}

interface PageLoaderGateProps {
  children: ReactNode
}

export function PageLoaderGate({ children }: PageLoaderGateProps) {
  const location = useLocation()
  const [phase, setPhase] = useState<'playing' | 'fading' | 'done'>(() =>
    hasPlayedInitialOnBoot ? 'done' : 'playing',
  )
  const [runId, setRunId] = useState(1)
  const [prevPath, setPrevPath] = useState(location.pathname)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )

  const startedRunRef = useRef<number>(0)
  const fadeTimerRef = useRef<number | null>(null)
  const safetyTimerRef = useRef<number | null>(null)
  const pendingCallbackRef = useRef<(() => void) | null>(null)
  const lastEventTsRef = useRef<number>(0)
  const activeRunIdRef = useRef<number>(1)
  const [suppressNextNav, setSuppressNextNav] = useState(false)

  const clearTimers = useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current)
      fadeTimerRef.current = null
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current)
      safetyTimerRef.current = null
    }
  }, [])

  const startPlayback = useCallback(
    (onComplete?: () => void) => {
      // Deduplicate rapid duplicate events firing for the same navigation/action
      const now = Date.now()
      if (now - lastEventTsRef.current < 150) return
      lastEventTsRef.current = now

      clearTimers()
      startedRunRef.current = 0
      pendingCallbackRef.current = onComplete ?? null
      setSuppressNextNav(Boolean(onComplete))
      const nextId = activeRunIdRef.current + 1
      activeRunIdRef.current = nextId
      setRunId(nextId)
      setPhase('playing')
    },
    [clearTimers],
  )

  const scheduleFinish = useCallback(
    (currentRunId: number, delayMs: number) => {
      if (startedRunRef.current === currentRunId) return
      startedRunRef.current = currentRunId
      clearTimers()

      fadeTimerRef.current = window.setTimeout(() => {
        // Reveal destination page right as the GIF completes, then cross-fade smoothly
        const cb = pendingCallbackRef.current
        pendingCallbackRef.current = null
        cb?.()
        setPhase('fading')
      }, delayMs)
    },
    [clearTimers],
  )

  // Synchronously detect qualifying route changes (before destination paints)
  if (location.pathname !== prevPath) {
    const reason = getNavigationLoaderReason(prevPath, location.pathname)
    setPrevPath(location.pathname)
    if (suppressNextNav) {
      setSuppressNextNav(false)
    } else if (reason) {
      const nextId = runId + 1
      setRunId(nextId)
      setPhase('playing')
    }
  }

  // Keep activeRunIdRef aligned with current runId
  useEffect(() => {
    activeRunIdRef.current = runId
  }, [runId])

  // Track prefers-reduced-motion preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Listen for explicit login-success / signup-success events (never fired on failure)
  useEffect(() => {
    const handleLoaderEvent = (event: Event) => {
      const custom = event as CustomEvent<LoaderEventDetail>
      const reason = custom.detail?.reason
      if (reason === 'login-success' || reason === 'signup-success') {
        startPlayback(custom.detail.onComplete)
      }
    }
    window.addEventListener(LOADER_EVENT_NAME, handleLoaderEvent)
    return () => window.removeEventListener(LOADER_EVENT_NAME, handleLoaderEvent)
  }, [startPlayback])

  // Drive playback timer & scroll lock whenever a new playing run starts
  useEffect(() => {
    if (phase !== 'playing') return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    startedRunRef.current = 0

    if (reducedMotion) {
      scheduleFinish(runId, 250)
    } else {
      // Safety fallback in case a cached GIF resolves before onLoad fires
      safetyTimerRef.current = window.setTimeout(() => {
        scheduleFinish(runId, GIF_DURATION_MS)
      }, 450)
    }

    return () => {
      clearTimers()
      startedRunRef.current = 0
      document.body.style.overflow = prevOverflow
    }
  }, [runId, phase, reducedMotion, scheduleFinish, clearTimers])

  // Unmount overlay cleanly after fade-out completes
  useEffect(() => {
    if (phase !== 'fading') return
    const doneTimer = window.setTimeout(() => {
      hasPlayedInitialOnBoot = true
      setPhase('done')
    }, FADE_OUT_MS)
    return () => window.clearTimeout(doneTimer)
  }, [phase])

  return (
    <>
      {/* Render destination only after the GIF animation completes (fading/done) */}
      {phase !== 'playing' && children}

      {phase !== 'done' && (
        <div
          role="status"
          aria-label="Loading Dharti Agri Rentals"
          style={{ transitionDuration: `${FADE_OUT_MS}ms` }}
          className={`fixed inset-0 z-[100] flex items-center justify-center bg-white transition-opacity ease-out ${
            phase === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          {reducedMotion ? (
            <img
              src="/dharti-agri-rentals-logo.png"
              alt="Dharti Agri Rentals"
              className="h-auto w-[min(60vw,280px)] select-none object-contain"
            />
          ) : (
            <img
              key={runId}
              src={`/dharti-loader.gif?run=${runId}`}
              alt="Dharti Agri Rentals"
              className="h-auto w-[min(88vw,560px)] sm:w-[min(78vw,680px)] lg:w-[min(64vw,740px)] select-none object-contain"
              decoding="sync"
              loading="eager"
              draggable={false}
              onLoad={() => scheduleFinish(runId, GIF_DURATION_MS)}
              onError={() => scheduleFinish(runId, 0)}
            />
          )}
        </div>
      )}
    </>
  )
}
