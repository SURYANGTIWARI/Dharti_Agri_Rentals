import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tractor, Sprout, Package, MapPin, Search } from 'lucide-react'
import { DhartiLogo } from '@/components/DhartiLogo'
import { EquipmentGallery } from '@/components/EquipmentGallery'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { WhatsAppButton } from '@/components/WhatsAppButton'
import { landingTranslations, type Lang, type LandingTranslationKey } from '@/lib/landingTranslations'

export function LandingPage() {
  const [lang, setLang] = useState<Lang>('en')

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const t = (key: LandingTranslationKey) => landingTranslations[lang][key]

  const steps = [
    { step: '1', titleKey: 'home.step1Title', descKey: 'home.step1Desc' },
    { step: '2', titleKey: 'home.step2Title', descKey: 'home.step2Desc' },
    { step: '3', titleKey: 'home.step3Title', descKey: 'home.step3Desc' },
    { step: '4', titleKey: 'home.step4Title', descKey: 'home.step4Desc' },
  ] as const

  return (
    <div
      id="top"
      className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950 dark:via-emerald-950 dark:to-teal-950"
    >
      {/* Hero Section */}
      <div className="mx-auto max-w-7xl px-4 py-16 sm:py-24">
        <div className="text-center">
          {/* Top row — Dharti Agri Rentals brand on left, language switcher on right */}
          <div className="flex items-center justify-between gap-4 mb-8">
            <DhartiLogo />
            <LanguageSwitcher lang={lang} onChange={setLang} />
          </div>

          <h1 className="text-balance text-4xl font-bold tracking-tight text-green-900 dark:text-green-100 sm:text-6xl">
            {t('home.title1')}
            <br />
            <span className="text-green-700 dark:text-green-400">{t('home.title2')}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-green-700 dark:text-green-300">
            {t('home.subtitle')}
          </p>
          <div className="mt-10 flex items-center justify-center gap-4 flex-wrap">
            <Button
              asChild
              size="lg"
              className="bg-green-600 hover:bg-green-700 text-white gap-2"
            >
              <a href="#features">
                <Search className="size-5" />
                {t('home.browseEquipment')}
              </a>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="bg-white/80 hover:bg-white text-green-900 border-green-200 dark:bg-transparent dark:text-green-100 dark:border-green-800"
            >
              <Link to="/login/farmer">{t('home.login')}</Link>
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-green-900 hover:bg-green-100/70 hover:text-green-900 dark:text-green-100"
            >
              <Link to="/login/farmer?mode=signup">{t('home.signUpFarmer')}</Link>
            </Button>
          </div>
        </div>

        {/* Features Grid */}
        <section id="features" className="mt-20 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 scroll-mt-10">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900">
                  <Tractor className="size-6 text-green-700 dark:text-green-400" />
                </div>
                <CardTitle>{t('home.featureModernTitle')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>{t('home.featureModernDesc')}</CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900">
                  <MapPin className="size-6 text-blue-700 dark:text-blue-400" />
                </div>
                <CardTitle>{t('home.featureLocationTitle')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>{t('home.featureLocationDesc')}</CardDescription>
            </CardContent>
          </Card>

          <Card className="sm:col-span-2 lg:col-span-1">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900">
                  <Package className="size-6 text-amber-700 dark:text-amber-400" />
                </div>
                <CardTitle>{t('home.featurePayTitle')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>{t('home.featurePayDesc')}</CardDescription>
            </CardContent>
          </Card>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mt-20 scroll-mt-10">
          <h2 className="text-center text-3xl font-bold text-green-900 dark:text-green-100 mb-12">
            {t('home.howItWorksTitle')}
          </h2>
          <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
            {steps.map((item) => (
              <div key={item.step} className="text-center">
                <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-green-600 text-2xl font-bold text-white">
                  {item.step}
                </div>
                <h3 className="font-semibold text-lg mb-2 text-green-900 dark:text-green-100">
                  {t(item.titleKey)}
                </h3>
                <p className="text-sm text-green-700 dark:text-green-300">
                  {t(item.descKey)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Equipment Gallery */}
        <EquipmentGallery />

        {/* CTA Section */}
        <section id="get-started" className="mt-20">
          <Card className="border-green-200 dark:border-green-800 bg-gradient-to-br from-green-100 to-emerald-100 dark:from-green-900 dark:to-emerald-900">
            <CardContent className="py-12 text-center">
              <Sprout className="size-16 mx-auto mb-6 text-green-700 dark:text-green-400" />
              <h2 className="text-2xl font-bold text-green-900 dark:text-green-100 mb-4">
                {t('home.ctaTitle')}
              </h2>
              <p className="text-green-700 dark:text-green-300 mb-8 max-w-2xl mx-auto">
                {t('home.ctaDesc')}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  asChild
                  size="lg"
                  className="bg-green-600 hover:bg-green-700 text-white gap-2"
                >
                  <a href="#features">
                    <Search className="size-5" />
                    {t('home.browseEquipment')}
                  </a>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="bg-white/80 hover:bg-white text-green-900 border-green-300 dark:bg-transparent dark:text-green-100 dark:border-green-700"
                >
                  <Link to="/login/farmer?mode=signup">{t('home.signUpFarmer')}</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Footer */}
        <footer className="mt-20 border-t border-green-200 dark:border-green-800 pt-8 text-center text-sm text-green-600 dark:text-green-400">
          <div className="mb-3 flex justify-center">
            <DhartiLogo size="sm" />
          </div>
          <p className="font-medium text-green-800 dark:text-green-200">
            {t('home.footerTagline')}
          </p>
          <p className="mt-1 text-xs text-green-600 dark:text-green-400">
            © 2026 Dharti Agri Rentals · {t('home.footerSub')} ·{' '}
            <Link to="/login/admin" className="underline underline-offset-2 hover:text-green-800 dark:hover:text-green-200">
              {t('home.adminLogin')}
            </Link>
          </p>
        </footer>
      </div>

      <WhatsAppButton />
    </div>
  )
}
