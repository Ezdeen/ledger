'use client'

import * as React from 'react'
import {
  Activity,
  BarChart3,
  Cpu,
  Droplets,
  FileBarChart,
  Gauge,
  MousePointer,
  Satellite,
  Sun,
  Zap,
} from 'lucide-react'

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

export type BentoFeatureKey = 'connect' | 'performance' | 'action' | 'assets' | 'flow'

export interface BentoFeatureCopy {
  title: string
  description: string
}

export interface BentoFeaturesProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Section headline */
  heading?: React.ReactNode
  /** Optional subtitle below the headline */
  subheading?: React.ReactNode
  /** Override the copy of any card */
  features?: Partial<Record<BentoFeatureKey, BentoFeatureCopy>>
  /** Accent color used by every illustration (any CSS color) */
  accent?: string
  /** Brand mark shown on the highlighted tiles */
  logo?: React.ReactNode
  /** Label next to the live indicator on the gauge card */
  liveLabel?: string
  /** Override live percentage shown on the gauge card (0..100) */
  livePercent?: number
  /** Label of the button on the action card */
  actionLabel?: string
  /** Five chip labels on the flow card */
  flowLabels?: [string, string, string, string, string]
  /** Optional six floating unit badges on the assets card */
  assetBadges?: Array<{ glyph: string; color: string }>
  /** Font stack for the headline and card titles */
  fontFamily?: string
  /** Optional click handler per card */
  onCardAction?: (key: BentoFeatureKey) => void
  /** Text direction */
  dir?: 'rtl' | 'ltr'
}

const DEFAULT_COPY: Record<BentoFeatureKey, BentoFeatureCopy> = {
  connect: {
    title: 'ربط العدادات والمحولات',
    description:
      'ربط مباشر لمحولات الطاقة الشمسية وعدادات المياه وأجهزة الاستشعار الذكية في منصة واحدة.',
  },
  performance: {
    title: 'القياس البيئي الحي (dMRV)',
    description:
      'مراقبة لحظية لجودة القراءات والأداء التشغيلي وفق معايير GHG Protocol.',
  },
  action: {
    title: 'تقارير ESG بنقرة واحدة',
    description:
      'إصدار تقارير استدامة موثقة وجاهزة للجهات التمويلية والتدقيق دون عناء الجداول اليدوية.',
  },
  assets: {
    title: 'الكربون المتجنب والأثر البيئي',
    description:
      'تتبع موحّد لأرصدة الكربون المتجنب والطاقة النظيفة والوفر المالي عبر كل مشروع.',
  },
  flow: {
    title: 'تدفق البيانات وتوثيق Hedera',
    description:
      'مزامنة آلية للقراءات والبيانات الفضائية مع تسجيل البصمة الرقمية على شبكة Hedera.',
  },
}

const DEFAULT_ASSET_BADGES: Array<{ glyph: string; color: string }> = [
  { glyph: 'CO₂', color: '#10b981' },
  { glyph: 'kWh', color: '#0ea5e9' },
  { glyph: 'ESG', color: 'accent' },
  { glyph: 'kWp', color: '#f59e0b' },
  { glyph: 'm³', color: '#06b6d4' },
  { glyph: 'HBAR', color: '#6366f1' },
]

const mix = (pct: number, other: string) =>
  `color-mix(in srgb, var(--bf-accent) ${pct}%, ${other})`

