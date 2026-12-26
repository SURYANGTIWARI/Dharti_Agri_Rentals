import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AlertCircle, Loader2, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DhartiLogo } from '@/components/DhartiLogo'
import { FarmerLanguageSwitcher } from '@/components/FarmerLanguageSwitcher'
import { triggerAuthSuccessLoader } from '@/lib/loaderRules'
import { supabase } from '@/lib/supabase'
import { loadAuthUserProfile, roleHomePath, useAuth } from '@/store/AuthContext'

export function AdminLoginPage() {
  const { user, loading, lang, setLang, setUser } = useAuth()
  const navigate = useNavigate()
  const isHi = lang === 'hi'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!loading && user) {
    return <Navigate to={roleHomePath(user.role)} replace />
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const { data, error: loginErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })
      if (loginErr || !data.user) throw loginErr ?? new Error('Invalid email or password.')
      const loaded = await loadAuthUserProfile(data.user.id, email.trim().toLowerCase())
      if (!loaded || !['owner', 'staff', 'operator'].includes(loaded.role)) {
        await supabase.auth.signOut()
        throw new Error(
          isHi
            ? 'यह खाता एडमिन नहीं है। कृपया किसान लॉगिन का उपयोग करें।'
            : 'This account is not an Admin/Staff/Operator account. Use Farmer Login.',
        )
      }
      triggerAuthSuccessLoader('login-success', () => {
        setUser(loaded)
        navigate(roleHomePath(loaded.role), { replace: true })
      })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950 dark:via-emerald-950 dark:to-teal-950 px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between gap-3">
          <DhartiLogo size="sm" to="/" />
          <FarmerLanguageSwitcher lang={lang} onChange={setLang} />
        </div>

        <Card className="border-green-200 dark:border-green-800 shadow-md">
          <CardHeader className="space-y-1.5">
            <div className="inline-flex size-10 items-center justify-center rounded-lg bg-green-100 text-green-700">
              <Lock className="size-5" />
            </div>
            <CardTitle className="text-xl text-green-900">
              {isHi ? 'एडमिन लॉगिन' : 'Admin Login'}
            </CardTitle>
            <CardDescription className="text-green-700">
              {isHi
                ? 'मालिक, स्टाफ और ऑपरेटर के लिए। Supabase Auth और RLS से सुरक्षित।'
                : 'For Owner, Staff, and Operator accounts only. Secured by Supabase Auth & Row Level Security.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label htmlFor="admin-email" className="text-xs font-medium text-green-900">{isHi ? 'ईमेल' : 'Email'}</label>
                <Input id="admin-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@dharti.demo" className="h-11 bg-white" />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-password" className="text-xs font-medium text-green-900">{isHi ? 'पासवर्ड' : 'Password'}</label>
                <Input id="admin-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" className="h-11 bg-white" />
              </div>
              <Button type="submit" size="lg" disabled={busy} className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold gap-2">
                {busy && <Loader2 className="size-4 animate-spin" />}
                <span>{isHi ? 'लॉगिन करें' : 'Sign In'}</span>
              </Button>
            </form>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">{isHi ? 'डेमो एडमिन खाते:' : 'Demo Admin Accounts:'}</p>
              <p className="font-mono">Owner: owner@dharti.demo / owner123</p>
              <p className="font-mono">Staff: staff@dharti.demo / staff123</p>
              <p className="font-mono">Operator: operator1@dharti.demo / operator123</p>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs text-green-700">
              <Link to="/" className="hover:underline">← {isHi ? 'होम पेज' : 'Back to Home'}</Link>
              <Link to="/login/farmer" className="font-semibold text-green-800 hover:underline">{isHi ? 'किसान लॉगिन →' : 'Farmer Login →'}</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
