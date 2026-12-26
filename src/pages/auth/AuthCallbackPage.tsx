import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DhartiLogo } from '@/components/DhartiLogo'
import { supabase } from '@/lib/supabase'
import { loadAuthUserProfile, roleHomePath, useAuth } from '@/store/AuthContext'

export function AuthCallbackPage() {
  const { setUser, lang } = useAuth()
  const navigate = useNavigate()
  const isHi = lang === 'hi'
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState<string>('')

  useEffect(() => {
    let active = true
    async function finishAuth() {
      try {
        const url = new URL(window.location.href)
        const errorDesc = url.searchParams.get('error_description') || url.hash.match(/error_description=([^&]+)/)?.[1]
        if (errorDesc) {
          throw new Error(decodeURIComponent(errorDesc.replace(/\+/g, ' ')))
        }

        const code = url.searchParams.get('code')
        if (code) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code)
          if (exErr) throw exErr
        }

        // Let Supabase settle session from hash/PKCE exchange
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error
        const sessionUser = data.session?.user
        if (!sessionUser) {
          if (active) {
            setStatus('success')
            setMessage(
              isHi
                ? 'आपका ईमेल सत्यापित हो गया है! कृपया अब लॉगिन करें।'
                : 'Email confirmed! You can now sign in with your account.',
            )
          }
          return
        }

        const loaded = await loadAuthUserProfile(sessionUser.id, sessionUser.email ?? '')
        if (!loaded) {
          throw new Error(isHi ? 'प्रोफ़ाइल लोड नहीं हो सकी।' : 'Could not load your account profile.')
        }
        if (active) {
          setUser(loaded)
          setStatus('success')
          setMessage(isHi ? 'खाता सत्यापित हो गया! आपको डैशबोर्ड पर भेजा जा रहा है...' : 'Email verified! Redirecting to your dashboard...')
          window.setTimeout(() => navigate(roleHomePath(loaded.role), { replace: true }), 900)
        }
      } catch (err) {
        if (active) {
          setStatus('error')
          setMessage((err as Error).message)
        }
      }
    }
    void finishAuth()
    return () => { active = false }
  }, [isHi, navigate, setUser])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4">
      <Card className="w-full max-w-md border-green-200 shadow-md">
        <CardHeader className="items-center text-center space-y-3">
          <DhartiLogo size="sm" to="/" />
          {status === 'loading' && <Loader2 className="size-8 animate-spin text-green-600" />}
          {status === 'success' && <CheckCircle2 className="size-8 text-green-600" />}
          {status === 'error' && <AlertCircle className="size-8 text-red-600" />}
          <CardTitle className="text-xl text-green-900">
            {status === 'loading'
              ? isHi ? 'सत्यापन जारी है...' : 'Confirming your account...'
              : status === 'success'
                ? isHi ? 'ईमेल सत्यापित!' : 'Email Confirmed'
                : isHi ? 'सत्यापन विफल' : 'Confirmation Error'}
          </CardTitle>
          <CardDescription className="text-green-700">{message}</CardDescription>
        </CardHeader>
        {status !== 'loading' && (
          <CardContent>
            <Button asChild size="lg" className="w-full bg-green-600 hover:bg-green-700 text-white">
              <Link to="/login/farmer">
                {isHi ? 'किसान लॉगिन पर जाएँ' : 'Go to Farmer Login'}
              </Link>
            </Button>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
