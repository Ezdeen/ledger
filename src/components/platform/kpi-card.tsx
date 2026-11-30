'use client'

import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { LucideIcon } from 'lucide-react'
import { TrendingUp, TrendingDown } from 'lucide-react'

interface KpiCardProps {
  label: string
  value: string | number
  unit?: string
  icon?: LucideIcon
  trend?: number // percentage
  trendLabel?: string
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info'
  sublabel?: string
}

const variantStyles = {
  default: 'bg-card border-border/60 hover:shadow-minimal transition-all',
  success: 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/40 hover:shadow-minimal transition-all',
  warning: 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-800/40 hover:shadow-minimal transition-all',
  danger: 'bg-red-50/50 dark:bg-red-950/20 border-red-200/60 dark:border-red-800/40 hover:shadow-minimal transition-all',
  info: 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-800/40 hover:shadow-minimal transition-all',
}

const iconBg = {
  default: 'bg-primary/10 text-primary dark:bg-primary/20',
  success: 'bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400',
  warning: 'bg-amber-100/80 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400',
  danger: 'bg-red-100/80 dark:bg-red-900/40 text-red-600 dark:text-red-400',
  info: 'bg-blue-100/80 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400',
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
}: KpiCardProps) {
  return (
    <Card className={cn('relative overflow-hidden rounded-2xl py-0 shadow-minimal-card', variantStyles[variant])}>
      <CardContent className="p-5 md:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs md:text-sm text-muted-foreground font-semibold mb-2 truncate tracking-wide">{label}</p>
            <div className="flex items-baseline gap-2">
              <span className="font-cairo text-2xl md:text-3xl font-extrabold tabular-nums tracking-tight text-foreground truncate">
                {value}
              </span>
              {unit && <span className="text-xs md:text-sm font-medium text-muted-foreground">{unit}</span>}
            </div>
            {sublabel && (
              <p className="text-xs text-muted-foreground/80 mt-1.5 truncate">{sublabel}</p>
            )}
            {trend !== undefined && (
              <div className="flex items-center gap-2 mt-3">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums',
                    trend >= 0
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-red-500/10 text-red-600 dark:text-red-400',
                  )}
                >
                  {trend >= 0 ? (
                    <TrendingUp className="h-3 w-3 shrink-0" />
                  ) : (
                    <TrendingDown className="h-3 w-3 shrink-0" />
                  )}
                  {trend >= 0 ? '+' : ''}
                  {trend}%
                </span>
                {trendLabel && <span className="text-xs text-muted-foreground truncate">{trendLabel}</span>}
              </div>
            )}
          </div>
          {Icon && (
            <div
              className={cn(
                'flex h-12 w-12 md:h-14 md:w-14 items-center justify-center rounded-2xl shrink-0 shadow-sm transition-transform duration-200 group-hover:scale-105',
                iconBg[variant],
              )}
            >
              <Icon className="h-6 w-6" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
