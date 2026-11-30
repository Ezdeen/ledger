'use client'

import { useState } from 'react'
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
} from 'lucide-react'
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

interface NavItem {
  id: Section
  label: string
  labelEn: string
  icon: React.ComponentType<{ className?: string }>
  group: string
}

const NAV_ITEMS: NavItem[] = [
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

  const grouped = NAV_ITEMS
    // Data isolation for project_manager: no access to system-level administration
    // (integrations, user management, settings). They still get everything else —
    // dashboard, projects, data, calculations, attestations, reports —
    // scoped server-side to their own assigned projects.
    .filter((item) => !(user?.role === 'project_manager' && item.group === 'system'))
    // portfolio:read محصورة على org_admin فقط في authorization.ts — نُخفي عنصر التنقل
    // بنفس المنطق بدل الاعتماد على 403 من الخادم فقط.
    .filter((item) => !(item.id === 'portfolio' && user?.role !== 'org_admin'))
    .reduce(
      (acc, item) => {
        if (!acc[item.group]) acc[item.group] = []
        acc[item.group].push(item)
        return acc
      },
      {} as Record<string, NavItem[]>,
    )

  const handleNav = (s: Section) => {
    onNavigate(s)
    setMobileOpen(false)
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          "fixed top-4 z-50 md:hidden bg-background/80 backdrop-blur-md shadow-minimal h-10 w-10 rounded-xl border border-border/60",
          locale === 'ar' ? 'right-4' : 'left-4'
        )}
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-xs z-40 md:hidden transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed md:sticky top-0 z-40 h-screen w-72 shrink-0',
          'bg-background/80 dark:bg-card/60 backdrop-blur-xl',
          locale === 'ar' ? 'right-0 border-l border-border/60 border-dashed' : 'left-0 border-r border-border/60 border-dashed',
          'flex flex-col transition-all duration-300',
          locale === 'ar'
            ? (mobileOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0')
            : (mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'),
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-border/50 border-dashed">
          <div className="relative flex items-center justify-center h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 shadow-minimal-card shrink-0 p-1.5">
            <img src="/logo.svg" alt="شعار المنصة" className="h-full w-full object-contain brightness-0 invert" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-cairo text-base font-extrabold leading-tight tracking-tight truncate">{appCopy[locale].appName}</h1>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                dMRV
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 mt-0.5">
              <p className="text-xs text-muted-foreground truncate font-medium">Eco Ledger ESG</p>
              <button
                type="button"
                onClick={() => onLocaleChange(locale === 'ar' ? 'en' : 'ar')}
                className="rounded-full border border-border/60 bg-muted/30 px-2 py-0.5 text-[10px] font-bold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="تغيير اللغة / Change Language"
              >
                {locale === 'ar' ? 'EN' : 'عربي'}
              </button>
            </div>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-6 scrollbar-thin">
          {Object.entries(grouped).map(([group, items]) => (
            <div key={group} className="space-y-1">
              <p className="px-3 mb-2 text-[11px] font-bold text-muted-foreground/60 uppercase tracking-wider">
                {GROUP_LABELS[group][locale]}
              </p>
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon
                  const active = current === item.id
                  const label = locale === 'ar' ? item.label : item.labelEn
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNav(item.id)}
                      className={cn(
                        'w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-200 group',
                        active
                          ? 'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold shadow-xs'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium',
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110',
                          active ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground group-hover:text-foreground',
                        )}
                      />
                      <span className="flex-1 text-start truncate">{label}</span>
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Card at Bottom */}
        <div className="p-3.5 border-t border-border/50 border-dashed">
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-muted/40 hover:bg-muted/70 border border-border/50 transition-all duration-200 shadow-xs">
            <div className="relative shrink-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold text-sm shadow-xs">
                {(user?.nameAr || user?.name || user?.email || '؟').charAt(0).toUpperCase()}
              </div>
              <span className="absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">
                {locale === 'ar'
                  ? user?.nameAr || user?.name || appCopy.ar.userLabel
                  : user?.name || user?.nameAr || appCopy.en.userLabel}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">{user?.email || ''}</p>
            </div>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              title={appCopy[locale].logout}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