const STYLES = `
@keyframes bf-ping { 0% { transform: scale(1); opacity: .6 } 75%, 100% { transform: scale(2.4); opacity: 0 } }
@keyframes bf-halo { 0%, 100% { transform: scale(1); opacity: 1 } 50% { transform: scale(1.09); opacity: .55 } }
@keyframes bf-float { 0%, 100% { transform: translateY(0) rotate(var(--bf-r, 0deg)) } 50% { transform: translateY(-7px) rotate(calc(var(--bf-r, 0deg) + 5deg)) } }
@keyframes bf-dash { from { stroke-dashoffset: 116 } to { stroke-dashoffset: 0 } }
@keyframes bf-breathe { 0%, 100% { transform: scale(1); opacity: 1 } 50% { transform: scale(1.06); opacity: .8 } }
@keyframes bf-cursor {
  0% { transform: translate(124px, 86px); opacity: 0 }
  10% { opacity: 1 }
  38%, 42% { transform: translate(48px, 10px) scale(1) }
  46% { transform: translate(48px, 10px) scale(.84) }
  52%, 68% { transform: translate(48px, 10px) scale(1); opacity: 1 }
  100% { transform: translate(130px, 78px); opacity: 0 }
}
@keyframes bf-press { 0%, 43% { transform: scale(1) } 47% { transform: scale(.95) } 57%, 100% { transform: scale(1) } }
@keyframes bf-ripple { 0%, 45% { transform: scale(1); opacity: 0 } 47% { opacity: .6 } 72%, 100% { transform: scale(1.32, 1.85); opacity: 0 } }
.bf-root [data-bf-anim] { animation-play-state: paused; }
.bf-root[data-inview="true"] [data-bf-anim] { animation-play-state: running; }
.bf-origin { transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: reduce) {
  .bf-root [data-bf-anim] { animation: none !important; }
  .bf-root [data-bf-enter] { transition: none !important; }
}
`

function DefaultLogo() {
  return <BarChart3 className="h-[52%] w-[52%] text-emerald-950" aria-hidden="true" />
}

function AccentTile({
  size,
  radius,
  children,
}: {
  size: number
  radius: number
  children: React.ReactNode
}) {
  return (
    <div
      className="relative flex items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `linear-gradient(150deg, ${mix(72, '#fff')}, var(--bf-accent) 55%, ${mix(88, '#000')})`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,.55), inset 0 -2px 6px ${mix(60, '#000')}, 0 10px 24px -8px ${mix(70, 'transparent')}`,
      }}
    >
      {children}
    </div>
  )
}

/* ------------------------------- 1 · connected meters & inverters ------------------------------- */

const DEVICE_GLYPHS: React.ReactNode[] = [
  <Sun key="solar" className="h-6 w-6 text-amber-400" aria-hidden="true" />,
  <Cpu key="inverter" className="h-6 w-6 text-emerald-400" aria-hidden="true" />,
  <Droplets key="water" className="h-6 w-6 text-sky-400" aria-hidden="true" />,
  <Satellite key="space" className="h-6 w-6 text-violet-400" aria-hidden="true" />,
  <Zap key="grid" className="h-6 w-6 text-teal-300" aria-hidden="true" />,
  <Gauge key="meter" className="h-6 w-6 text-rose-400" aria-hidden="true" />,
]

const TILE = 52
const STEP = 92

