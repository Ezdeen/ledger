'use client'

import type { ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { cn } from '@/lib/utils'

interface MagneticButtonProps {
  children: ReactNode
  className?: string
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'soft'
  size?: 'sm' | 'md'
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  ariaLabel?: string
}

/**
 * Pill-shaped interactive button with subtle mouse-pull magnet physics (disabled on touch & reduced motion).
 */
export function MagneticButton({
  children,
  className,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled = false,
  type = 'button',
  ariaLabel,
}: MagneticButtonProps) {
  const reduce = useReducedMotion()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const x = useSpring(mx, { stiffness: 260, damping: 26, mass: 0.6 })
  const y = useSpring(my, { stiffness: 260, damping: 26, mass: 0.6 })

  const variantClasses =
    variant === 'primary'
      ? 'eco-primary-btn shadow-sm'
      : variant === 'ghost'
        ? 'eco-ghost-btn'
        : 'bg-[var(--fy-soft)] text-[var(--fy-text)] hover:opacity-90'

  const sizeClasses = size === 'sm' ? 'h-9 px-4 text-xs sm:text-sm' : 'h-11 px-5 text-sm'

  return (
    <motion.button
      type={type}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      style={reduce || disabled ? undefined : { x, y }}
      onPointerMove={(e) => {
        if (reduce || disabled || e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        mx.set((e.clientX - r.left - r.width / 2) * 0.18)
        my.set((e.clientY - r.top - r.height / 2) * 0.22)
      }}
      onPointerLeave={() => {
        mx.set(0)
        my.set(0)
      }}
      whileTap={reduce || disabled ? undefined : { scale: 0.98 }}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full font-medium',
        'transition-[background-color,box-shadow,color,opacity] duration-200',
        'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'disabled:pointer-events-none disabled:opacity-50',
        sizeClasses,
        variantClasses,
        className,
      )}
    >
      {children}
    </motion.button>
  )
}

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  count?: number
}

interface SegmentedTabsProps<T extends string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  ariaLabel: string
  layoutId: string
  className?: string
}

/**
 * Pill-enclosed segmented filter tabs with a smooth spring-sliding active pill.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId,
  className,
}: SegmentedTabsProps<T>) {
  const reduce = useReducedMotion()

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-card p-[5px] eco-shadow border border-border/50',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative h-9 flex-none whitespace-nowrap shrink-0 rounded-full px-4 text-xs sm:text-sm font-medium transition-colors duration-200',
              'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              active ? 'text-[#f2f8f4]' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="eco-primary-btn absolute inset-0 rounded-full"
                transition={
                  reduce
                    ? { duration: 0.01 }
                    : { type: 'spring', bounce: 0, duration: 0.4 }
                }
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <span>{opt.label}</span>
              {typeof opt.count === 'number' && (
                <span
                  className={cn(
                    'tabular-nums text-[11px] font-semibold',
                    active ? 'text-[#cdeedb]' : 'text-muted-foreground/80',
                  )}
                >
                  {opt.count}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
