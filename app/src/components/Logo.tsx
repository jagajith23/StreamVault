import { cn } from '@/lib/utils'

/**
 * The mark: a lowercase "m" built from two arches — a cinema's curtains drawn
 * back, the middle leg shared. Flat, one colour; the same drawing as the app
 * icon (app/public/icon.svg and the Android icons made from it).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('h-7 w-7', className)} aria-hidden="true">
      <rect width="48" height="48" rx="11" fill="#2f6bff" />
      <path
        transform="translate(0 .7)"
        d="M11.5 34 V21 a6.25 6.25 0 0 1 12.5 0 V34 M24 34 V21 a6.25 6.25 0 0 1 12.5 0 V34"
        fill="none"
        stroke="#fff"
        strokeWidth="4.2"
      />
    </svg>
  )
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('flex items-center', compact ? 'gap-2' : 'gap-2.5', className)}>
      <LogoMark className={compact ? 'h-6 w-6' : undefined} />
      <span className={cn('font-bold tracking-[-0.02em] text-white', compact ? 'text-[17px]' : 'text-[19px]')}>Matinee</span>
    </span>
  )
}
