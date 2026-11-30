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
  Laptop,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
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

type LegalDocType = 'terms' | 'privacy' | null

const LOGO_SRC = '/assets/aistudio/logo_3e906c96.jpg'
const ILLUSTRATION_SRC = '/assets/aistudio/login_illustration.png'
const REMEMBERED_EMAIL_KEY = 'ecoledger_remembered_email_v1'

const LOGIN_STYLES = `
.eco-login-root {
  min-height: 100vh;
  background: radial-gradient(
    circle at 10% 20%,
    #a7f3d0 0%,
    #c4b5fd 35%,
    #6ee7b7 70%,
    #059669 100%
  );
  background-attachment: fixed;
  color: #0f172a;
  -webkit-font-smoothing: antialiased;
}

.eco-login-root .font-mono-tabular {
  font-variant-numeric: tabular-nums;
}

.eco-login-root .glass-panel {
  background: linear-gradient(
    145deg,
    rgba(6, 78, 59, 0.44) 0%,
    rgba(15, 23, 42, 0.32) 100%
  );
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.42);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.2);
}

.eco-login-root .glass-surface {
  background: rgba(255, 255, 255, 0.62);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.68);
}

.eco-login-root .glass-input {
  background: transparent;
  border: none;
  border-bottom: 1.5px solid rgba(255, 255, 255, 0.65);
  color: #ffffff;
  outline: none;
  transition: border-color 0.2s cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.eco-login-root .glass-input:focus {
  border-bottom-color: #ffffff;
  box-shadow: 0 2px 0 0 #ffffff;
}

.eco-login-root .glass-input::placeholder {
  color: rgba(255, 255, 255, 0.72);
}
`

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
    siteName: 'Eco Ledger',
    rememberMe: 'تذكرني',
    invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
    timeout: 'استغرق الاتصال وقتًا طويلًا. يرجى المحاولة مجددًا.',
    invalidResponse: 'تعذّر قراءة استجابة تسجيل الدخول. يرجى المحاولة مجددًا.',
    welcomeSubtitle: 'مرحبًا بك مجددًا في Eco Ledger',
    solarCta: 'حاسبة القرض الأخضر',
    fillDemo: 'تعبئة بيانات تجريبية',
    copyright: '© 2026 Eco Ledger. جميع الحقوق محفوظة.',
    illustrationAlt: 'مساحة عمل Eco Ledger الرقمية لقياس الأثر البيئي',
    illustrationLabel: 'رسم توضيحي لمساحة العمل',
    termsLabel: 'شروط الخدمة',
    privacyLabel: 'سياسة الخصوصية',
    closeModal: 'إغلاق النافذة',
    understood: 'فهمت ذلك',
    termsTitle: 'شروط الخدمة — Eco Ledger',
    privacyTitle: 'سياسة الخصوصية — Eco Ledger',
    termsIntro:
      'مرحباً بك في منصة Eco Ledger للقياس والتحقق الرقمي للأثر البيئي (dMRV). يخضع استخدامك للمنصة وبيانات المشاريع للشروط التنظيمية المعتمدة لضمان موثوقية التقارير البيئية وأمن البيانات.',
    termsSections: [
      {
        heading: '1. صلاحيات الحساب والوصول',
        body: 'يلتزم كل مستخدم بالحفاظ على سرية بيانات الدخول وعدم مشاركة كلمات المرور مع أطراف خارجية. يتم تسجيل كافة الإجراءات والتوثيقات ضمن سجل التدقيق الداخلي للمؤسسة.',
      },
      {
        heading: '2. ملكية المشاريع والبيانات البيئية',
        body: 'تبقى جميع قراءات الطاقة والمياه وحسابات الكربون المتجنب وتقارير الاستدامة المنشأة داخل مساحة العمل ملكاً حصرياً للمؤسسة المستفيدة.',
      },
      {
        heading: '3. التوثيق وتوافر الخدمة',
        body: 'تعمل Eco Ledger على توفير وصول مستقر وآمن للوحات القياس وبروتوكولات التحقق وفق معايير GHG Protocol وتوثيق Hedera.',
      },
    ],
    privacyIntro:
      'تلتزم Eco Ledger بحماية خصوصية بيانات المستخدمين والمؤسسات والمشاريع وفق أعلى معايير التشفير والأمان المؤسسي.',
    privacySections: [
      {
        heading: '1. البيانات التي نجمعها',
        body: 'نجمع فقط المعلومات الضرورية لتشغيل حسابك، وتشمل الاسم، البريد الإلكتروني للعمل، الدور الوظيفي، وبيانات المشاريع البيئية المسجلة ضمن مؤسستك.',
      },
      {
        heading: '2. حفظ الجلسات والتفضيلات',
        body: 'يتم حفظ حالة الجلسة وتفضيلات التذكر محلياً على متصفحك بشكل آمن لتسريع الدخول المتكرر، ويمكنك إنهاء الجلسة في أي وقت.',
      },
      {
        heading: '3. عدم مشاركة البيانات',
        body: 'لا تقوم Eco Ledger ببيع أو تأجير بيانات المؤسسات أو المشاريع لأي جهات إعلانية أو أطراف ثالثة خارج نطاق تقارير الاستدامة المصرح بها.',
      },
    ],
  },
  en: {
    siteName: 'Eco Ledger',
    rememberMe: 'Remember me',
    invalidEmail: 'Please enter a valid email address.',
    timeout: 'The connection took too long. Please try again.',
    invalidResponse: 'Unable to read the login response. Please try again.',
    welcomeSubtitle: 'Welcome back to Eco Ledger',
    solarCta: 'Solar Green Loan',
    fillDemo: 'Fill demo credentials',
    copyright: '© 2026 Eco Ledger. All rights reserved.',
    illustrationAlt: 'Eco Ledger digital workspace for environmental impact measurement',
    illustrationLabel: 'Workspace illustration',
    termsLabel: 'Terms of Service',
    privacyLabel: 'Privacy Policy',
    closeModal: 'Close modal',
    understood: 'Got it',
    termsTitle: 'Terms of Service — Eco Ledger',
    privacyTitle: 'Privacy Policy — Eco Ledger',
    termsIntro:
      'Welcome to the Eco Ledger dMRV sustainability platform. Your access to shared organizational workspaces and environmental reporting tools is governed by institutional security and auditability standards.',
    termsSections: [
      {
        heading: '1. Account Access & Credentials',
        body: 'Each user is responsible for keeping sign-in credentials confidential. Administrative changes and verification actions are recorded in the organization audit log.',
      },
      {
        heading: '2. Project & Environmental Data Ownership',
        body: 'All energy, water, avoided-carbon calculations, and ESG reports created within your workspace remain the exclusive property of your organization.',
      },
      {
        heading: '3. Service Availability & Verification',
        body: 'Eco Ledger maintains reliable access to measurement dashboards and verification workflows aligned with GHG Protocol and Hedera attestation.',
      },
    ],
    privacyIntro:
      'Eco Ledger is committed to protecting organizational and user privacy with enterprise-grade encryption and strict multi-tenant data isolation.',
    privacySections: [
      {
        heading: '1. Data We Collect',
        body: 'We collect only the information needed to operate your account, including your name, work email, role, and authorized project telemetry.',
      },
      {
        heading: '2. Sessions & Preferences',
        body: 'Remember-me email preference is stored locally in your browser while authentication sessions are protected via HTTP-only cookies.',
      },
      {
        heading: '3. No Unauthorized Sharing',
        body: 'Eco Ledger never sells or rents organization or project records to third-party advertisers.',
      },
    ],
  },
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isLoginUser(value: unknown): value is LoginUser {
  return isRecord(value) && typeof value.name === 'string'
}

