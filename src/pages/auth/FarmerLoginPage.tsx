import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, KeyRound, Loader2, Phone, ShieldCheck, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DhartiLogo } from '@/components/DhartiLogo'
import { FarmerLanguageSwitcher } from '@/components/FarmerLanguageSwitcher'
import { triggerAuthSuccessLoader } from '@/lib/loaderRules'
import { INDORE_VILLAGES, getVillageDisplayName } from '@/lib/scheduling'
import { supabase } from '@/lib/supabase'
import { loadAuthUserProfile, roleHomePath, useAuth } from '@/store/AuthContext'

function toFarmerEmail(identifier: string): string {
  const trimmed = identifier.trim().toLowerCase()
  if (trimmed.includes('@')) return trimmed
  const digits = trimmed.replace(/\D/g, '').slice(-10)
  if (digits === '9826144210') return 'farmer@dharti.demo'
  return `${digits}@farmer.dharti.demo`
}

export function FarmerLoginPage() {
  const { user, loading, lang, setLang, setUser } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const isHi = lang === 'hi'

  const [mode, setMode] = useState<'login' | 'signup'>(
    params.get('mode') === 'signup' ? 'signup' : 'login',
  )
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password')

  const [identifier, setIdentifier] = useState('')
  const [phoneInput, setPhoneInput] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [village, setVillage] = useState('Sanwer')
  const [otp, setOtp] = useState('')
  const [demoOtpSent, setDemoOtpSent] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!loading && user) {
    return <Navigate to={roleHomePath(user.role)} replace />
  }

  const handleRequestOtp = () => {
    setError(null)
    if (identifier.trim().length < 6) {
      setError(isHi ? 'कृपया मोबाइल नंबर या ईमेल दर्ज करें।' : 'Enter your mobile number or email.')
      return
    }
    setDemoOtpSent('123456')
    setOtp('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const email = toFarmerEmail(identifier)
      if (mode === 'signup') {
        const rawPhone = phoneInput.trim() || (!identifier.includes('@') ? identifier : '')
        const digits = rawPhone.replace(/\D/g, '').slice(-10)
        const formattedPhone = digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : rawPhone
        const redirectTo = `${window.location.origin}/auth/callback`
        const { data, error: signErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectTo,
            data: { name: name.trim(), name_hi: name.trim(), phone: formattedPhone, village },
          },
        })
        if (signErr) throw signErr
        if (!data.session?.user) {
          setError(
            isHi
              ? 'खाता बन गया! पुष्टि लिंक आपके ईमेल पर भेजा गया है। लिंक क्लिक करने पर आप सीधे पोर्टल में आ जाएंगे।'
              : `Account created! Click the confirmation link sent to ${email} (redirects to ${redirectTo}).`,
          )
          return
        }
        const loaded = await loadAuthUserProfile(data.session.user.id, email)
        if (!loaded) throw new Error('Profile could not be loaded.')
        triggerAuthSuccessLoader('signup-success', () => {
          setUser(loaded)
          navigate('/farmer', { replace: true })
        })
      } else if (loginMethod === 'otp') {
        if (otp.trim() !== '123456' || email !== 'farmer@dharti.demo') {
          throw new Error(isHi ? 'डेमो OTP केवल डेमो किसान खाते के लिए है (123456)।' : 'Simulated Demo OTP works for the demo farmer account (123456).')
        }
        const { data, error: otpErr } = await supabase.auth.signInWithPassword({
          email: 'farmer@dharti.demo',
          password: 'farmer123',
        })
        if (otpErr || !data.user) throw otpErr ?? new Error('Login failed.')
        const loaded = await loadAuthUserProfile(data.user.id, email)
        if (!loaded) throw new Error('Profile not found.')
        triggerAuthSuccessLoader('login-success', () => {
          setUser(loaded)
          navigate('/farmer', { replace: true })
        })
      } else {
        const { data, error: loginErr } = await supabase.auth.signInWithPassword({ email, password })
        if (loginErr || !data.user) throw loginErr ?? new Error('Invalid credentials.')
        const loaded = await loadAuthUserProfile(data.user.id, email)
        if (!loaded || loaded.role !== 'farmer') {
          await supabase.auth.signOut()
          throw new Error(
            isHi ? 'कृपया एडमिन लॉगिन पेज का उपयोग करें।' : 'Please use the Admin Login page for staff, operator, or owner accounts.',
          )
        }
        triggerAuthSuccessLoader('login-success', () => {
          setUser(loaded)
          navigate('/farmer', { replace: true })
        })
      }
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
          <CardHeader className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-green-50 p-1 dark:bg-green-950/70">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null) }}
                className={`h-9 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'login' ? 'bg-green-600 text-white shadow-xs' : 'text-green-800 hover:bg-green-100/70'
                }`}
              >
                {isHi ? 'किसान लॉगिन' : 'Farmer Login'}
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(null) }}
                className={`h-9 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'signup' ? 'bg-green-600 text-white shadow-xs' : 'text-green-800 hover:bg-green-100/70'
                }`}
              >
                {isHi ? 'नया खाता' : 'Sign Up'}
              </button>
            </div>
            <div>
              <CardTitle className="text-xl text-green-900 dark:text-green-100">
                {mode === 'signup'
                  ? isHi ? 'किसान खाता बनाएं' : 'Create Farmer Account'
                  : isHi ? 'किसान पोर्टल में लॉगिन करें' : 'Sign in to Farmer Portal'}
              </CardTitle>
              <CardDescription className="text-green-700 dark:text-green-300 mt-1">
                {mode === 'signup'
                  ? isHi ? 'केवल किसान खुद नया खाता बना सकते हैं।' : 'Only farmers can self-register. Staff & operators are added by the Owner.'
                  : isHi ? 'Supabase Auth से सुरक्षित लॉगिन (पासवर्ड या डेमो OTP)।' : 'Secured by Supabase Auth & Row Level Security.'}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {mode === 'login' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setLoginMethod('password'); setError(null) }}
                  className={`flex-1 h-9 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    loginMethod === 'password' ? 'border-green-600 bg-green-50 text-green-900' : 'border-green-200 text-green-700'
                  }`}
                >
                  <KeyRound className="size-3.5" />
                  {isHi ? 'पासवर्ड' : 'Password'}
                </button>
                <button
                  type="button"
                  onClick={() => { setLoginMethod('otp'); setError(null) }}
                  className={`flex-1 h-9 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    loginMethod === 'otp' ? 'border-green-600 bg-green-50 text-green-900' : 'border-green-200 text-green-700'
                  }`}
                >
                  <Phone className="size-3.5" />
                  {isHi ? 'OTP (डेमो)' : 'OTP (Demo)'}
                </button>
              </div>
            )}

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <>
                  <div className="space-y-1">
                    <label htmlFor="farmer-name" className="text-xs font-medium text-green-900">
                      {isHi ? 'पूरा नाम' : 'Full Name'}
                    </label>
                    <Input id="farmer-name" required value={name} onChange={(e) => setName(e.target.value)} className="h-11 bg-white" />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="farmer-phone-opt" className="text-xs font-medium text-green-900">
                      {isHi ? 'मोबाइल नंबर (10 अंक)' : 'Mobile Number (10 digits)'}
                    </label>
                    <Input id="farmer-phone-opt" type="tel" value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} placeholder="98261 44210" className="h-11 bg-white" />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="farmer-village" className="text-xs font-medium text-green-900">
                      {isHi ? 'गाँव' : 'Village'}
                    </label>
                    <select
                      id="farmer-village"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      className="h-11 w-full rounded-md border border-input bg-white px-3 text-sm"
                    >
                      {INDORE_VILLAGES.map((v) => (
                        <option key={v} value={v}>{getVillageDisplayName(v, lang)}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label htmlFor="farmer-phone" className="text-xs font-medium text-green-900">
                  {isHi ? 'मोबाइल नंबर या ईमेल' : 'Mobile Number or Email'}
                </label>
                <Input
                  id="farmer-phone"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="farmer@dharti.demo / 9826144210"
                  className="h-11 bg-white"
                />
              </div>

              {(mode === 'signup' || loginMethod === 'password') && (
                <div className="space-y-1">
                  <label htmlFor="farmer-password" className="text-xs font-medium text-green-900">
                    {isHi ? 'पासवर्ड' : 'Password'}
                  </label>
                  <Input
                    id="farmer-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="h-11 bg-white"
                  />
                </div>
              )}

              {mode === 'login' && loginMethod === 'otp' && (
                <div className="space-y-2.5">
                  <Button type="button" variant="outline" onClick={handleRequestOtp} className="w-full h-10 border-green-300 text-green-900">
                    {isHi ? 'डेमो OTP भेजें (नकली SMS)' : 'Send Demo OTP (Simulated)'}
                  </Button>
                  {demoOtpSent && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      {isHi ? `डेमो OTP (नकली): ${demoOtpSent}` : `Demo OTP (simulated): ${demoOtpSent}`}
                    </p>
                  )}
                  <Input
                    id="farmer-otp"
                    inputMode="numeric"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="h-11 bg-white tracking-widest font-mono"
                  />
                </div>
              )}

              <Button type="submit" size="lg" disabled={busy} className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold gap-2">
                {busy ? <Loader2 className="size-4 animate-spin" /> : mode === 'signup' ? <UserPlus className="size-4" /> : <ShieldCheck className="size-4" />}
                <span>{mode === 'signup' ? (isHi ? 'किसान खाता बनाएं' : 'Create Farmer Account') : (isHi ? 'लॉगिन करें' : 'Sign In')}</span>
              </Button>
            </form>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">{isHi ? 'डेमो किसान खाता:' : 'Demo Farmer Account:'}</p>
              <p className="font-mono">farmer@dharti.demo (or 9826144210) / farmer123</p>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs text-green-700">
              <Link to="/" className="hover:underline">← {isHi ? 'होम पेज' : 'Back to Home'}</Link>
              <Link to="/login/admin" className="font-semibold text-green-800 hover:underline">{isHi ? 'एडमिन लॉगिन →' : 'Admin Login →'}</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