function ConnectArt({ logo }: { logo: React.ReactNode }) {
  const n = DEVICE_GLYPHS.length
  const keyframes = React.useMemo(() => {
    let kf = ''
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 100
      const b = ((i + 0.6) / n) * 100
      kf += `${a.toFixed(3)}%, ${b.toFixed(3)}% { transform: translateX(${-i * STEP}px); } `
    }
    kf += `100% { transform: translateX(${-n * STEP}px); }`
    return `@keyframes bf-track { ${kf} }`
  }, [n])

  const tiles = [...DEVICE_GLYPHS, ...DEVICE_GLYPHS, ...DEVICE_GLYPHS, ...DEVICE_GLYPHS]
  const mask =
    'linear-gradient(90deg, transparent 0%, #000 18%, #000 calc(50% - 68px), transparent calc(50% - 58px), transparent calc(50% + 58px), #000 calc(50% + 68px), #000 82%, transparent 100%)'

  return (
    <div className="absolute inset-0" dir="ltr">
      <style>{keyframes}</style>
      <div className="absolute inset-0" style={{ maskImage: mask, WebkitMaskImage: mask }}>
        <div
          className="absolute left-1/2 top-1/2"
          style={{ marginLeft: -(n * STEP + TILE / 2), marginTop: -TILE / 2 }}
        >
          <div
            data-bf-anim
            className="flex"
            style={{
              gap: STEP - TILE,
              animation: `bf-track ${n * 1.9}s cubic-bezier(.7,0,.25,1) infinite`,
            }}
          >
            {tiles.map((glyph, i) => (
              <div
                key={i}
                className="flex shrink-0 items-center justify-center rounded-[15px] bg-[#0f1f1a] shadow-[0_6px_14px_-6px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.08)] ring-1 ring-emerald-500/20"
                style={{ width: TILE, height: TILE }}
              >
                {glyph}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <span
          data-bf-anim
          className="absolute left-1/2 top-1/2 -ml-[66px] -mt-[66px] h-[132px] w-[132px] rounded-[36px]"
          style={{ background: mix(12, 'transparent'), animation: 'bf-halo 3.2s ease-in-out infinite' }}
        />
        <span
          data-bf-anim
          className="absolute left-1/2 top-1/2 -ml-[54px] -mt-[54px] h-[108px] w-[108px] rounded-[30px]"
          style={{
            background: mix(22, 'transparent'),
            animation: 'bf-halo 3.2s ease-in-out .35s infinite',
          }}
        />
        <AccentTile size={84} radius={24}>
          {logo}
        </AccentTile>
      </div>
    </div>
  )
}

/* ----------------------------------- 2 · live environmental gauge ----------------------------------- */

const GAUGE = { cx: 130, cy: 132, r: 92, segments: 5 }

function gaugePoint(deg: number, r: number) {
  const a = (deg * Math.PI) / 180
  return [GAUGE.cx + r * Math.cos(a), GAUGE.cy + r * Math.sin(a)] as const
}

function useTween(target: number, ms = 1000) {
  const [value, setValue] = React.useState(target)
  const current = React.useRef(target)
  React.useEffect(() => {
    const from = current.current
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = Math.min((now - start) / ms, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      current.current = from + (target - from) * eased
      setValue(current.current)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return value
}

function GaugeArt({
  value,
  liveLabel,
  livePercent,
}: {
  value: number
  liveLabel: string
  livePercent?: number
}) {
  const shown = useTween(value)
  const span = 180 / GAUGE.segments
  const fade = 'linear-gradient(to bottom, #000 62%, transparent 98%)'
  const shades = [
    mix(62, '#052e16'),
    mix(80, '#052e16'),
    'var(--bf-accent)',
    mix(82, '#fff'),
    mix(62, '#fff'),
  ]
  const displayPercent =
    typeof livePercent === 'number' ? livePercent.toFixed(1) : (shown * 100).toFixed(1)

  return (
    <div className="absolute inset-0">
      <div className="absolute start-5 top-4 flex items-center gap-2 text-[13px] font-medium text-foreground/80">
        <Activity className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span>{liveLabel}</span>
      </div>
      <div
        className="absolute end-5 top-4 rounded-full px-2.5 py-0.5 text-[12px] font-semibold tabular-nums"
        style={{ color: mix(75, 'currentColor'), background: mix(14, 'transparent') }}
      >
        {displayPercent}%
      </div>

      <div
        className="absolute inset-x-0 bottom-0 flex justify-center"
        style={{ maskImage: fade, WebkitMaskImage: fade }}
      >
        <svg viewBox="0 0 260 150" className="w-[290px] max-w-[94%] text-foreground" aria-hidden="true">
          {shades.map((color, i) => {
            const a0 = 180 + i * span + 1.2
            const a1 = 180 + (i + 1) * span - 1.2
            const [x0, y0] = gaugePoint(a0, GAUGE.r)
            const [x1, y1] = gaugePoint(a1, GAUGE.r)
            const lit = value * GAUGE.segments > i + 0.15
            return (
              <path
                key={i}
                d={`M${x0} ${y0} A${GAUGE.r} ${GAUGE.r} 0 0 1 ${x1} ${y1}`}
                fill="none"
                strokeWidth="30"
                style={{
                  stroke: color,
                  opacity: lit ? 1 : 0.26,
                  transition: 'opacity .7s ease',
                }}
              />
            )
          })}

          <path
            d={`M${GAUGE.cx - 70} ${GAUGE.cy} A70 70 0 0 1 ${GAUGE.cx + 70} ${GAUGE.cy} Z`}
            className="fill-muted stroke-border"
            strokeWidth="1"
          />
          {Array.from({ length: 13 }, (_, i) => {
            const [x0, y0] = gaugePoint(180 + i * 15, 62)
            const [x1, y1] = gaugePoint(180 + i * 15, i % 3 === 0 ? 54 : 58)
            return (
              <line
                key={i}
                x1={x0}
                y1={y0}
                x2={x1}
                y2={y1}
                stroke="currentColor"
                strokeOpacity={i % 3 === 0 ? 0.35 : 0.18}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            )
          })}
          <path
            d={`M${GAUGE.cx - 36} ${GAUGE.cy} A36 36 0 0 1 ${GAUGE.cx + 36} ${GAUGE.cy} Z`}
            className="fill-card stroke-border"
            strokeWidth="1"
          />

          <g transform={`translate(${GAUGE.cx} ${GAUGE.cy})`}>
            <g
              style={{
                transform: `rotate(${-90 + value * 180}deg)`,
                transition: 'transform 1.25s cubic-bezier(.3,1.5,.5,1)',
                filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.28))',
              }}
            >
              <path d="M-4.5 0 L-1 -84 Q0 -87 1 -84 L4.5 0 Z" fill="currentColor" fillOpacity=".88" />
            </g>
            <circle r="9" className="fill-card" stroke="currentColor" strokeOpacity=".8" strokeWidth="3" />
          </g>
        </svg>
      </div>
    </div>
  )
}

/* ---------------------------------- 3 · one-click ESG report ---------------------------------- */

function ActionArt({ label }: { label: string }) {
  const loop = '4.4s'
  return (
    <div className="absolute inset-0 flex items-center justify-center" dir="ltr">
      <span
        data-bf-anim
        className="absolute h-9 w-48 translate-y-7 rounded-[100%] blur-xl"
        style={{ background: mix(48, 'transparent'), animation: 'bf-breathe 4.4s ease-in-out infinite' }}
      />
      <div className="relative">
        <span
          data-bf-anim
          className="absolute inset-0 rounded-full"
          style={{ border: '2px solid var(--bf-accent)', animation: `bf-ripple ${loop} ease-out infinite` }}
        />
        <div
          data-bf-anim
          className="relative inline-flex select-none items-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-semibold text-white whitespace-nowrap"
          style={{
            background: `linear-gradient(180deg, ${mix(86, '#fff')}, ${mix(90, '#000')})`,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,.45), inset 0 -1px 0 rgba(0,0,0,.12), 0 10px 22px -8px ${mix(85, 'transparent')}`,
            textShadow: '0 1px 1px rgba(0,0,0,.18)',
            animation: `bf-press ${loop} ease-in-out infinite`,
          }}
        >
          <FileBarChart className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </div>
        <MousePointer
          data-bf-anim
          className="absolute left-1/2 top-1/2 h-6 w-6 fill-foreground text-background"
          style={{
            animation: `bf-cursor ${loop} cubic-bezier(.5,0,.2,1) infinite`,
            filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.3))',
            transformOrigin: '2px 2px',
          }}
          aria-hidden="true"
        />
      </div>
    </div>
  )
}

/* ------------------------------------ 4 · avoided carbon & impact box ------------------------------------ */

const COIN_POSITIONS: Array<{ x: number; y: number; size: number; r: number; d: number }> = [
  { x: -136, y: -86, size: 42, r: -10, d: 4.6 },
  { x: -84, y: -138, size: 36, r: 8, d: 5.4 },
  { x: -24, y: -124, size: 48, r: -4, d: 5 },
  { x: 38, y: -152, size: 40, r: 10, d: 4.2 },
  { x: 90, y: -120, size: 42, r: -8, d: 5.8 },
  { x: 140, y: -96, size: 38, r: 12, d: 4.9 },
]

function AssetsArt({
  seen,
  font,
  badges,
}: {
  seen: boolean
  font: string
  badges: Array<{ glyph: string; color: string }>
}) {
  const shadeId = React.useId()
  const fade = 'linear-gradient(to bottom, #000 70%, transparent 100%)'
  return (
    <div className="absolute inset-0" style={{ maskImage: fade, WebkitMaskImage: fade }} dir="ltr">
      <div
        data-bf-anim
        className="absolute inset-0"
        style={{ animation: 'bf-breathe 6s ease-in-out infinite', transformOrigin: '50% 100%' }}
      >
        <span
          className="absolute bottom-0 left-1/2 h-[420px] w-[420px] -translate-x-1/2 translate-y-1/2 rounded-full"
          style={{ background: mix(20, 'transparent') }}
        />
        <span
          className="absolute bottom-0 left-1/2 h-[330px] w-[330px] -translate-x-1/2 translate-y-1/2 rounded-full"
          style={{ background: mix(26, 'transparent') }}
        />
        <span className="absolute bottom-0 left-1/2 h-[236px] w-[236px] -translate-x-1/2 translate-y-1/2 rounded-full bg-card" />
      </div>

      <div className="absolute bottom-0 left-1/2 z-10">
        {COIN_POSITIONS.map((pos, i) => {
          const badge = badges[i] ?? DEFAULT_ASSET_BADGES[i]
          const color = badge.color === 'accent' ? 'var(--bf-accent)' : badge.color
          const fontSize = badge.glyph.length >= 4 ? pos.size * 0.25 : badge.glyph.length === 3 ? pos.size * 0.3 : pos.size * 0.38
          return (
            <div
              key={i}
              data-bf-enter
              className="absolute"
              style={{
                left: pos.x - pos.size / 2,
                top: pos.y - pos.size / 2,
                width: pos.size,
                height: pos.size,
                opacity: seen ? 1 : 0,
                transform: seen
                  ? 'translate(0, 0) scale(1)'
                  : `translate(${-pos.x * 0.8}px, ${-pos.y - 10}px) scale(.25)`,
                transition: `transform .95s cubic-bezier(.3,1.45,.5,1) ${0.35 + i * 0.09}s, opacity .4s ease ${0.35 + i * 0.09}s`,
              }}
            >
              <div
                data-bf-anim
                className="flex h-full w-full items-center justify-center rounded-full font-bold text-white ring-[3px] ring-card tabular-nums"
                style={{
                  ['--bf-r' as string]: `${pos.r}deg`,
                  fontFamily: font,
                  fontSize,
                  background: `radial-gradient(circle at 32% 26%, color-mix(in srgb, ${color} 70%, #fff), ${color} 58%, color-mix(in srgb, ${color} 78%, #000))`,
                  boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,.28), 0 8px 16px -6px rgba(0,0,0,.35)',
                  animation: `bf-float ${pos.d}s ease-in-out ${-i * 0.7}s infinite`,
                }}
              >
                {badge.glyph}
              </div>
            </div>
          )
        })}
      </div>

      <svg
        viewBox="0 0 240 132"
        className="absolute bottom-[-22px] left-1/2 z-20 w-[236px] -translate-x-1/2 text-foreground"
        stroke="currentColor"
        strokeOpacity=".14"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity=".015" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".1" />
          </linearGradient>
        </defs>
        <path d="M52 30h136l10 18H42z" className="fill-card" />
        <path d="M52 30h136l10 18H42z" fill="#000" fillOpacity=".14" />
        <path d="M42 48 16 40l12-20 24 10z" className="fill-card" />
        <path d="M42 48 16 40l12-20 24 10z" fill="currentColor" fillOpacity=".04" />
        <path d="M198 48l28-14-14-20-24 16z" className="fill-card" />
        <path d="M198 48l28-14-14-20-24 16z" fill="currentColor" fillOpacity=".03" />
        <rect x="42" y="48" width="156" height="86" className="fill-card" />
        <rect x="42" y="48" width="156" height="86" fill={`url(#${shadeId})`} />
      </svg>
    </div>
  )
}

