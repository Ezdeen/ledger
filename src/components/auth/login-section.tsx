'use client'

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Languages,
  Leaf,
  LifeBuoy,
  Loader2,
  Lock,
  Mail,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Zap,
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

const REMEMBERED_EMAIL_KEY = 'dmrv_remembered_email'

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

const FEATURES = [
  { label: 'verifiedData', sub: 'realTimeMeasurement', icon: Zap },
  { label: 'avoidedCarbon', sub: 'ghgProtocol', icon: Leaf },
  { label: 'hederaAttestation', sub: 'immutableRecord', icon: ShieldCheck },
] as const

const EXTRA_COPY = {
  ar: {
    platformBadge: 'نظام القياس والإبلاغ والتحقق الرقمي',
    welcomeTitle: 'موثوقية البيانات والشفافية البيئية',
    welcomeOverview:
      'منصة متكاملة لتتبع الانبعاثات، توثيق مشاريع الطاقة النظيفة، وإصدار تقارير استدامة قابلة للتدقيق والتحقق الرقمي بدقة عالية.',
    formTitle: 'تسجيل الدخول إلى منصة dMRV',
    formSubtitle:
      'أدخل بيانات حسابك للوصول إلى لوحة القياس والتقارير البيئية.',
    rememberMe: 'تذكرني',
    supportLabel: 'الدعم الفني',
    supportMessage: 'للدعم الفني يرجى التواصل عبر: support@bfec.sa',
    invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
    timeout: 'استغرق الاتصال وقتًا طويلًا. يرجى المحاولة مجددًا.',
    invalidResponse: 'تعذّر قراءة استجابة تسجيل الدخول. يرجى المحاولة مجددًا.',
    pauseMotion: 'إيقاف حركة الخلفية',
    playMotion: 'تشغيل حركة الخلفية',
    reducedMotion: 'الحركة متوقفة وفق تفضيلات جهازك',
    logoLabel: 'شعار منصة dMRV: الاستدامة والقياس الرقمي والتحقق',
    demoNotice: 'للعرض التجريبي فقط؛ لا تستخدم بيانات حساب إنتاج.',
    copyright: '© 2026 منصة dMRV · Eco Ledger. جميع الحقوق محفوظة.',
  },
  en: {
    platformBadge: 'Digital Measurement, Reporting & Verification',
    welcomeTitle: 'Trusted Data & Environmental Transparency',
    welcomeOverview:
      'An integrated platform for tracking emissions, documenting clean energy projects, and generating auditable sustainability reports with verified accuracy.',
    formTitle: 'Sign in to dMRV Platform',
    formSubtitle:
      'Enter your credentials to access your measurement and ESG dashboard.',
    rememberMe: 'Remember me',
    supportLabel: 'Technical Support',
    supportMessage: 'For technical support, please contact: support@bfec.sa',
    invalidEmail: 'Please enter a valid email address.',
    timeout: 'The connection took too long. Please try again.',
    invalidResponse: 'Unable to read the login response. Please try again.',
    pauseMotion: 'Pause background animation',
    playMotion: 'Play background animation',
    reducedMotion: 'Animation is disabled by your device preferences',
    logoLabel: 'dMRV platform logo: sustainability, digital measurement and verification',
    demoNotice: 'For demonstration only. Do not use production credentials.',
    copyright: '© 2026 dMRV Platform · Eco Ledger. All rights reserved.',
  },
} as const

function useMotionPreferences() {
  // بداية ثابتة أثناء SSR، ثم احترام تفضيلات الجهاز.
  const [reducedMotion, setReducedMotion] = useState(true)
  const [pageHidden, setPageHidden] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotion = () => setReducedMotion(media.matches)
    const updateVisibility = () => setPageHidden(document.hidden)

    updateMotion()
    updateVisibility()

    media.addEventListener('change', updateMotion)
    document.addEventListener('visibilitychange', updateVisibility)

    return () => {
      media.removeEventListener('change', updateMotion)
      document.removeEventListener('visibilitychange', updateVisibility)
    }
  }, [])

  return { reducedMotion, pageHidden }
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  phase: number
}

