import { Link } from 'react-router-dom'
import { OTT_PROVIDERS } from '@/lib/ottProviders'
import { cn } from '@/lib/utils'

/**
 * "Browse by service": a row of app icons, one per streaming service — tap one
 * for everything it has (ServiceScreen). Just the icon, no box behind it.
 */
export function ServiceTiles({ className }: { className?: string }) {
  return (
    <section aria-label="Browse by service" className={cn('mb-7', className)}>
      <div className="row-scroll gap-4 px-4 lg:gap-5 lg:px-12">
        {OTT_PROVIDERS.map((provider) => (
          <Link
            key={provider.id}
            to={`/service/${provider.id}`}
            aria-label={`${provider.displayName}: everything on it`}
            className="press group/tile shrink-0 rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-tint"
          >
            <span className="liquid-edge block h-[68px] w-[68px] overflow-hidden rounded-[18px] shadow-[0_8px_20px_-6px_rgb(0_0_0/0.7)] transition-transform duration-300 [@media(hover:hover)]:group-hover/tile:scale-105 lg:h-[80px] lg:w-[80px] lg:rounded-[21px]">
              <img src={provider.logo} alt="" width={96} height={96} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