/* ------------------------------------ 5 · Hedera data flow ------------------------------------ */

const FLOW: Array<{ chip?: { x: number; y: number; w: number; color: string }; d: string; dot: [number, number] }> = [
  {
    chip: { x: 16, y: 46, w: 112, color: '#f59e0b' },
    d: 'M128 58H152Q162 58 162 68V84Q162 94 172 94H196',
    dot: [128, 58],
  },
  {
    chip: { x: 326, y: 24, w: 112, color: '#0ea5e9' },
    d: 'M326 36H302Q292 36 292 46V78Q292 88 282 88H264',
    dot: [326, 36],
  },
  {
    chip: { x: 334, y: 96, w: 114, color: '#16a34a' },
    d: 'M334 108H264',
    dot: [334, 108],
  },
  {
    chip: { x: 320, y: 160, w: 116, color: '#6366f1' },
    d: 'M320 172H302Q292 172 292 162V138Q292 128 282 128H264',
    dot: [320, 172],
  },
  {
    chip: { x: 18, y: 150, w: 108, color: '#14b8a6' },
    d: 'M126 162H152Q162 162 162 152V132Q162 122 172 122H196',
    dot: [126, 162],
  },
  { d: 'M152 20H220Q230 20 230 30V74', dot: [152, 20] },
  { d: 'M76 108H196', dot: [76, 108] },
]

