import { Link } from 'react-router-dom'

export function DhartiLogo({
  className = '',
  size = 'md',
  to,
}: {
  className?: string
  size?: 'sm' | 'md'
  to?: string
}) {
  const imgSize = size === 'sm' ? 'h-11 w-auto' : 'h-12 sm:h-14 w-auto'
  const sharedClass = `inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 rounded-lg ${className}`

  const content = (
    <>
      <img
        src="/dharti-agri-rentals-logo.png"
        alt="Dharti Agri Rentals logo"
        className={`${imgSize} shrink-0 object-contain`}
      />
      <span
        className={`${size === 'sm' ? 'text-base' : 'text-lg sm:text-xl'} font-bold tracking-tight text-green-900 dark:text-green-100 whitespace-nowrap`}
      >
        Dharti Agri Rentals
      </span>
    </>
  )

  if (to) {
    return (
      <Link to={to} className={sharedClass} aria-label="Dharti Agri Rentals home">
        {content}
      </Link>
    )
  }

  return (
    <a href="#top" className={sharedClass} aria-label="Dharti Agri Rentals home">
      {content}
    </a>
  )
}
