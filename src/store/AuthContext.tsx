import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import type { FarmerLang } from '@/types/farmer'

export type UserRole = 'farmer' | 'owner' | 'staff' | 'operator'

export interface AuthUser {
  id: string
  role: UserRole
  name: string
  nameHi: string
  identifier: string
  phone: string
  village: string
  operatorId: string | null
  farmerId: string | null
  createdAt?: string
}

export function roleHomePath(role: UserRole): string {
  switch (role) {
    case 'farmer':
      return '/farmer'
    case 'owner':
    case 'staff':
      return '/admin'
    case 'operator':
      return '/operator'
  }
}

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  lang: FarmerLang
  setLang: (lang: FarmerLang) => void
  setUser: (user: AuthUser | null) => void
  refreshAuth: () => Promise<AuthUser | null>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)
const LANG_KEY = 'dharti-app-lang'

export async function loadAuthUserProfile(uid: string, fallbackEmail = ''): Promise<AuthUser | null> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, role, name, name_hi, phone, email, village, operator_id, created_at')
    .eq('id', uid)
    .maybeSingle()

  if (error || !profile) return null

  let farmerId: string | null = null
  if (profile.role === 'farmer') {
    const { data: farmerRow } = await supabase
      .from('farmers')
      .select('id')
      .eq('profile_id', uid)
      .maybeSingle()
    farmerId = farmerRow?.id ?? null
  }

  return {
    id: profile.id,
    role: profile.role as UserRole,
    name: profile.name,
    nameHi: profile.name_hi,
    identifier: profile.email || fallbackEmail || profile.phone,
    phone: profile.phone,
    village: profile.village,
    operatorId: profile.operator_id ?? null,
    farmerId,
    createdAt: profile.created_at,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [lang, setLangState] = useState<FarmerLang>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'hi'
    } catch {
      return 'hi'
    }
  })

  const setLang = useCallback((next: FarmerLang) => {
    setLangState(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // ignore
    }
    document.documentElement.lang = next
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const refreshAuth = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession()
      const sessionUser = data.session?.user
      if (!sessionUser) {
        setUser(null)
        return null
      }
      const loaded = await loadAuthUserProfile(sessionUser.id, sessionUser.email ?? '')
      setUser(loaded)
      return loaded
    } catch {
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      const sessionUser = data.session?.user
      if (sessionUser) {
        const loaded = await loadAuthUserProfile(sessionUser.id, sessionUser.email ?? '')
        if (active) setUser(loaded)
      }
      if (active) setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null)
        return
      }
      void loadAuthUserProfile(session.user.id, session.user.email ?? '').then((loaded) => {
        if (active) setUser(loaded)
      })
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const logout = useCallback(async () => {
    await supabase.auth.signOut()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, lang, setLang, setUser, refreshAuth, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
