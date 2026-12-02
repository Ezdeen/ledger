'use client'

import { useEffect, useRef, useState } from 'react'
import {
  LayoutDashboard,
  FolderKanban,
  Database,
  Calculator,
  ShieldCheck,
  FileBarChart,
  ScrollText,
  Settings,
  Menu,
  X,
  LogOut,
  Users,
  Plug,
  Satellite,
  Leaf,
  ArrowUpRight,
} from 'lucide-react'
import { useAnimate, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { appCopy, type Locale } from '@/lib/i18n'

export type Section =
  | 'dashboard'
  | 'projects'
  | 'baseline'
  | 'energy-performance'
  | 'assets-devices'
  | 'data'
  | 'space-data'
  | 'monitoring'
  | 'calculations'
  | 'attestations'
  | 'reports'
  | 'portfolio'
  | 'impact'
  | 'calculator'
  | 'notifications'
  | 'audit'
  | 'users'
  | 'integrations'
  | 'settings'

export interface NavItem {
  id: Section
  label: string
  labelEn: string
  icon: React.ComponentType<{ className?: string }>
  group: string
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'مركز القيادة', labelEn: 'Command Center', icon: LayoutDashboard, group: 'main' },
  { id: 'projects', label: 'المشاريع والمواقع', labelEn: 'Projects & Sites', icon: FolderKanban, group: 'main' },
  { id: 'baseline', label: 'خط الأساس البيئي', labelEn: 'Environmental Baseline', icon: Leaf, group: 'main' },
  { id: 'data', label: 'مركز البيانات', labelEn: 'Data Center', icon: Database, group: 'data' },
  { id: 'space-data', label: 'البيانات الفضائية', labelEn: 'Space Data', icon: Satellite, group: 'data' },
  { id: 'calculations', label: 'الحسابات (KPI Catalog)', labelEn: 'Calculations', icon: Calculator, group: 'data' },
  { id: 'attestations', label: 'التوثيق', labelEn: 'Attestation', icon: ShieldCheck, group: 'attestation' },
  { id: 'reports', label: 'التقارير', labelEn: 'Reports', icon: FileBarChart, group: 'output' },
  { id: 'calculator', label: 'الحاسبة الاستثمارية', labelEn: 'Calculator', icon: Calculator, group: 'output' },
  { id: 'audit', label: 'سجل التدقيق', labelEn: 'Audit Log', icon: ScrollText, group: 'system' },
  { id: 'users', label: 'إدارة المستخدمين', labelEn: 'User Management', icon: Users, group: 'system' },
  { id: 'integrations', label: 'التكاملات', labelEn: 'Integrations', icon: Plug, group: 'system' },
  { id: 'settings', label: 'الإعدادات', labelEn: 'Settings', icon: Settings, group: 'system' },
]

export function getVisibleNavItems(role?: string | null): NavItem[] {
  return NAV_ITEMS
    // Data isolation for project_manager: no access to system-level administration
    .filter((item) => !(role === 'project_manager' && item.group === 'system'))
    // portfolio:read scoped strictly to org_admin
    .filter((item) => !(item.id === 'portfolio' && role !== 'org_admin'))
}

const GROUP_LABELS: Record<string, Record<Locale, string>> = {
  main: { ar: 'الرئيسية', en: 'Main' },
  data: { ar: 'البيانات والمراقبة', en: 'Data & Monitoring' },
  attestation: { ar: 'التوثيق والتحقق', en: 'Verification' },
  output: { ar: 'المخرجات', en: 'Outputs' },
  system: { ar: 'النظام', en: 'System' },
}

interface SidebarProps {
  current: Section
  onNavigate: (s: Section) => void
  user?: { name?: string; email?: string; role?: string; nameAr?: string } | null
  onLogout?: () => void
  locale: Locale
  onLocaleChange: (next: Locale) => void
}

