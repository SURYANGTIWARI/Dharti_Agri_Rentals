// WhatsApp business contact number in international format without spaces or + sign
export const WHATSAPP_PHONE_NUMBER = '918133042707'
export const WHATSAPP_DISPLAY_NUMBER = '+91 81330 42707'

export const WHATSAPP_MESSAGE =
  'Namaste Dharti Agri Rentals! I am interested in renting agricultural equipment. Please share the available machines, rental charges and booking details.'

export function getWhatsAppUrl(
  phoneNumber: string = WHATSAPP_PHONE_NUMBER,
  message: string = WHATSAPP_MESSAGE,
): string {
  const cleanedPhone = phoneNumber.replace(/[\s+()-]/g, '')
  return `https://wa.me/${cleanedPhone}?text=${encodeURIComponent(message)}`
}

export function WhatsAppIcon({ className = 'size-7 sm:size-8' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      className={`${className} shrink-0 fill-current`}
      aria-hidden="true"
    >
      <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16.004c0 2.352.616 4.648 1.787 6.672L2.667 29.333l6.827-1.787a13.28 13.28 0 0 0 6.51 1.691h.005c7.363 0 13.324-5.973 13.324-13.337 0-3.562-1.387-6.912-3.904-9.429a13.24 13.24 0 0 0-9.425-3.804Zm0 24.331h-.004a11.06 11.06 0 0 1-5.637-1.544l-.405-.24-4.051 1.061 1.081-3.949-.264-.419a11.046 11.046 0 0 1-1.694-5.903c0-6.113 4.974-11.086 11.09-11.086 2.96 0 5.744 1.154 7.837 3.248a11.02 11.02 0 0 1 3.244 7.842c0 6.113-4.974 11.09-11.197 11.09Zm6.084-8.308c-.333-.167-1.973-.973-2.279-1.084-.305-.111-.528-.167-.75.167-.222.333-.861 1.084-1.055 1.306-.195.222-.389.25-.722.083-.333-.167-1.407-.519-2.681-1.655-.991-.884-1.66-1.976-1.855-2.31-.194-.333-.02-.513.146-.679.15-.149.333-.389.5-.583.167-.195.222-.333.333-.556.111-.222.056-.417-.028-.583-.083-.167-.75-1.806-1.028-2.473-.271-.65-.546-.562-.75-.572-.194-.01-.417-.012-.639-.012s-.583.083-.889.417c-.305.333-1.167 1.139-1.167 2.778 0 1.639 1.195 3.223 1.361 3.445.167.222 2.35 3.588 5.694 5.031.795.344 1.416.549 1.9.702.798.254 1.525.218 2.099.132.64-.096 1.973-.807 2.251-1.585.278-.778.278-1.445.195-1.585-.083-.139-.306-.222-.639-.389Z" />
    </svg>
  )
}

export function WhatsAppButton() {
  const href = getWhatsAppUrl()

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact us on WhatsApp"
      title="Contact us on WhatsApp"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex size-13 sm:size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-all duration-200 hover:bg-[#20BD5A] hover:scale-105 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
    >
      <WhatsAppIcon />
    </a>
  )
}
