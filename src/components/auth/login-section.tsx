'use client'

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Languages,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { appCopy, loginCopy, type Locale } from '@/lib/i18n'

interface LoginUser {
  name: string
  [key: string]: unknown
}

interface LoginSectionProps {
  onLoginSuccess: (user: LoginUser) => void
  locale: Locale
  onLocaleChange: (next: Locale) => void
  /**
   * حسابات العرض مخفية افتراضيًا خارج بيئة التطوير.
   * إخفاؤها في الواجهة لا يغني عن تعطيل حسابات العرض في خادم الإنتاج.
   */
  showDemoAccounts?: boolean
}

const LOGO_SRC = '/assets/aistudio/logo_3e906c96.jpg'
const ILLUSTRATION_SRC = '/assets/aistudio/image_2f1588fd.png'
const REMEMBERED_EMAIL_KEY = 'ecoledger_remembered_email_v1'

const DEMO_ACCOUNTS = [
  {
    email: 'admin@bfec.sa',
    password: 'Admin@123456',
    role: 'organizationAdmin',
    icon: ShieldCheck,
  },
  {
    email: 'project@bfec.sa',
    password: 'Project@123456',
    role: 'projectManager',
    icon: Activity,
  },
] as const

const EXTRA_COPY = {
  ar: {
    rememberMe: 'تذكرني',
    invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
    timeout: 'استغرق الاتصال وقتًا طويلًا. يرجى المحاولة مجددًا.',
    invalidResponse: 'تعذّر قراءة استجابة تسجيل الدخول. يرجى المحاولة مجددًا.',
    welcomeSubtitle: 'مرحبًا بك مجددًا في Eco Ledger',
    solarCta: 'حاسبة القرض الأخضر الشمسي',
    copyright: '© 2026 Eco Ledger. جميع الحقوق محفوظة.',
    illustrationAlt: 'مساحة عمل Eco Ledger الرقمية لقياس الأثر البيئي',
  },
  en: {
    rememberMe: 'Remember me',
    invalidEmail: 'Please enter a valid email address.',
    timeout: 'The connection took too long. Please try again.',
    invalidResponse: 'Unable to read the login response. Please try again.',
    welcomeSubtitle: 'Welcome back to Eco Ledger',
    solarCta: 'Solar Green Loan Calculator',
    copyright: '© 2026 Eco Ledger. All rights reserved.',
    illustrationAlt: 'Eco Ledger digital workspace for environmental impact measurement',
  },
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isLoginUser(value: unknown): value is LoginUser {
  return isRecord(value) && typeof value.name === 'string'
}

export function LoginSection({
  onLoginSuccess,
  locale,
  onLocaleChange,
  showDemoAccounts = process.env.NODE_ENV === 'development',
}: LoginSectionProps) {
  const copy = loginCopy[locale]
  const extra = EXTRA_COPY[locale === 'ar' ? 'ar' : 'en']
  const isRTL = locale === 'ar'

  const id = useId()
  const emailId = `${id}-email`
  const passwordId = `${id}-password`
  const titleId = `${id}-title`
  const descriptionId = `${id}-description`
  const emailErrorId = `${id}-email-error`
  const passwordErrorId = `${id}-password-error`

  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const requestRef = useRef<AbortController | null>(null)
  const mountedRef = useRef(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [imgFailed, setImgFailed] = useState(false)
  const [touched, setTouched] = useState({
    email: false,
    password: false,
  })

  useEffect(() => {
    mountedRef.current = true
    try {
      const saved = window.localStorage.getItem(REMEMBERED_EMAIL_KEY)
      if (saved) {
        setEmail(saved)
        setRememberMe(true)
      }
    } catch {
      // Ignore storage errors
    }
    return () => {
      mountedRef.current = false
      requestRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    setError('')
  }, [locale])

  const normalizedEmail = email.trim()
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)

  const emailError = touched.email
    ? !normalizedEmail
      ? copy.required
      : !emailIsValid
        ? extra.invalidEmail
        : ''
    : ''

  const passwordError = touched.password && !password ? copy.required : ''

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (requestRef.current) return

    setError('')
    setTouched({ email: true, password: true })

    if (!emailIsValid) {
      emailRef.current?.focus()
      return
    }

    if (!password) {
      passwordRef.current?.focus()
      return
    }

    const controller = new AbortController()
    requestRef.current = controller

    let timedOut = false
    let authenticatedUser: LoginUser | null = null

    setLoading(true)

    const timeout = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, 15000)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
        signal: controller.signal,
      })

      let data: unknown = null

      try {
        data = await response.json()
      } catch {
        if (controller.signal.aborted) {
          throw new Error('Request aborted')
        }
      }

      if (!mountedRef.current) return

      if (controller.signal.aborted) {
        throw new Error('Request aborted')
      }

      if (!response.ok) {
        const serverError =
          isRecord(data) &&
          typeof data.error === 'string' &&
          data.error.trim()
            ? data.error
            : copy.loginFailed

        setError(serverError)
        return
      }

      if (!isRecord(data) || !isLoginUser(data.user)) {
        setError(extra.invalidResponse)
        return
      }

      authenticatedUser = data.user
    } catch {
      if (!mountedRef.current) return

      if (timedOut) {
        setError(extra.timeout)
      } else if (!controller.signal.aborted) {
        setError(copy.connectionError)
      }
    } finally {
      window.clearTimeout(timeout)

      if (requestRef.current === controller) {
        requestRef.current = null
      }

      if (mountedRef.current) {
        setLoading(false)
      }
    }

    if (authenticatedUser && mountedRef.current && !controller.signal.aborted) {
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, normalizedEmail)
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
        }
      } catch {
        // Ignore storage errors
      }
      setPassword('')
      toast.success(copy.loginSuccess.replace('{name}', authenticatedUser.name))
      onLoginSuccess(authenticatedUser)
    }
  }

  const fillDemo = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    if (loading || requestRef.current) return

    setEmail(account.email)
    setPassword(account.password)
    setShowPassword(false)
    setTouched({ email: false, password: false })
    setError('')
    passwordRef.current?.focus()
  }

  const SubmitArrow = isRTL ? ArrowLeft : ArrowRight

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      lang={isRTL ? 'ar' : 'en'}
      className="min-h-screen flex items-center justify-center p-4 md:p-8"
      style={{
        background:
          'radial-gradient(circle at 12% 18%, rgba(45, 212, 191, 0.42), transparent 45%), radial-gradient(circle at 52% 15%, rgba(224, 231, 255, 0.85), transparent 55%), radial-gradient(circle at 88% 82%, rgba(16, 185, 129, 0.52), transparent 50%), linear-gradient(135deg, #a7f3d0 0%, #e0e7ff 48%, #6ee7b7 100%)',
      }}
    >
      <div className="w-full max-w-[1320px] bg-white/30 rounded-[2.25rem] shadow-[0_25px_70px_-15px_rgba(6,78,59,0.22)] backdrop-blur-xl border border-white/55 p-6 md:p-10 lg:p-14 flex flex-col justify-between min-h-[760px] relative overflow-hidden">
        {/* Subtle ambient glow */}
        <div
          className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Clean Brand Header */}
        <header className="flex items-center justify-between gap-4 relative z-10 w-full">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 md:h-14 md:w-14 rounded-2xl bg-white p-1 shadow-sm border border-emerald-100 shrink-0 overflow-hidden">
              <img
                src={LOGO_SRC}
                alt={copy.logoAlt}
                className="h-full w-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <p dir="ltr" className="text-lg md:text-xl font-extrabold tracking-tight text-slate-900 truncate">
                Eco Ledger
              </p>
              <p className="text-xs text-slate-700 truncate">
                {copy.platformDescription}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/solar-calculator"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/60 hover:bg-white/85 border border-white/75 px-3.5 py-2 text-xs font-bold text-emerald-900 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>{extra.solarCta}</span>
            </Link>

            <button
              type="button"
              disabled={loading}
              onClick={() => onLocaleChange(isRTL ? 'en' : 'ar')}
              aria-label={`${appCopy[locale].language}: ${isRTL ? 'English' : 'العربية'}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/60 hover:bg-white/85 border border-white/75 px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Languages className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span lang={isRTL ? 'en' : 'ar'}>
                {isRTL ? 'English' : 'العربية'}
              </span>
            </button>
          </div>
        </header>

        {/* Two-column Split Layout: Illustration + Glass Login Card */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto py-8 relative z-10">
          {/* Illustration Section */}
          <section
            className="lg:col-span-6 flex flex-col items-center justify-center order-2 lg:order-1"
            aria-label="Eco Ledger"
          >
            <div className="relative w-full max-w-[520px] rounded-[2rem] overflow-hidden border border-white/65 shadow-[0_24px_50px_-12px_rgba(6,78,59,0.2)] bg-white/40 transition-transform duration-500 hover:scale-[1.01]">
              {!imgFailed ? (
                <img
                  src={ILLUSTRATION_SRC}
                  alt={extra.illustrationAlt}
                  onError={() => setImgFailed(true)}
                  className="w-full h-auto block object-cover scale-[1.03]"
                />
              ) : (
                <div className="aspect-[16/10] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-emerald-50 to-teal-100">
                  <img
                    src={LOGO_SRC}
                    alt={copy.logoAlt}
                    className="h-24 w-24 rounded-2xl object-contain bg-white p-2 shadow-md mb-4"
                  />
                  <p className="text-lg font-bold text-slate-900">Eco Ledger</p>
                  <p className="text-sm text-slate-700 mt-1">{copy.platformDescription}</p>
                </div>
              )}
            </div>

            <div className="mt-5 text-center max-w-md hidden lg:block">
              <h2 className="font-cairo text-xl font-extrabold text-slate-900">
                {copy.headline}{' '}
                <span className="text-emerald-800">{copy.headlineHighlight}</span>
              </h2>
            </div>
          </section>

          {/* Glassmorphic Login Form Card */}
          <section
            className="lg:col-span-6 flex justify-center lg:justify-end order-1 lg:order-2"
            aria-labelledby={titleId}
          >
            <div
              className="w-full max-w-md rounded-3xl p-7 md:p-10 text-white shadow-[0_25px_60px_-15px_rgba(6,78,59,0.45)] border border-white/35 backdrop-blur-2xl"
              style={{
                background:
                  'linear-gradient(155deg, rgba(13, 118, 88, 0.84), rgba(10, 86, 68, 0.9))',
              }}
            >
              {/* Logo + Heading inside card */}
              <div className="flex items-center gap-3.5 mb-6">
                <div className="h-12 w-12 rounded-2xl bg-white p-1 shadow-md shrink-0 overflow-hidden">
                  <img
                    src={LOGO_SRC}
                    alt={copy.logoAlt}
                    className="h-full w-full object-contain rounded-xl"
                  />
                </div>
                <div>
                  <h1
                    id={titleId}
                    className="font-cairo text-2xl md:text-3xl font-extrabold text-white tracking-tight"
                  >
                    {copy.login}
                  </h1>
                  <p id={descriptionId} className="text-emerald-50/90 text-xs md:text-sm mt-0.5">
                    {extra.welcomeSubtitle}
                  </p>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl bg-rose-950/60 border border-rose-200/40 px-4 py-3 text-sm text-rose-50 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-200" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <form
                className="space-y-5"
                onSubmit={handleSubmit}
                aria-describedby={descriptionId}
                aria-busy={loading}
                noValidate
              >
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-white" htmlFor={emailId}>
                    {copy.email}
                  </label>
                  <input
                    ref={emailRef}
                    id={emailId}
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="name@company.com"
                    value={email}
                    disabled={loading}
                    required
                    dir="ltr"
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? emailErrorId : undefined}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (error) setError('')
                    }}
                    onBlur={() =>
                      setTouched((current) => ({ ...current, email: true }))
                    }
                    className="w-full bg-transparent border-0 border-b border-white/45 focus:border-white py-2.5 px-1 text-base text-white placeholder:text-emerald-100/60 focus:outline-none transition-colors disabled:opacity-60 text-left"
                  />
                  {emailError && (
                    <p id={emailErrorId} className="text-xs text-rose-200 font-medium">
                      {emailError}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-white" htmlFor={passwordId}>
                    {copy.password}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      ref={passwordRef}
                      id={passwordId}
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      disabled={loading}
                      required
                      dir="ltr"
                      aria-invalid={Boolean(passwordError)}
                      aria-describedby={passwordError ? passwordErrorId : undefined}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        if (error) setError('')
                      }}
                      onBlur={() =>
                        setTouched((current) => ({ ...current, password: true }))
                      }
                      className="w-full bg-transparent border-0 border-b border-white/45 focus:border-white py-2.5 pe-10 ps-1 text-base text-white placeholder:text-emerald-100/60 focus:outline-none transition-colors tracking-wider disabled:opacity-60 text-left"
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setShowPassword((current) => !current)}
                      aria-controls={passwordId}
                      aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                      title={showPassword ? copy.hidePassword : copy.showPassword}
                      className="absolute end-0 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-white/80 hover:text-white transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                    >
                      {showPassword ? (
                        <Eye className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-5 h-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {passwordError && (
                    <p id={passwordErrorId} className="text-xs text-rose-200 font-medium">
                      {passwordError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm text-white/95 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      name="remember_me"
                      checked={rememberMe}
                      disabled={loading}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-400 border-white/60 bg-white/20 cursor-pointer"
                    />
                    <span>{extra.rememberMe}</span>
                  </label>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => toast.info(copy.forgotPasswordMessage)}
                    className="hover:underline text-white font-semibold transition cursor-pointer"
                  >
                    {copy.forgotPassword}
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-white font-bold text-base shadow-lg hover:shadow-emerald-500/35 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
                  >
                    {loading && (
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    )}
                    <span role="status" aria-live="polite">
                      {loading ? copy.loggingIn : copy.login}
                    </span>
                    {!loading && (
                      <SubmitArrow
                        className="w-5 h-5 transition-transform group-hover:-translate-x-1 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </div>
              </form>

              {showDemoAccounts && (
                <div className="mt-6 pt-5 border-t border-white/20">
                  <p className="text-xs font-semibold text-emerald-100/90 text-center mb-3">
                    {copy.demoAccounts}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {DEMO_ACCOUNTS.map((account) => {
                      const Icon = account.icon
                      return (
                        <button
                          key={account.email}
                          type="button"
                          disabled={loading}
                          onClick={() => fillDemo(account)}
                          className="flex items-center gap-2.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 px-3 py-2 text-start transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-emerald-100" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <strong className="block text-xs font-bold text-white truncate">
                              {copy[account.role]}
                            </strong>
                            <small dir="ltr" className="block text-[11px] text-emerald-100/80 truncate">
                              {account.email}
                            </small>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-emerald-100/80">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy.demoHint}</span>
                  </p>
                </div>
              )}
            </div>
          </section>
        </main>

        {/* Minimalist Footer */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-800 pt-4 border-t border-white/40 relative z-10">
          <p>{extra.copyright}</p>
          <Link
            href="/solar-calculator"
            className="sm:hidden inline-flex items-center gap-1.5 font-semibold text-emerald-900 hover:underline"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{extra.solarCta}</span>
          </Link>
          <span className="hidden sm:inline text-slate-700 font-medium">
            GHG Protocol Scope 2 · Hedera dMRV
          </span>
        </footer>
      </div>
    </div>
  )
}
