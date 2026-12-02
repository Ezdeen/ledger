'use client'

import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, LucideIcon, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'

interface KpiCardProps {
  label: string
  value: string | number
  unit?: string
  icon?: LucideIcon
  trend?: number // percentage
  trendLabel?: string
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info'
  sublabel?: string
  hero?: boolean
  onOpen?: () => void
  openLabel?: string
}

const iconBg = {
  default: 'bg-primary/10 text-primary',
  success: 'bg-[var(--fy-soft)] text-[var(--fy-text)]',
  warning: 'bg-amber-500/12 text-amber-700 dark:text-amber-400',
  danger: 'bg-red-500/12 text-red-700 dark:text-red-400',
  info: 'bg-sky-500/12 text-sky-700 dark:text-sky-400',
}

export function KpiCard({
  label,
  value,
  unit,
  icon: Icon,
  trend,
  trendLabel,
  variant = 'default',
  sublabel,
  hero = false,
  onOpen,
  openLabel,
}: KpiCardProps) {
  const reduce = useReducedMotion()

  return (
    <motion.article
      whileHover={
        reduce
          ? undefined
          : {
              y: -3,
              transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] },
            }
      }
      className={cn(
        'relative flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[20px] p-[18px] sm:p-5',
        hero
          ? 'eco-hero-card'
          : 'bg-card text-card-foreground border border-border/50 eco-shadow',
      )}
    >
      <div className="relative z-10 flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && (
            <div
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-xl shrink-0',
                hero ? 'bg-[#f1f8f3]/15 text-[#f1f8f3]' : iconBg[variant],
              )}
            >
              <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </div>
          )}
          <h3
            className={cn(
              'text-[13.5px] sm:text-[15px] font-medium leading-snug truncate',
              hero ? 'text-[#f1f8f3]' : 'text-muted-foreground',
            )}
          >
            {label}
          </h3>
        </div>

        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            aria-label={openLabel || label}
            className={cn(
              'grid h-8 w-8 sm:h-9 sm:w-9 flex-none place-items-center rounded-full',
              'transition-[transform,background-color,color] duration-300 ease-out hover:rotate-45',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              hero
                ? 'bg-[#f1f8f3] text-[var(--fy-950)] hover:bg-[var(--fy-400)]'
                : 'text-foreground/75 shadow-[inset_0_0_0_1.5px_currentColor] hover:bg-foreground hover:text-card',
            )}
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="relative z-10 mt-3">
        <div className="flex items-baseline gap-1.5">
          <span className="font-cairo text-[30px] sm:text-[36px] font-bold leading-none tracking-tight tabular-nums truncate">
            {value}
          </span>
          {unit && (
            <span
              className={cn(
                'text-xs sm:text-sm font-medium shrink-0',
                hero ? 'text-[#cdeedb]' : 'text-muted-foreground',
              )}
            >
              {unit}
            </span>
          )}
        </div>

        {(sublabel || trend !== undefined) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            {trend !== undefined && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                  hero
                    ? 'bg-[#f1f8f3]/15 text-[#f1f8f3]'
                    : trend >= 0
                      ? 'bg-[var(--fy-soft)] text-[var(--fy-text)]'
                      : 'bg-red-500/12 text-red-700 dark:text-red-400',
                )}
              >
                {trend >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                <span>
                  {trend >= 0 ? '+' : ''}
                  {trend}%
                </span>
              </span>
            )}
            {trendLabel && trend !== undefined && (
              <span
                className={cn(
                  'text-[11.5px]',
                  hero ? 'text-[#b9e6cb]' : 'text-muted-foreground',
                )}
              >
                {trendLabel}
              </span>
            )}
            {sublabel && (
              <p
                className={cn(
                  'text-xs truncate',
                  hero ? 'text-[#b9e6cb]' : 'text-muted-foreground',
                )}
              >
                {sublabel}
              </p>
            )}
          </div>
        )}
      </div>
    </motion.article>
  )
}