function LegalModal({
  docType,
  locale,
  onClose,
}: {
  docType: LegalDocType
  locale: Locale
  onClose: () => void
}) {
  if (!docType) return null

  const extra = EXTRA_COPY[locale === 'ar' ? 'ar' : 'en']
  const isTerms = docType === 'terms'
  const sections = isTerms ? extra.termsSections : extra.privacySections

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="glass-surface w-full max-w-xl rounded-3xl p-6 md:p-8 shadow-2xl text-slate-900 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-900/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={LOGO_SRC}
              alt={extra.siteName}
              className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 shadow-sm shrink-0"
            />
            <h2 id="legal-modal-title" className="text-lg md:text-xl font-extrabold text-slate-900 truncate">
              {isTerms ? extra.termsTitle : extra.privacyTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={extra.closeModal}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-800 max-h-[60vh] overflow-y-auto pe-1">
          <p>{isTerms ? extra.termsIntro : extra.privacyIntro}</p>
          {sections.map((section) => (
            <div key={section.heading}>
              <h3 className="font-bold text-slate-900 mb-1">{section.heading}</h3>
              <p>{section.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-900/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            {extra.understood}
          </button>
        </div>
      </div>
    </div>
  )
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
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null)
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
      className="eco-login-root flex items-center justify-center p-4 md:p-8"
    >
      <style>{LOGIN_STYLES}</style>

      <div className="w-full max-w-[1440px] bg-white/20 rounded-[2.5rem] shadow-2xl backdrop-blur-xl border border-white/40 p-6 md:p-12 lg:p-16 flex flex-col justify-between min-h-[820px] relative overflow-hidden">
        {/* Background subtle ambient glow spots */}
        <div
          className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Brand Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 relative z-10 w-full">
          <div className="flex items-center gap-3.5 px-1.5 py-1 min-w-0">
            <div className="h-12 w-12 md:h-14 md:w-14 rounded-2xl bg-white p-1 shadow-sm border border-white/80 shrink-0 overflow-hidden">
              <img
                src={LOGO_SRC}
                alt={copy.logoAlt}
                className="h-full w-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <span
                dir="ltr"
                className="block text-xl md:text-2xl font-extrabold tracking-tight text-slate-900 truncate"
              >
                {extra.siteName}
              </span>
              <span className="block text-xs text-slate-800/85 font-medium truncate">
                {copy.platformDescription}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-5 shrink-0">
            <Link
              href="/solar-calculator"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/45 hover:bg-white/70 border border-white/60 px-3.5 py-2 text-xs font-bold text-slate-900 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>{extra.solarCta}</span>
            </Link>

            {showDemoAccounts && (
              <button
                type="button"
                disabled={loading}
                onClick={() => fillDemo(DEMO_ACCOUNTS[0])}
                className="hidden md:inline-block text-sm font-semibold text-slate-800 hover:text-emerald-950 underline underline-offset-4 decoration-slate-800/40 hover:decoration-emerald-950 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {extra.fillDemo}
              </button>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => onLocaleChange(isRTL ? 'en' : 'ar')}
              aria-label={`${appCopy[locale].language}: ${isRTL ? 'English' : 'العربية'}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/50 hover:bg-white/75 border border-white/65 px-3.5 py-2 text-xs font-bold text-slate-900 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Languages className="w-4 h-4 text-emerald-800" aria-hidden="true" />
              <span lang={isRTL ? 'en' : 'ar'}>
                {isRTL ? 'English' : 'العربية'}
              </span>
            </button>
          </div>
        </header>

        {/* Two-column split layout for Illustration & Glass Form Card */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center my-auto py-6 relative z-10">
          {/* Attached 3D Illustration Section */}
          <section
            className="lg:col-span-6 flex flex-col justify-center items-center order-2 lg:order-1"
            aria-label={extra.illustrationLabel}
          >
            <div className="relative w-full max-w-lg transition-transform duration-500 hover:scale-[1.02]">
              {!imgFailed ? (
                <img
                  src={ILLUSTRATION_SRC}
                  alt={extra.illustrationAlt}
                  onError={() => setImgFailed(true)}
                  className="w-full max-w-[480px] mx-auto object-contain drop-shadow-[0_20px_35px_rgba(0,0,0,0.18)]"
                />
              ) : (
                <div className="rounded-[2rem] border border-white/55 bg-gradient-to-br from-emerald-100/80 to-indigo-100/80 aspect-[4/3] flex flex-col items-center justify-center p-8 text-center shadow-[0_20px_35px_rgba(0,0,0,0.12)]">
                  <Laptop className="w-16 h-16 text-emerald-700 mb-4" aria-hidden="true" />
                  <p className="text-lg font-bold text-slate-900">{extra.siteName}</p>
                  <p className="text-sm text-slate-700 mt-1">
                    {copy.platformDescription}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Glassmorphic Form Section */}
          <section
            className="lg:col-span-6 flex justify-center lg:justify-end order-1 lg:order-2"
            aria-labelledby={titleId}
          >
            <div className="glass-panel w-full max-w-md rounded-3xl p-8 md:p-10 text-white shadow-2xl relative transition-all duration-300">
              {/* Brand Mark + Heading */}
              <div className="flex items-center gap-3.5 mb-7 pb-5 border-b border-white/20">
                <div className="h-12 w-12 rounded-2xl bg-white p-1 shadow-md shrink-0 overflow-hidden">
                  <img
                    src={LOGO_SRC}
                    alt={copy.logoAlt}
                    className="h-full w-full object-contain rounded-xl"
                  />
                </div>
                <div className="min-w-0">
                  <span
                    dir="ltr"
                    className="block text-sm font-bold tracking-wide text-emerald-200 truncate"
                  >
                    {extra.siteName}
                  </span>
                  <h1
                    id={titleId}
                    className="text-2xl md:text-3xl font-extrabold text-white tracking-wide"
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
                  className="mb-5 rounded-xl bg-rose-950/55 border border-rose-200/40 px-4 py-3 text-sm text-rose-50 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-200" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <form
                className="space-y-6"
                onSubmit={handleSubmit}
                aria-describedby={descriptionId}
                aria-busy={loading}
                noValidate
              >
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-sm font-semibold text-white"
                    htmlFor={emailId}
                  >
                    {copy.email}
                  </label>
                  <input
                    ref={emailRef}
                    className="glass-input w-full py-2.5 px-1 text-base text-left disabled:opacity-60"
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
                  />
                  {emailError && (
                    <p id={emailErrorId} className="text-xs text-rose-200 font-medium">
                      {emailError}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 relative">
                  <label
                    className="text-sm font-semibold text-white"
                    htmlFor={passwordId}
                  >
                    {copy.password}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      ref={passwordRef}
                      className="glass-input w-full py-2.5 pe-10 ps-1 text-base tracking-wider text-left disabled:opacity-60"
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
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-controls={passwordId}
                      aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                      title={showPassword ? copy.hidePassword : copy.showPassword}
                      className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-white/85 hover:text-white transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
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
                      className="w-4 h-4 rounded accent-emerald-500 border-white/60 bg-white/20 focus:ring-emerald-300 focus:ring-offset-0 focus:ring-2 transition cursor-pointer"
                      name="remember_me"
                      type="checkbox"
                      checked={rememberMe}
                      disabled={loading}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>{extra.rememberMe}</span>
                  </label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => toast.info(copy.forgotPasswordMessage)}
                    className="hover:underline text-white font-semibold transition duration-200 cursor-pointer"
                  >
                    {copy.forgotPassword}
                  </button>
                </div>

                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] text-white font-bold text-lg shadow-lg hover:shadow-emerald-500/40 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer whitespace-nowrap disabled:opacity-65 disabled:cursor-not-allowed"
                  >
                    {loading && (
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    )}
                    <span role="status" aria-live="polite">
                      {loading ? copy.loggingIn : copy.login}
                    </span>
                    {!loading && (
                      <SubmitArrow
                        className="w-5 h-5 transition-transform rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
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

        {/* Minimalist bottom desktop bar */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-800 pt-4 border-t border-white/30 relative z-10">
          <p>{extra.copyright}</p>
          <div className="flex items-center gap-4">
            <Link
              href="/solar-calculator"
              className="sm:hidden inline-flex items-center gap-1 font-semibold text-emerald-900 hover:underline whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{extra.solarCta}</span>
            </Link>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:underline hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              {extra.termsLabel}
            </button>
            <span className="text-slate-600" aria-hidden="true">
              •
            </span>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:underline hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              {extra.privacyLabel}
            </button>
          </div>
        </footer>
      </div>

      <LegalModal
        docType={legalDoc}
        locale={locale}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  )
}
