'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { LOCALE_COOKIE, dirOf, intlLocaleOf, isLocale, pick, type Locale } from '@/lib/i18n'

interface LocaleContextValue {
  locale: Locale
  dir: 'rtl' | 'ltr'
  setLocale: (next: Locale) => void
  toggleLocale: () => void
  /** Inline translation: `t('نص', 'Text')` returns the string for the active language. */
  t: <T = string>(ar: T, en: T) => T
  /** Locale tag for Intl / toLocaleString. */
  intl: string
}

const LocaleContext = createContext<LocaleContextValue | null>(null)

export function LocaleProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)

  // Migrate users who only have the old localStorage value (no cookie yet).
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LOCALE_COOKIE)
      const hasCookie = document.cookie.split('; ').some((c) => c.startsWith(`${LOCALE_COOKIE}=`))
      if (!hasCookie && isLocale(stored) && stored !== initialLocale) setLocaleState(stored)
    } catch {
      /* storage unavailable — ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep <html>, the cookie (read by the server / PDF routes) and localStorage in sync.
  useEffect(() => {
    const root = document.documentElement
    root.lang = locale
    root.dir = dirOf(locale)
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`
    try {
      window.localStorage.setItem(LOCALE_COOKIE, locale)
    } catch {
      /* ignore */
    }
  }, [locale])

  const setLocale = useCallback((next: Locale) => setLocaleState(next), [])
  const toggleLocale = useCallback(() => setLocaleState((prev) => (prev === 'ar' ? 'en' : 'ar')), [])

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      dir: dirOf(locale),
      setLocale,
      toggleLocale,
      t: ((ar: unknown, en: unknown) => pick(locale, ar, en)) as LocaleContextValue['t'],
      intl: intlLocaleOf(locale),
    }),
    [locale, setLocale, toggleLocale],
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error('useLocale must be used inside <LocaleProvider>')
  return ctx
}
