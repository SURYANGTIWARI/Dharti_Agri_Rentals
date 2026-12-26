export type LoaderTriggerReason =
  | 'initial'
  | 'leave-landing'
  | 'return-landing'
  | 'login-success'
  | 'signup-success'

export const LOADER_EVENT_NAME = 'dharti:loader-trigger'

function normalizePath(pathname: string): string {
  if (!pathname) return '/'
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

/**
 * Exact GIF playback rules for route transitions:
 * - Landing ('/') -> Any other page: PLAY
 * - Any other page -> Landing ('/'): PLAY
 * - Internal dashboard switches (/farmer <-> /farmer/*) or any two non-landing routes: DO NOT PLAY
 * - Same path / hash-only changes: DO NOT PLAY
 */
export function getNavigationLoaderReason(
  fromPath: string,
  toPath: string,
): Extract<LoaderTriggerReason, 'leave-landing' | 'return-landing'> | null {
  const from = normalizePath(fromPath)
  const to = normalizePath(toPath)
  if (from === to) return null
  if (from === '/' && to !== '/') return 'leave-landing'
  if (from !== '/' && to === '/') return 'return-landing'
  return null
}

/**
 * Call ONLY after a successful login or account creation event
 * (never on failed validation or failed API responses).
 */
export function triggerAuthSuccessLoader(
  reason: 'login-success' | 'signup-success',
  onComplete?: () => void,
): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent(LOADER_EVENT_NAME, {
      detail: { reason, onComplete },
    }),
  )
}
