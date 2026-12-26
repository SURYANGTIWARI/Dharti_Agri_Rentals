import type { ReactNode } from 'react'

const BG_VIDEO = 'https://videos.pexels.com/video-files/20268989/20268989-hd_1080_1920_30fps.mp4'

export function AuthVideoBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-gradient-to-br from-emerald-950 via-green-950 to-neutral-950">
      {/* Fixed Looping Background Video */}
      <video
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-100 contrast-105 saturate-110"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster="/equipment/tractor-rotavator.jpg"
        aria-hidden="true"
        src={BG_VIDEO}
      />

      {/* Light balanced scrim so the farm shows cleanly through frosted cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-t from-black/45 via-emerald-950/20 to-black/30"
      />

      {/* Centered Foreground Content (bottom safe space for mobile WhatsApp button) */}
      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 pt-6 pb-24 sm:py-10">
        {children}
      </div>
    </div>
  )
}
