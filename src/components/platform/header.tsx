'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, Globe, Clock, RefreshCw, Sun, Moon, ArrowUpRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { appCopy, intlLocaleOf, type Locale } from '@/lib/i18n'
import { getVisibleNavItems, type Section } from '@/components/platform/sidebar'

interface HeaderProps {
  title: string
  subtitle?: string
  lastUpdated?: string
  onRefresh?: () => void
  onNavigate?: (s: Section) => void
  userRole?: string | null
  locale: Locale
  onLocaleChange: (next: Locale) => void
}

const THEME_STORAGE_KEY = 'eco_theme'

export function Header({
  title,
  subtitle,
  lastUpdated,
  onRefresh,
  onNavigate,
  userRole,
  locale,
  onLocaleChange,
}: HeaderProps) {
  const [currentTime, setCurrentTime] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [isDark, setIsDark] = useState(false)
  const searchBoxRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const update = () => {
      const now = new Date()
      setCurrentTime(
        now.toLocaleString(intlLocaleOf(locale), {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          timeZone: 'Asia/Riyadh',
        }),
      )
    }
    update()
    const t = setInterval(update, 60000)
    return () => clearInterval(t)
  }, [locale])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
      const rootHasDark = document.documentElement.classList.contains('dark')
      if (saved === 'dark') {
        document.documentElement.classList.add('dark')
        setIsDark(true)
      } else if (saved === 'light') {
        document.documentElement.classList.remove('dark')
        setIsDark(false)
      } else {
        setIsDark(rootHasDark)
      }
    } catch {
      /* ignore storage access errors */
    }
  }, [])

  const toggleTheme = () => {
    const nextDark = !isDark
    setIsDark(nextDark)
    document.documentElement.classList.toggle('dark', nextDark)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light')
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const handleOutside = (e: PointerEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false)
      }
    }
    document.addEventListener('pointerdown', handleOutside)
    return () => document.removeEventListener('pointerdown', handleOutside)
  }, [])

  const navMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const items = getVisibleNavItems(userRole)
    if (!q) return items.slice(0, 6)
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.labelEn.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q),
    )
  }, [searchQuery, userRole])

  const handleJump = (sectionId: Section) => {
    onNavigate?.(sectionId)
    setSearchQuery('')
    setSearchFocused(false)
  }

  return (
    <header className="sticky top-0 md:top-4 z-30 bg-[var(--fy-shell)]/95 backdrop-blur-md md:rounded-[22px] eco-shadow border-b md:border border-border/50">
      <div className="flex items-center gap-3 md:gap-4 px-4 md:px-5 py-3">
        <div className="flex-1 min-w-0 ps-12 md:ps-0">
          <h2 className="font-cairo text-lg md:text-xl font-bold truncate">{title}</h2>
          {subtitle && (
            <p className="text-xs md:text-sm text-muted-foreground truncate mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Functional Quick-Jump Search */}
        {onNavigate && (
          <div ref={searchBoxRef} className="hidden lg:flex items-center max-w-xs flex-1 relative">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setSearchFocused(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchFocused(false)
                  if (e.key === 'Enter' && navMatches.length > 0) {
                    e.preventDefault()
                    handleJump(navMatches[0].id)
                  }
                }}
                placeholder={locale === 'ar' ? 'انتقال سريع للأقسام...' : 'Quick jump to section...'}
                className="ps-10 pe-4 h-10 rounded-full bg-card border-border/50 eco-shadow focus-visible:ring-1 text-sm"
              />
            </div>

            {searchFocused && (
              <div
                role="listbox"
                aria-label={locale === 'ar' ? 'الأقسام المتاحة' : 'Available sections'}
                className="absolute top-[calc(100%+8px)] inset-x-0 z-50 rounded-[18px] bg-card p-1.5 border border-border/60 shadow-[var(--fy-pop)]"
              >
                {navMatches.length > 0 ? (
                  navMatches.map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleJump(item.id)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-sm text-foreground hover:bg-[var(--fy-soft)] transition-colors"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-[var(--fy-mark)]" />
                        <span className="flex-1 truncate">
                          {locale === 'ar' ? item.label : item.labelEn}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      </button>
                    )
                  })
                ) : (
                  <p className="px-3 py-2.5 text-xs text-muted-foreground">
                    {locale === 'ar' ? 'لا توجد أقسام مطابقة' : 'No matching sections'}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pill Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-muted-foreground px-2.5 py-1.5 rounded-full bg-card/70 border border-border/40">
            <Clock className="h-3.5 w-3.5 text-[var(--fy-mark)]" />
            <span className="tabular-nums whitespace-nowrap">{currentTime}</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              isDark
                ? locale === 'ar'
                  ? 'التبديل للوضع الفاتح'
                  : 'Switch to light mode'
                : locale === 'ar'
                  ? 'التبديل للوضع الداكن'
                  : 'Switch to dark mode'
            }
            title={
              isDark
                ? locale === 'ar'
                  ? 'الوضع الفاتح'
                  : 'Light mode'
                : locale === 'ar'
                  ? 'الوضع الداكن'
                  : 'Dark mode'
            }
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card eco-shadow border border-border/50 text-foreground hover:bg-[var(--fy-soft)] transition-colors shrink-0"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => onLocaleChange(locale === 'ar' ? 'en' : 'ar')}
            title={appCopy[locale].language}
            className="flex h-9 items-center gap-1.5 rounded-full bg-card eco-shadow border border-border/50 px-3 text-xs font-semibold text-foreground hover:bg-[var(--fy-soft)] transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-[var(--fy-mark)]" />
            <span>{locale === 'ar' ? 'EN' : 'AR'}</span>
          </button>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title={locale === 'ar' ? 'تحديث' : 'Refresh'}
              aria-label={locale === 'ar' ? 'تحديث' : 'Refresh'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-card eco-shadow border border-border/50 text-foreground hover:bg-[var(--fy-soft)] transition-colors shrink-0"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {lastUpdated && (
        <div className="px-4 md:px-5 pb-2.5 text-[11px] text-muted-foreground flex items-center gap-1.5">
          <span>{appCopy[locale].lastUpdated}</span>
          <span className="tabular-nums">{lastUpdated}</span>
        </div>
      )}
    </header>
  )
}
