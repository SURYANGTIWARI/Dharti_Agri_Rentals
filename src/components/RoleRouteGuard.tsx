import type { ReactNode } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { Loader2, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { roleHomePath, useAuth, type UserRole } from '@/store/AuthContext'

export function RoleRouteGuard({
  allowedRole,
  children,
}: {
  allowedRole: UserRole
  children: ReactNode
}) {
  const { user, loading, lang } = useAuth()
  const isHi = lang === 'hi'

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
        <Loader2 className="size-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (!user) {
    return (
      <Navigate
        to={allowedRole === 'farmer' ? '/login/farmer' : '/login/admin'}
        replace
      />
    )
  }

  if (user.role !== allowedRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4">
        <Card className="max-w-md w-full border-amber-200 dark:border-amber-800">
          <CardHeader>
            <div className="flex size-11 items-center justify-center rounded-lg bg-amber-100 text-amber-700 mb-1">
              <ShieldAlert className="size-5" />
            </div>
            <CardTitle className="text-green-900 dark:text-green-100">
              {isHi ? 'अनुमति नहीं है (403)' : 'Access Denied (403)'}
            </CardTitle>
            <CardDescription className="text-green-700 dark:text-green-300">
              {isHi
                ? 'आप इस पेज को नहीं खोल सकते। कृपया अपने डैशबोर्ड पर वापस जाएँ।'
                : 'Your account does not have permission to open this page.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="lg" className="w-full bg-green-600 hover:bg-green-700 text-white">
              <Link to={roleHomePath(user.role)}>
                {isHi ? 'अपने डैशबोर्ड पर जाएँ' : 'Go to My Dashboard'}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return <>{children}</>
}
