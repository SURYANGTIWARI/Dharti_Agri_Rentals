import { Link } from 'react-router-dom'
import {
  WHATSAPP_DISPLAY_NUMBER,
  WhatsAppIcon,
  getWhatsAppUrl,
} from '@/components/WhatsAppButton'

export interface FooterServiceItem {
  id: string
  label: string
  labelHi: string
  rate: string
  rateHi: string
  image: string
  imageAlt: string
  to: string
  align: 'left' | 'center' | 'right'
}

export function DhartiFooter({
  lang = 'en',
  mode = 'landing',
  showAdminLink = false,
}: {
  lang?: 'en' | 'hi' | 'mr'
  mode?: 'landing' | 'farmer' | 'admin' | 'operator'
  showAdminLink?: boolean
}) {
  const isHi = lang === 'hi'

  const targetFor = (kind: 'machine' | 'tools') => {
    if (mode === 'farmer') return kind === 'tools' ? '/farmer/tools' : '/farmer/machinery'
    if (mode === 'admin') return kind === 'tools' ? '/admin/bills' : '/admin/machinery'
    if (mode === 'operator') return '/operator'
    return '#equipment'
  }

  const services: FooterServiceItem[] = [
    {
      id: 'tractor-rotavator',
      label: 'Tractor + Rotavator',
      labelHi: 'ट्रैक्टर + रोटावेटर',
      rate: '₹1,000 / hour',
      rateHi: '₹1,000 / घंटा',
      image: '/equipment/tractor-rotavator.jpg',
      imageAlt: 'Indian tractor pulling a rotavator in a green farm field',
      to: targetFor('machine'),
      align: 'left',
    },
    {
      id: 'seed-drill',
      label: 'Seed Drill',
      labelHi: 'सीड ड्रिल',
      rate: '₹900 / acre',
      rateHi: '₹900 / एकड़',
      image: '/equipment/seed-drill.jpg',
      imageAlt: 'Seed drill attached to a tractor sowing rows in an Indian field',
      to: targetFor('machine'),
      align: 'center',
    },
    {
      id: 'combine-harvester',
      label: 'Combine Harvester',
      labelHi: 'कंबाइन हार्वेस्टर',
      rate: '₹2,000 / acre',
      rateHi: '₹2,000 / एकड़',
      image: '/equipment/combine-harvester.jpg',
      imageAlt: 'Combine harvester cutting golden wheat in an Indian field',
      to: targetFor('machine'),
      align: 'center',
    },
    {
      id: 'small-tools',
      label: 'Small Tools Library',
      labelHi: 'छोटे औजार लाइब्रेरी',
      rate: '₹300 / day · ₹1,000 deposit',
      rateHi: '₹300 / दिन · ₹1,000 जमा',
      image: '/equipment/small-tools.jpg',
      imageAlt: 'Battery knapsack sprayer and portable water pump beside farmland',
      to: targetFor('tools'),
      align: 'center',
    },
    {
      id: 'straw-reaper',
      label: 'Parali Shield / Straw Reaper',
      labelHi: 'पराली सुरक्षा / स्ट्रॉ रीपर',
      rate: 'Ask for rate',
      rateHi: 'किराया पूछें',
      image: '/equipment/straw-reaper.jpg',
      imageAlt: 'Tractor pulling a straw reaper in a harvested golden wheat field',
      to: targetFor('machine'),
      align: 'right',
    },
  ]

  const getAlignClass = (align: FooterServiceItem['align']) => {
    if (align === 'left') return 'left-0'
    if (align === 'right') return 'right-0'
    return 'left-1/2 -translate-x-1/2'
  }

  return (
    <footer
      className="dharti-footer mt-16 border-t bg-white/95 backdrop-blur pt-10 pb-20 md:pb-8"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        {/* Top Row: Brand & Direct WhatsApp CTA */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/dharti-agri-rentals-logo.png"
              alt="Dharti Agri Rentals logo"
              width={44}
              height={44}
              className="size-11 shrink-0 rounded-xl border object-contain bg-white p-0.5 shadow-xs"
              style={{ borderColor: 'var(--color-border)' }}
            />
            <div className="min-w-0">
              <p
                className="text-base sm:text-lg font-bold tracking-tight leading-tight truncate"
                style={{ color: 'var(--color-heading)' }}
              >
                Dharti Agri Rentals
              </p>
              <p
                className="mt-0.5 text-xs sm:text-sm leading-snug"
                style={{ color: 'var(--color-muted)' }}
              >
                {isHi
                  ? 'इंदौर के पास 40 गाँव · 1,200 किसान · 0% GST'
                  : '40 Villages near Indore · 1,200 Farmers · 0% GST'}
              </p>
            </div>
          </div>

          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 w-fit items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:brightness-95 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 whitespace-nowrap"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            <WhatsAppIcon className="size-5" />
            <span>WhatsApp: {WHATSAPP_DISPLAY_NUMBER}</span>
          </a>
        </div>

        {/* Middle Row: 5 Interactive Hover-Image Service Links */}
        <div
          className="border-y py-6"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <ul className="flex flex-wrap items-center justify-start md:justify-between gap-x-6 gap-y-4">
            {services.map((svc) => {
              const title = isHi ? svc.labelHi : svc.label
              const rate = isHi ? svc.rateHi : svc.rate
              const isHash = svc.to.startsWith('#')

              const inner = (
                <>
                  <span
                    className="text-sm sm:text-base font-semibold underline decoration-2 underline-offset-4 transition-colors"
                    style={{
                      color: 'var(--color-heading)',
                      textDecorationColor: 'var(--color-accent)',
                    }}
                  >
                    {title}
                  </span>

                  {/* Desktop Floating Preview Card above the word */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-full z-40 mb-3 hidden w-60 overflow-hidden rounded-2xl border bg-white shadow-2xl transition-all duration-200 md:block md:opacity-0 md:translate-y-2 md:group-hover:opacity-100 md:group-hover:translate-y-0 md:group-focus-visible:opacity-100 md:group-focus-visible:translate-y-0 ${getAlignClass(svc.align)}`}
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <img
                      src={svc.image}
                      alt={svc.imageAlt}
                      className="h-36 w-full object-cover object-center"
                    />
                    <span className="block px-3.5 py-2.5 text-left">
                      <span
                        className="block text-sm font-bold leading-snug"
                        style={{ color: 'var(--color-heading)' }}
                      >
                        {title}
                      </span>
                      <span
                        className="mt-0.5 block text-xs font-semibold tabular-nums"
                        style={{ color: 'var(--color-primary)' }}
                      >
                        {rate}
                      </span>
                    </span>
                  </span>
                </>
              )

              return (
                <li key={svc.id} className="relative">
                  {isHash ? (
                    <a
                      href={svc.to}
                      className="group relative inline-flex items-center rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
                    >
                      {inner}
                    </a>
                  ) : (
                    <Link
                      to={svc.to}
                      className="group relative inline-flex items-center rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
                    >
                      {inner}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </div>

        {/* Bottom Row */}
        <div
          className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between"
          style={{ color: 'var(--color-muted)' }}
        >
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {isHi
                ? '© 2026 धरती एग्री रेंटल्स · इंदौर के पास 40 गाँव'
                : '© 2026 Dharti Agri Rentals · 40 villages near Indore'}
            </span>
            {showAdminLink && (
              <>
                <span aria-hidden="true">·</span>
                <Link
                  to="/login/admin"
                  className="underline underline-offset-2 transition-opacity hover:opacity-80"
                  style={{ color: 'var(--color-heading)' }}
                >
                  {isHi ? 'एडमिन लॉगिन' : 'Admin Login'}
                </Link>
              </>
            )}
          </p>
          <p className="font-medium" style={{ color: 'var(--color-heading)' }}>
            {isHi
              ? 'पराली न जलाएं · MSP और निधि सुरक्षित रखें'
              : 'Do not burn stubble · Protect MSP & Nidhi'}
          </p>
        </div>
      </div>
    </footer>
  )
}