export function Sidebar({ current, onNavigate, user, onLogout, locale, onLocaleChange }: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const reduce = useReducedMotion()
  const [railScope, animateRail] = useAnimate<HTMLSpanElement>()
  const itemRefs = useRef<Partial<Record<Section, HTMLButtonElement | null>>>({})
  const lastY = useRef<number | null>(null)

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      toast.success(appCopy[locale].logoutSuccess)
      onLogout?.()
    } catch {
      toast.error(appCopy[locale].logoutError)
    } finally {
      setLoggingOut(false)
    }
  }

  const visibleItems = getVisibleNavItems(user?.role)

  const grouped = visibleItems.reduce(
    (acc, item) => {
      if (!acc[item.group]) acc[item.group] = []
      acc[item.group].push(item)
      return acc
    },
    {} as Record<string, NavItem[]>,
  )

  useEffect(() => {
    const el = itemRefs.current[current]
    const rail = railScope.current
    if (!el || !rail) return
    const y = el.offsetTop + (el.offsetHeight - 36) / 2
    if (lastY.current === null || reduce) {
      animateRail(rail, { y, opacity: 1 }, { duration: 0 })
      if (lastY.current === null && !reduce) {
        animateRail(rail, { scaleY: [0, 1] }, { duration: 0.45, ease: [0.22, 1, 0.36, 1] })
      }
    } else {
      animateRail(rail, { y, opacity: 1 }, { duration: 0.38, ease: [0.65, 0, 0.35, 1] })
    }
    lastY.current = y
  }, [current, locale, reduce, animateRail, railScope])

  const handleNav = (s: Section) => {
    onNavigate(s)
    setMobileOpen(false)
  }

  const isRtl = locale === 'ar'

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={mobileOpen ? (isRtl ? 'إغلاق القائمة' : 'Close menu') : (isRtl ? 'فتح القائمة' : 'Open menu')}
        className="fixed top-3.5 start-4 z-50 md:hidden bg-card/90 backdrop-blur h-10 w-10 rounded-full eco-shadow border border-border/60"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/35 backdrop-blur-[2px] z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        aria-label={isRtl ? 'التنقل الرئيسي' : 'Primary navigation'}
        className={cn(
          'fixed md:sticky top-0 md:top-4 start-0 z-40 h-screen md:h-[calc(100vh-2rem)] w-[268px] xl:w-[276px] shrink-0',
          'bg-[var(--fy-shell)] md:rounded-[26px] eco-shadow border-e md:border border-border/50',
          'flex flex-col transition-transform duration-300',
          isRtl
            ? mobileOpen
              ? 'translate-x-0'
              : 'translate-x-full md:translate-x-0'
            : mobileOpen
              ? 'translate-x-0'
              : '-translate-x-full md:translate-x-0',
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-5 pt-5 pb-4">
          <img
            src="/assets/aistudio/logo_3e906c96.jpg"
            alt={isRtl ? 'شعار Eco Ledger' : 'Eco Ledger logo'}
            className="h-11 w-11 rounded-2xl shrink-0 object-contain bg-white p-1 shadow-xs border border-border/50"
          />
          <div className="flex-1 min-w-0">
            <h1 className="font-cairo text-base font-bold leading-tight truncate">{appCopy[locale].appName}</h1>
            <div className="flex items-center justify-between gap-2 mt-0.5">
              <p className="text-xs text-muted-foreground truncate">Eco Ledger</p>
              <button
                type="button"
                onClick={() => onLocaleChange(locale === 'ar' ? 'en' : 'ar')}
                className="rounded-full border border-border/70 bg-card px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground hover:text-foreground hover:bg-[var(--fy-soft)] transition-colors whitespace-nowrap shrink-0"
              >
                {locale === 'ar' ? 'EN' : 'AR'}
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Links with Animated Edge Rail */}
        <nav className="flex-1 overflow-y-auto px-2 py-2">
          <div className="relative space-y-5">
            <span
              ref={railScope}
              aria-hidden="true"
              className="pointer-events-none absolute start-0 top-0 z-10 h-9 w-[5px] origin-center rounded-e-md bg-[var(--fy-700)] opacity-0"
            />
            {Object.entries(grouped).map(([group, items]) => (
              <div key={group}>
                <p className="px-4 mb-2 text-[11px] font-semibold text-muted-foreground/85 tracking-wide">
                  {GROUP_LABELS[group][locale]}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon
                    const active = current === item.id
                    const label = locale === 'ar' ? item.label : item.labelEn
                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          itemRefs.current[item.id] = el
                        }}
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => handleNav(item.id)}
                        className={cn(
                          'relative w-full flex items-center gap-3 ps-4 pe-3 py-2.5 rounded-xl text-sm transition-colors duration-200',
                          'outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'font-semibold text-foreground bg-[var(--fy-soft)]/70'
                            : 'text-muted-foreground hover:text-foreground hover:bg-card/70',
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-[19px] w-[19px] shrink-0 transition-colors',
                            active ? 'text-[var(--fy-mark)]' : 'text-muted-foreground',
                          )}
                        />
                        <span className="flex-1 text-start truncate whitespace-nowrap">{label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Bottom Highlight Card */}
        <div className="px-3.5 pt-2">
          <div className="eco-swirl-card rounded-[20px] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#eef6f1] text-[#071a10]">
                <Leaf className="h-3.5 w-3.5" />
              </span>
              <span className="text-[11px] font-medium text-[#b9d4c3]">dMRV · Hedera</span>
            </div>
            <p className="mt-2.5 text-sm font-semibold leading-snug">
              {isRtl ? 'مشاريع الطاقة والتوثيق' : 'Solar Projects & Ledger'}
            </p>
            <p className="mt-1 text-[11px] text-[#b9d4c3]">
              {isRtl ? 'متابعة الإنتاج وتقارير الاستدامة' : 'Track yield and ESG compliance'}
            </p>
            <button
              type="button"
              onClick={() => handleNav('projects')}
              className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--fy-800)] py-2 px-3 text-xs font-semibold text-[#eef6f1] transition-colors hover:bg-[var(--fy-700)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eef6f1]"
            >
              <span>{isRtl ? 'فتح المشاريع' : 'Open projects'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* User Footer */}
        <div className="p-3.5">
          <div className="flex items-center gap-2.5 p-2.5 rounded-[18px] bg-card/85 border border-border/50">
            <div className="flex h-9 w-9 items-center justify-center rounded-full eco-primary-btn font-semibold text-sm shrink-0">
              {(user?.nameAr || user?.name || user?.email || '؟').charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {locale === 'ar'
                  ? user?.nameAr || user?.name || appCopy.ar.userLabel
                  : user?.name || user?.nameAr || appCopy.en.userLabel}
              </p>
              <p className="text-xs text-muted-foreground truncate">{user?.email || ''}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title={appCopy[locale].logout}
              aria-label={appCopy[locale].logout}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