function NetworkField({ paused }: { paused: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const container = canvas?.parentElement
    if (!canvas || !container) return

    const context = canvas.getContext('2d')
    if (!context) return

    let width = 1
    let height = 1
    let frame = 0
    let lastTime = 0
    let elapsed = 0
    let visible = true
    let particles: Particle[] = []

    const pointer = {
      x: -1000,
      y: -1000,
      targetX: -1000,
      targetY: -1000,
      active: false,
    }

    const createParticles = () => {
      const count = Math.min(
        42,
        Math.max(16, Math.round((width * height) / 24000)),
      )

      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 9,
        vy: -(Math.random() * 8 + 3),
        radius: Math.random() * 1.4 + 0.6,
        phase: Math.random() * Math.PI * 2,
      }))
    }

    const draw = (delta: number) => {
      elapsed += delta
      context.clearRect(0, 0, width, height)

      if (pointer.active && !paused) {
        const easing = 1 - Math.exp(-delta * 8)
        pointer.x += (pointer.targetX - pointer.x) * easing
        pointer.y += (pointer.targetY - pointer.y) * easing

        const glow = context.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          180,
        )

        glow.addColorStop(0, 'rgba(217, 119, 6, 0.14)')
        glow.addColorStop(1, 'rgba(217, 119, 6, 0)')
        context.fillStyle = glow
        context.fillRect(0, 0, width, height)
      }

      for (const particle of particles) {
        particle.x += particle.vx * delta
        particle.y += particle.vy * delta

        if (particle.x < -12) particle.x = width + 12
        if (particle.x > width + 12) particle.x = -12
        if (particle.y < -12) particle.y = height + 12
      }

      const linkDistance = width < 640 ? 95 : 135
      const maxDistanceSquared = linkDistance * linkDistance

      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i]
        if (!particle) continue

        for (let j = i + 1; j < particles.length; j += 1) {
          const next = particles[j]
          if (!next) continue

          const dx = particle.x - next.x
          const dy = particle.y - next.y
          const squared = dx * dx + dy * dy

          if (squared >= maxDistanceSquared) continue

          const alpha = (1 - Math.sqrt(squared) / linkDistance) * 0.22

          context.strokeStyle = `rgba(167, 243, 208, ${alpha})`
          context.lineWidth = 0.75
          context.beginPath()
          context.moveTo(particle.x, particle.y)
          context.lineTo(next.x, next.y)
          context.stroke()
        }

        const alpha =
          0.35 + (Math.sin(elapsed * 0.8 + particle.phase) + 1) * 0.2

        context.fillStyle = `rgba(253, 230, 138, ${alpha})`
        context.beginPath()
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fill()
      }
    }

    const stop = () => {
      window.cancelAnimationFrame(frame)
      frame = 0
      lastTime = 0
    }

    const animate = (time: number) => {
      if (paused || document.hidden || !visible) {
        stop()
        return
      }

      if (!lastTime) lastTime = time

      const deltaMs = time - lastTime

      if (deltaMs >= 1000 / 30) {
        draw(Math.min(deltaMs / 1000, 0.08))
        lastTime = time
      }

      frame = window.requestAnimationFrame(animate)
    }

    const start = () => {
      stop()
      draw(0)

      if (!paused && !document.hidden && visible) {
        frame = window.requestAnimationFrame(animate)
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)

      const ratio = Math.min(window.devicePixelRatio || 1, 2)

      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)

      createParticles()
      draw(0)
    }

    const handlePointer = (event: PointerEvent) => {
      if (paused || event.pointerType === 'touch') return

      const rect = canvas.getBoundingClientRect()

      pointer.targetX = event.clientX - rect.left
      pointer.targetY = event.clientY - rect.top

      if (!pointer.active) {
        pointer.x = pointer.targetX
        pointer.y = pointer.targetY
      }

      pointer.active = true
    }

    const resetPointer = () => {
      pointer.active = false
    }

    const resizeObserver = new ResizeObserver(resize)
    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false
        start()
      },
      { threshold: 0 },
    )

    resize()
    resizeObserver.observe(container)
    intersectionObserver.observe(container)
    start()

    container.addEventListener('pointermove', handlePointer, { passive: true })
    container.addEventListener('pointerleave', resetPointer)
    document.addEventListener('visibilitychange', start)

    return () => {
      stop()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      container.removeEventListener('pointermove', handlePointer)
      container.removeEventListener('pointerleave', resetPointer)
      document.removeEventListener('visibilitychange', start)
    }
  }, [paused])

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
      aria-hidden="true"
    />
  )
}