function FlowArt({ labels, logo }: { labels: string[]; logo: React.ReactNode }) {
  const tileId = React.useId()
  return (
    <div className="absolute inset-0 flex items-center justify-center px-3" dir="ltr">
      <svg viewBox="0 0 460 210" className="w-full max-w-[470px] text-foreground" aria-hidden="true">
        <defs>
          <linearGradient id={tileId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: mix(72, '#fff') }} />
            <stop offset=".55" style={{ stopColor: 'var(--bf-accent)' }} />
            <stop offset="1" style={{ stopColor: mix(88, '#000') }} />
          </linearGradient>
        </defs>

        {FLOW.map((item, i) => (
          <g key={i}>
            <path
              d={item.d}
              fill="none"
              stroke="currentColor"
              strokeOpacity=".16"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              data-bf-anim
              d={item.d}
              fill="none"
              pathLength={100}
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="11 100"
              style={{
                stroke: 'var(--bf-accent)',
                animation: `bf-dash ${2.6 + (i % 3) * 0.5}s linear ${-i * 0.55}s infinite`,
              }}
            />
            <circle
              cx={item.dot[0]}
              cy={item.dot[1]}
              r="3"
              className="fill-card"
              stroke="currentColor"
              strokeOpacity=".3"
              strokeWidth="1.5"
            />
          </g>
        ))}

        {FLOW.map((item, i) =>
          item.chip ? (
            <g key={`chip-${i}`}>
              <rect
                x={item.chip.x}
                y={item.chip.y}
                width={item.chip.w}
                height="24"
                rx="12"
                className="fill-card"
              />
              <rect
                x={item.chip.x}
                y={item.chip.y}
                width={item.chip.w}
                height="24"
                rx="12"
                fill={item.chip.color}
                fillOpacity=".16"
              />
              <text
                x={item.chip.x + item.chip.w / 2}
                y={item.chip.y + 12.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="11"
                fontWeight="600"
                style={{ fill: `color-mix(in srgb, ${item.chip.color} 78%, currentColor)` }}
              >
                {labels[i]}
              </text>
            </g>
          ) : null,
        )}

        <rect
          data-bf-anim
          x="184"
          y="62"
          width="92"
          height="92"
          rx="26"
          className="bf-origin"
          style={{ fill: mix(18, 'transparent'), animation: 'bf-halo 3.2s ease-in-out infinite' }}
        />
        <rect x="196" y="74" width="68" height="68" rx="19" fill={`url(#${tileId})`} />
        <rect x="196.5" y="74.5" width="67" height="67" rx="18.5" fill="none" stroke="#fff" strokeOpacity=".4" />
        <foreignObject x="196" y="74" width="68" height="68">
          <div className="flex h-full w-full items-center justify-center">{logo}</div>
        </foreignObject>
      </svg>
    </div>
  )
}