/**
 * شعار SVG محلي لمنصة dMRV دون الاعتماد على ملفات صور خارجية.
 */
function EcoLogo({
  className,
  label,
}: {
  className?: string
  label?: string
}) {
  const id = useId().replace(/:/g, '')
  const gradientId = `eco-leaf-${id}`
  const titleId = `eco-logo-title-${id}`

  return (
    <svg
      viewBox="0 0 120 120"
      width={120}
      height={120}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={label ? 'img' : undefined}
      aria-labelledby={label ? titleId : undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {label && <title id={titleId}>{label}</title>}

      <defs>
        <linearGradient
          id={gradientId}
          x1="43"
          y1="28"
          x2="86"
          y2="72"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#065F46" />
        </linearGradient>
      </defs>

      <path
        d="M60 8 102 32v48L60 105 18 80V32L60 8Z"
        fill="#ECFDF5"
        stroke="#6EE7B7"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      <path
        d="M60 15 95 35v41L60 97 25 76V35l35-20Z"
        stroke="#A7F3D0"
        strokeWidth="1.5"
        strokeDasharray="3 5"
        strokeLinejoin="round"
      />

      <path
        d="M47 62C42 44 56 28 84 29c2 25-10 41-28 38"
        fill={`url(#${gradientId})`}
      />

      <path
        d="M44 77c8-17 18-29 32-39"
        stroke="#064E3B"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      <path
        d="m57 57 13 1M64 49l-1-10"
        stroke="#D1FAE5"
        strokeWidth="2"
        strokeLinecap="round"
      />

      <rect x="35" y="72" width="8" height="12" rx="2.5" fill="#6EE7B7" />
      <rect x="48" y="66" width="8" height="18" rx="2.5" fill="#10B981" />
      <rect x="61" y="59" width="8" height="25" rx="2.5" fill="#065F46" />

      <path
        d="M18 44H9m93 12h9M60 8V3M18 72h-8"
        stroke="#34D399"
        strokeWidth="2"
        strokeLinecap="round"
      />

      <circle cx="7" cy="44" r="3.5" fill="#F59E0B" />
      <circle cx="113" cy="56" r="3.5" fill="#34D399" />
      <circle cx="60" cy="4" r="3" fill="#FBBF24" />
      <circle cx="8" cy="72" r="3" fill="#6EE7B7" />

      <path
        d="m89 66 15 6v13c0 10-15 17-15 17S74 95 74 85V72l15-6Z"
        fill="#D97706"
        stroke="#ECFDF5"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      <path
        d="m82 83 5 5 9-10"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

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
  const rememberId = `${id}-remember`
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
  const [motionPaused, setMotionPaused] = useState(false)
  const [touched, setTouched] = useState({
    email: false,
    password: false,
  })

  const { reducedMotion, pageHidden } = useMotionPreferences()
  const animationPaused = motionPaused || reducedMotion || pageHidden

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

  useEffect(() => {
    mountedRef.current = true

    try {
      const savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY)
      if (savedEmail) {
        setEmail(savedEmail)
        setRememberMe(true)
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي في حال تعطيله من المتصفح.
    }

    return () => {
      mountedRef.current = false
      requestRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    setError('')
  }, [locale])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    // منع الطلبات المكررة حتى قبل إعادة الرسم التالية.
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
          // لا نقصّ المسافات من كلمة المرور.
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
        // تُعرض رسالة الخادم كنص React فقط، وليس HTML.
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

    // إبقاء أخطاء المكوّن الأب خارج معالجة أخطاء الاتصال.
    if (authenticatedUser && mountedRef.current && !controller.signal.aborted) {
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, normalizedEmail)
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
        }
      } catch {
        // تجاهل أخطاء التخزين المحلي.
      }

      setPassword('')
      toast.success(
        copy.loginSuccess.replace('{name}', authenticatedUser.name),
      )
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

  const motionLabel = reducedMotion
    ? extra.reducedMotion
    : motionPaused
      ? extra.playMotion
      : extra.pauseMotion

  return (
    <main
      dir={isRTL ? 'rtl' : 'ltr'}
      lang={isRTL ? 'ar' : 'en'}
      className="grid min-h-screen w-full grid-cols-1 bg-[#F8FAFC] text-slate-900 antialiased lg:grid-cols-2"
    >
      {/* القسم الأول (50% على الشاشات الكبيرة): اللوحة البصرية التعريفية لمنصة dMRV */}
      <section
        aria-label="dMRV Platform"
        className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#064E3B] via-[#0F5132] to-[#042F2E] p-10 text-white lg:flex xl:p-14"
      >
        {/* خلفية هندسية وشبكة بيانات بيئية */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(167, 243, 208, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(167, 243, 208, 0.16) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
          <div className="absolute -start-24 -top-24 h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="absolute -bottom-28 -end-20 h-96 w-96 rounded-full bg-[#D97706]/15 blur-3xl" />
          <NetworkField paused={animationPaused} />
        </div>

        {/* رأس الشعار والتعريف العلوي */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-200/25 bg-emerald-950/60 p-2 shadow-lg backdrop-blur-sm">
              <EcoLogo
                className="h-full w-full"
                label={extra.logoLabel}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="text-xl font-extrabold tracking-tight text-white"
                  dir="ltr"
                >
                  dMRV
                </span>
                <span className="rounded-full border border-amber-400/40 bg-[#D97706]/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  ESG
                </span>
              </div>
              <p className="mt-0.5 text-xs text-emerald-100/80">
                {extra.platformBadge}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={reducedMotion}
            onClick={() => setMotionPaused((current) => !current)}
            aria-label={motionLabel}
            title={motionLabel}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-emerald-200/25 bg-emerald-950/50 text-emerald-100 transition hover:border-amber-400/60 hover:bg-emerald-900/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {motionPaused || reducedMotion ? (
              <Play className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* المحتوى الترحيبي والرسالة الأساسية */}
        <div className="relative z-10 my-auto py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-[#D97706]/15 px-3.5 py-1.5 text-xs font-medium text-amber-200 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>{copy.platformDescription}</span>
          </div>

          <h2 className="font-cairo mt-6 text-3xl font-extrabold leading-snug tracking-tight text-white xl:text-4xl">
            {extra.welcomeTitle}
            <span className="mt-1 block text-amber-300">
              {copy.headlineHighlight}
            </span>
          </h2>

          <p className="mt-4 max-w-lg text-sm leading-relaxed text-emerald-100/85 xl:text-base">
            {extra.welcomeOverview}
          </p>

          {/* بطاقات المزايا والشفافية البيئية */}
          <div className="mt-8 grid gap-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon

              return (
                <div
                  key={feature.label}
                  className="flex items-center gap-3.5 rounded-2xl border border-emerald-200/15 bg-emerald-950/40 px-4 py-3 backdrop-blur-sm transition hover:border-amber-400/35"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-[#D97706]/15 text-amber-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block text-sm font-semibold text-white">
                      {copy[feature.label]}
                    </strong>
                    <small className="block text-xs text-emerald-200/80">
                      {copy[feature.sub]}
                    </small>
                  </div>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]"
                    aria-hidden="true"
                  />
                </div>
              )
            })}
          </div>
        </div>

        {/* مؤشرات الموثوقية السفلية */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-emerald-200/15 pt-5 text-xs text-emerald-100/80">
          <span className="inline-flex items-center gap-2">
            <Radio className="h-4 w-4 text-amber-300" aria-hidden="true" />
            {copy.realTimeMeasurement}
          </span>
          <span className="inline-flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-emerald-300"
              aria-hidden="true"
            />
            {copy.immutableRecord}
          </span>
        </div>
      </section>

      {/* القسم الثاني (50%): نموذج تسجيل الدخول المركزي على خلفية نظيفة */}
      <section
        aria-labelledby={titleId}
        className="relative flex min-h-screen flex-col justify-between bg-[#F8FAFC] px-4 py-6 sm:px-8 lg:px-12 xl:px-16"
      >
        {/* الشريط العلوي (شعار الجوال + مبدل اللغة) */}
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 lg:invisible">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#064E3B] p-1.5 shadow-sm">
              <EcoLogo className="h-full w-full" />
            </div>
            <div>
              <span
                className="block text-sm font-extrabold text-[#064E3B]"
                dir="ltr"
              >
                dMRV
              </span>
              <span className="block text-[11px] text-slate-500">
                Eco Ledger
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => onLocaleChange(isRTL ? 'en' : 'ar')}
            aria-label={`${appCopy[locale].language}: ${isRTL ? 'English' : 'العربية'}`}
            title={appCopy[locale].language}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-[#D97706] hover:text-[#B45309] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Languages className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
            <span lang={isRTL ? 'en' : 'ar'}>
              {isRTL ? 'English' : 'العربية'}
            </span>
          </button>
        </div>

        {/* بطاقة تسجيل الدخول المركزية */}
        <div className="mx-auto my-8 w-full max-w-md">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/70 sm:p-8">
            <header className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#064E3B]">
                <Leaf className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>{extra.platformBadge}</span>
              </div>

              <h1
                id={titleId}
                className="font-cairo pt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.7rem]"
              >
                {extra.formTitle}
              </h1>

              <p
                id={descriptionId}
                className="text-sm leading-relaxed text-slate-600"
              >
                {extra.formSubtitle}
              </p>
            </header>

            <form
              className="mt-6 space-y-5"
              onSubmit={handleSubmit}
              aria-describedby={descriptionId}
              aria-busy={loading}
              noValidate
            >
              {/* حقل البريد الإلكتروني */}
              <div className="space-y-2">
                <Label
                  htmlFor={emailId}
                  className="block text-sm font-semibold text-slate-800"
                >
                  {copy.email}
                </Label>

                <div className="relative" dir="ltr">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors"
                    aria-hidden="true"
                  />

                  <Input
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
                    className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-left text-sm text-slate-900 placeholder:text-slate-400 transition focus-visible:border-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]/25 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus-visible:ring-red-500/20"
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (error) setError('')
                    }}
                    onBlur={() => {
                      setTouched((current) => ({
                        ...current,
                        email: true,
                      }))
                    }}
                  />
                </div>

                {emailError && (
                  <p id={emailErrorId} className="text-xs font-medium text-red-600">
                    {emailError}
                  </p>
                )}
              </div>

              {/* حقل كلمة المرور */}
              <div className="space-y-2">
                <Label
                  htmlFor={passwordId}
                  className="block text-sm font-semibold text-slate-800"
                >
                  {copy.password}
                </Label>

                <div className="relative" dir="ltr">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors"
                    aria-hidden="true"
                  />

                  <Input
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
                    aria-describedby={
                      passwordError ? passwordErrorId : undefined
                    }
                    className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-12 text-left text-sm text-slate-900 placeholder:text-slate-400 transition focus-visible:border-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]/25 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus-visible:ring-red-500/20"
                    onChange={(event) => {
                      setPassword(event.target.value)
                      if (error) setError('')
                    }}
                    onBlur={() => {
                      setTouched((current) => ({
                        ...current,
                        password: true,
                      }))
                    }}
                  />

                  <button
                    type="button"
                    disabled={loading}
                    aria-controls={passwordId}
                    aria-label={
                      showPassword ? copy.hidePassword : copy.showPassword
                    }
                    title={
                      showPassword ? copy.hidePassword : copy.showPassword
                    }
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {passwordError && (
                  <p
                    id={passwordErrorId}
                    className="text-xs font-medium text-red-600"
                  >
                    {passwordError}
                  </p>
                )}
              </div>

              {/* خيار تذكرني + رابط نسيت كلمة المرور */}
              <div className="flex items-center justify-between gap-3 pt-0.5">
                <div className="flex items-center gap-2">
                  <input
                    id={rememberId}
                    type="checkbox"
                    checked={rememberMe}
                    disabled={loading}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#D97706] accent-[#D97706] focus:ring-2 focus:ring-[#D97706]/30"
                  />
                  <Label
                    htmlFor={rememberId}
                    className="cursor-pointer text-xs font-medium text-slate-700"
                  >
                    {extra.rememberMe}
                  </Label>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => toast.info(copy.forgotPasswordMessage)}
                  className="text-xs font-semibold text-[#B45309] underline-offset-4 transition hover:text-[#92400E] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {copy.forgotPassword}
                </button>
              </div>

              {/* رسالة الخطأ العامة */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-700"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              {/* زر تسجيل الدخول الرئيسي بلون أصفر كهرماني / ذهبي داكن */}
              <Button
                type="submit"
                disabled={loading}
                className="h-12 w-full rounded-xl bg-[#D97706] text-sm font-bold text-white shadow-lg shadow-amber-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#B45309] hover:shadow-amber-700/30 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] focus-visible:ring-offset-2 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-65"
              >
                {loading ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}

                <span role="status" aria-live="polite">
                  {loading ? copy.loggingIn : copy.login}
                </span>

                {!loading && (
                  <ArrowRight
                    className="h-4 w-4 transition-transform rtl:rotate-180"
                    aria-hidden="true"
                  />
                )}
              </Button>
            </form>

            {/* حسابات العرض التجريبية (تظهر في بيئة التطوير أو عند التفعيل) */}
            {showDemoAccounts && (
              <div className="mt-6">
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="mx-3 shrink text-xs font-medium text-slate-500">
                    {copy.demoAccounts}
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {DEMO_ACCOUNTS.map((account) => {
                    const Icon = account.icon

                    return (
                      <button
                        key={account.email}
                        type="button"
                        disabled={loading}
                        onClick={() => fillDemo(account)}
                        className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-start transition hover:border-[#D97706]/50 hover:bg-amber-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#064E3B]/10 text-[#064E3B]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate text-xs font-semibold text-slate-800">
                            {copy[account.role]}
                          </strong>
                          <small
                            dir="ltr"
                            className="block truncate text-[11px] text-slate-500"
                          >
                            {account.email}
                          </small>
                        </span>
                      </button>
                    )
                  })}
                </div>

                <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[11px] leading-relaxed text-slate-500">
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>{copy.demoHint}</span>
                </p>

                <p className="mt-1.5 text-center text-[11px] font-medium text-amber-700">
                  {extra.demoNotice}
                </p>
              </div>
            )}
          </div>

          {/* رابط حاسبة القرض الأخضر الشمسي */}
          <div className="mt-5 flex justify-center">
            <Link
              href="/solar-calculator"
              className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-4 py-2 text-xs font-medium text-[#064E3B] transition hover:border-[#D97706]/50 hover:bg-amber-50 hover:text-[#B45309] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              <Sparkles
                className="h-3.5 w-3.5 text-[#D97706]"
                aria-hidden="true"
              />
              <span>
                {locale === 'ar'
                  ? 'جديد: جرّب حاسبة القرض الأخضر الشمسي — توفيرك الشهري خلال دقيقة'
                  : 'New: Try the Solar Green Loan Calculator — your monthly savings in under a minute'}
              </span>
            </Link>
          </div>
        </div>

        {/* التذييل السفلي: حقوق المنصة والدعم الفني */}
        <footer className="mx-auto flex w-full max-w-md flex-col items-center justify-between gap-2 border-t border-slate-200/80 pt-4 text-xs text-slate-500 sm:flex-row">
          <p>{extra.copyright}</p>

          <button
            type="button"
            onClick={() => toast.info(extra.supportMessage)}
            className="inline-flex items-center gap-1.5 font-medium text-[#064E3B] transition hover:text-[#B45309] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
          >
            <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{extra.supportLabel}</span>
          </button>
        </footer>
      </section>
    </main>
  )
}