/* -------------------------------------- component -------------------------------------- */

const GAUGE_SEQUENCE = [0.74, 0.58, 0.88, 0.68]

export function BentoFeatures({
  heading = 'منظومة Eco Ledger المتكاملة',
  subheading,
  features,
  accent = '#16a34a',
  logo,
  liveLabel = 'قياس حي',
  livePercent,
  actionLabel = 'تصدير تقرير ESG',
  flowLabels = ['قراءات المحولات', 'عدادات المياه', 'الكربون المتجنب', 'توثيق Hedera', 'بيانات الفضاء'],
  assetBadges = DEFAULT_ASSET_BADGES,
  fontFamily = 'var(--font-cairo), var(--font-tajawal), ui-sans-serif, system-ui, sans-serif',
  onCardAction,
  dir,
  className,
  style,
  ...props
}: BentoFeaturesProps) {
  const ref = React.useRef<HTMLElement>(null)
  const [inView, setInView] = React.useState(false)
  const [seen, setSeen] = React.useState(false)
  const [gauge, setGauge] = React.useState(
    typeof livePercent === 'number' ? Math.max(0.08, Math.min(1, livePercent / 100)) : 0.72,
  )

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting)
        if (entry.isIntersecting) setSeen(true)
      },
      { threshold: 0.12 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    if (!inView) return
    const baseRatio =
      typeof livePercent === 'number' ? Math.max(0.15, Math.min(0.98, livePercent / 100)) : null
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let i = 0
    const first = window.setTimeout(
      () => setGauge(baseRatio ?? GAUGE_SEQUENCE[0]),
      300,
    )
    if (still || baseRatio !== null) return () => window.clearTimeout(first)
    const id = window.setInterval(() => {
      i = (i + 1) % GAUGE_SEQUENCE.length
      setGauge(GAUGE_SEQUENCE[i])
    }, 2700)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [inView, livePercent])

  const copy = { ...DEFAULT_COPY, ...features }
  const mark = logo ?? <DefaultLogo />

  const enter = (index: number): React.HTMLAttributes<HTMLElement> & { 'data-bf-enter': true } => ({
    'data-bf-enter': true,
    style: {
      opacity: seen ? 1 : 0,
      transform: seen ? 'none' : 'translateY(18px)',
      filter: seen ? 'none' : 'blur(6px)',
      transition: `opacity .7s ease ${index * 0.08}s, transform .8s cubic-bezier(.2,.7,.2,1) ${index * 0.08}s, filter .7s ease ${index * 0.08}s`,
    },
  })

  const cards: Array<{ key: BentoFeatureKey; wide: boolean; art: React.ReactNode }> = [
    { key: 'connect', wide: false, art: <ConnectArt logo={mark} /> },
    {
      key: 'performance',
      wide: false,
      art: <GaugeArt value={gauge} liveLabel={liveLabel} livePercent={livePercent} />,
    },
    { key: 'action', wide: false, art: <ActionArt label={actionLabel} /> },
    {
      key: 'assets',
      wide: true,
      art: <AssetsArt seen={seen} font={fontFamily} badges={assetBadges} />,
    },
    { key: 'flow', wide: true, art: <FlowArt labels={flowLabels} logo={mark} /> },
  ]

  return (
    <section
      ref={ref}
      dir={dir}
      data-inview={inView}
      className={cn('bf-root relative w-full text-foreground', className)}
      style={{ ['--bf-accent' as string]: accent, ...style }}
      {...props}
    >
      <style>{STYLES}</style>
      <div className="rounded-[2rem] border border-border/80 bg-muted/45 shadow-[inset_0_1px_0_rgba(255,255,255,.06)] p-4 sm:p-6">
        <div {...enter(0)} className="text-center max-w-2xl mx-auto mb-6">
          <h2
            className="text-balance text-xl sm:text-2xl font-bold leading-snug tracking-tight"
            style={{ fontFamily }}
          >
            {heading}
          </h2>
          {subheading && (
            <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{subheading}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-6 md:gap-4">
          {cards.map((card, i) => {
            const interactive = Boolean(onCardAction)
            return (
              <article
                key={card.key}
                {...enter(i + 1)}
                onClick={interactive ? () => onCardAction?.(card.key) : undefined}
                onKeyDown={
                  interactive
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onCardAction?.(card.key)
                        }
                      }
                    : undefined
                }
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                className={cn(
                  'group relative flex flex-col overflow-hidden rounded-[1.5rem] border border-border bg-card text-card-foreground transition-shadow duration-200',
                  'shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_28px_-18px_rgba(0,0,0,.16)] hover:shadow-[0_1px_2px_rgba(0,0,0,.05),0_20px_40px_-18px_rgba(22,163,74,.22)]',
                  interactive &&
                    'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                  card.wide ? 'md:col-span-3' : 'md:col-span-2',
                )}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/[0.05]"
                  style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.045), transparent 34%)' }}
                />
                <div className={cn('relative w-full overflow-hidden', card.wide ? 'h-[208px]' : 'h-[196px]')}>
                  {card.art}
                </div>
                <div className="relative px-5 pb-5 pt-1">
                  <h3 className="text-[16px] font-semibold leading-snug tracking-tight" style={{ fontFamily }}>
                    {copy[card.key].title}
                  </h3>
                  <p className="mt-1 text-pretty text-xs sm:text-sm leading-relaxed text-muted-foreground">
                    {copy[card.key].description}
                  </p>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default BentoFeatures
