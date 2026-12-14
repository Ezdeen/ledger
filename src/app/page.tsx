'use client'

import { useState, useEffect } from 'react'
import { Sidebar, Section } from '@/components/platform/sidebar'
import { Header } from '@/components/platform/header'
import { LoginSection } from '@/components/auth/login-section'
import { DashboardSection } from '@/components/sections/dashboard-section'
import { ProjectsSection } from '@/components/sections/projects-section'
import { BaselineSection } from '@/components/sections/baseline-section'
import { EnergyPerformanceSection } from '@/components/sections/energy-performance-section'
import { AssetsDevicesSection } from '@/components/sections/assets-devices-section'
import { DataCenterSection } from '@/components/sections/data-section'
import { SpaceDataSection } from '@/components/sections/space-data-section'
import { MonitoringSection } from '@/components/sections/monitoring-section'
import { CalculationsSection } from '@/components/sections/calculations-section'
import { AttestationsSection } from '@/components/sections/attestations-section'
import { ReportsSection } from '@/components/sections/reports-section'
import { PortfolioSection } from '@/components/sections/portfolio-section'
import { ImpactSection } from '@/components/sections/impact-section'
import { CalculatorSection } from '@/components/sections/calculator-section'
import { NotificationsSection } from '@/components/sections/notifications-section'
import { AuditSection } from '@/components/sections/audit-section'
import { UserManagementSection } from '@/components/sections/user-management-section'
import { IntegrationsSection } from '@/components/sections/integrations-section'
import { SettingsSection } from '@/components/sections/settings-section'
import { DataEntryHome } from '@/components/platform/data-entry-home'
import { Loader2, Shield } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { appCopy, type Locale } from '@/lib/i18n'
import { useLocale } from '@/components/providers/locale-provider'

const SECTION_META: Record<Section, { title: Record<Locale, string>; subtitle: Record<Locale, string> }> = {
  dashboard: { title: { ar: 'مركز القيادة', en: 'Command Center' }, subtitle: { ar: 'نظرة شاملة على أداء محفظة المشاريع الشمسية', en: 'Overview of solar portfolio performance' } },
  projects: { title: { ar: 'المشاريع والمواقع', en: 'Projects & Sites' }, subtitle: { ar: 'إدارة المشاريع الشمسية عبر دورة حياتها الكاملة', en: 'Manage solar projects across their full lifecycle' } },
  baseline: { title: { ar: 'خط الأساس البيئي', en: 'Environmental Baseline' }, subtitle: { ar: 'احتساب الأثر البيئي قبل اعتماد الحل الأخضر (Before State) من بيانات تاريخية - dMRV', en: 'Calculate the pre-transition (Before State) environmental impact from historical data - dMRV' } },
  'energy-performance': { title: { ar: 'الطاقة الكهربائية', en: 'Energy Performance' }, subtitle: { ar: 'مؤشرات الأداء التشغيلي - Energy Performance', en: 'Operational performance indicators' } },
  'assets-devices': { title: { ar: 'الأصول والأجهزة', en: 'Assets & Devices' }, subtitle: { ar: 'المصفوفات الشمسية والإنفرترات والأجهزة في قسم موحد', en: 'Solar arrays, inverters, and devices in one section' } },
  data: { title: { ar: 'مركز البيانات', en: 'Data Center' }, subtitle: { ar: 'القراءات الخام والمطبّعة مع جودة وتدقيق', en: 'Raw and processed readings with quality control and auditing' } },
  'space-data': { title: { ar: 'البيانات الفضائية', en: 'Space Data' }, subtitle: { ar: 'بيانات الاستشعار عن بعد من NASA POWER وGoogle Earth Engine وCAMS حسب إحداثيات كل مشروع', en: 'Remote sensing data from NASA POWER, Google Earth Engine, and CAMS by project coordinates' } },
  monitoring: { title: { ar: 'مركز المراقبة', en: 'Monitoring' }, subtitle: { ar: 'الحوادث والتنبيهات وصحة النظام', en: 'Incidents, alerts, and system health' } },
  calculations: { title: { ar: 'الحسابات (KPI Catalog)', en: 'Calculations' }, subtitle: { ar: 'Environmental KPI Catalog - جميع المؤشرات البيئية بشكل موحد', en: 'Environmental KPI Catalog across all metrics' } },
  attestations: { title: { ar: 'التوثيق والمطابقة', en: 'Attestation' }, subtitle: { ar: 'توثيق حزم البيانات على شبكة Hedera', en: 'Document data bundles on Hedera network' } },
  reports: { title: { ar: 'التقارير', en: 'Reports' }, subtitle: { ar: 'تقارير معتمدة قابلة للتحميل بصيغ متعددة مع رسوم بيانية', en: 'Approved reports available in multiple formats with charts' } },
  portfolio: { title: { ar: 'محفظة التمويل الأخضر', en: 'Green Finance Portfolio' }, subtitle: { ar: 'إفصاح على مستوى المحفظة الكاملة — سعة ممولة، انبعاثات مُتجنَّبة بنصيب الممول، ونسب التحقق الفضائي والدفتري', en: 'Portfolio-level disclosure for financed capacity, avoided emissions, and verification metrics' } },
  impact: { title: { ar: 'سجل وحدات الأثر', en: 'Impact Ledger' }, subtitle: { ar: 'حسابات وأرصدة وحركات غير قابلة للتعديل', en: 'Immutable impact calculations, balances, and movements' } },
  calculator: { title: { ar: 'الحاسبة الاستثمارية', en: 'Investment Calculator' }, subtitle: { ar: 'NPV, IRR, Payback, LCOE مع سيناريوهات وتحليل حساسية', en: 'NPV, IRR, Payback, and LCOE with sensitivity scenarios' } },
  notifications: { title: { ar: 'الإشعارات', en: 'Notifications' }, subtitle: { ar: 'مركز الإشعارات والأحداث المهمة', en: 'Important alerts and event center' } },
  audit: { title: { ar: 'سجل التدقيق', en: 'Audit Log' }, subtitle: { ar: 'سجل append-only لكل الإجراءات الحساسة', en: 'Append-only log of sensitive actions' } },
  users: { title: { ar: 'إدارة المستخدمين', en: 'User Management' }, subtitle: { ar: 'إضافة وإزالة الأعضاء وتغيير الأدوار', en: 'Add members, remove users, and manage roles' } },
  integrations: { title: { ar: 'التكاملات', en: 'Integrations' }, subtitle: { ar: 'إدارة حالة الربط مع الخدمات الخارجية ومصادر البيانات', en: 'Manage external services and data integrations' } },
  settings: { title: { ar: 'الإدارة والإعدادات', en: 'Administration & Settings' }, subtitle: { ar: 'المؤسسة والأعضاء والأدوار والأمن والتكاملات', en: 'Organization, users, roles, security, and integrations' } },
}

export default function Home() {
  const [section, setSection] = useState<Section>('dashboard')
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  const [user, setUser] = useState<any | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const { locale, setLocale, intl } = useLocale()

  // Check auth on mount
  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return
        setUser(d.user || null)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Fetch quick stats when user is logged in
  useEffect(() => {
    if (!user) return
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled && typeof window !== 'undefined') {
        setLastUpdatedAt(new Date())
      }
    })

    return () => {
      cancelled = true
    }
  }, [section, user])

  const handleLoginSuccess = (loggedInUser: any) => {
    setUser(loggedInUser)
    setSection('dashboard')
  }

  const handleLogout = () => {
    setUser(null)
  }

  // Loading state
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <div className="rounded-2xl bg-white px-5 py-3 shadow-lg border border-border/40">
          <img
            src="/assets/brand/eco-ledger-logo.png"
            alt={locale === 'ar' ? 'شعار Eco Ledger' : 'Eco Ledger logo'}
            className="h-9 w-auto object-contain"
          />
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{appCopy[locale].loading}</span>
        </div>
      </div>
    )
  }

  // Not authenticated → show login
  if (!user) {
    return <LoginSection onLoginSuccess={handleLoginSuccess} locale={locale} onLocaleChange={setLocale} />
  }

  // data_entry role: dedicated minimal screen, no sidebar, no access to any other section —
  // enforced here at the UI level and separately (more importantly) at the API level via
  // the 'project:create'-only permission set for this role.
  if (user.role === 'data_entry') {
    return <DataEntryHome user={user} onLogout={handleLogout} locale={locale} onLocaleChange={setLocale} />
  }

  const meta = SECTION_META[section] ?? SECTION_META.dashboard
  const title = meta.title[locale] ?? meta.title.ar
  const subtitle = meta.subtitle[locale] ?? meta.subtitle.ar

  const handleRefresh = () => {
    setRefreshTick((n) => n + 1)
    setLastUpdatedAt(new Date())
  }

  return (
    <div className="flex min-h-screen bg-background md:p-3 lg:p-4 md:gap-3 lg:gap-4 eco-motion-safe">
      <Sidebar
        current={section}
        onNavigate={setSection}
        user={user}
        onLogout={handleLogout}
        locale={locale}
        onLocaleChange={setLocale}
      />

      <div className="flex-1 flex flex-col min-w-0 gap-3 lg:gap-4">
        <Header
          title={title}
          subtitle={subtitle}
          lastUpdated={lastUpdatedAt ? lastUpdatedAt.toLocaleString(intl, { timeZone: 'Asia/Riyadh' }) : ''}
          onRefresh={handleRefresh}
          onNavigate={setSection}
          userRole={user?.role}
          locale={locale}
          onLocaleChange={setLocale}
        />

        <main key={refreshTick} className="flex-1 p-3.5 md:p-2 overflow-x-hidden">
          {section === 'dashboard' && <DashboardSection onNavigate={setSection} />}
          {section === 'projects' && <ProjectsSection />}
          {section === 'baseline' && <BaselineSection />}
          {section === 'energy-performance' && <EnergyPerformanceSection />}
          {section === 'assets-devices' && <AssetsDevicesSection />}
          {section === 'data' && <DataCenterSection />}
          {section === 'space-data' && <SpaceDataSection />}
          {section === 'monitoring' && <MonitoringSection />}
          {section === 'calculations' && <CalculationsSection />}
          {section === 'attestations' && <AttestationsSection />}
          {section === 'reports' && <ReportsSection />}
          {section === 'portfolio' && <PortfolioSection />}
          {section === 'impact' && <ImpactSection />}
          {section === 'calculator' && <CalculatorSection />}
          {section === 'notifications' && <NotificationsSection />}
          {section === 'audit' && <AuditSection />}
          {section === 'users' && user?.role === 'org_admin' && <UserManagementSection />}
          {section === 'users' && user?.role !== 'org_admin' && (
            <Card className="rounded-[20px] border-border/50 eco-shadow">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <Shield className="h-12 w-12 text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">{appCopy[locale].accessDenied}</p>
              </CardContent>
            </Card>
          )}
          {section === 'integrations' && <IntegrationsSection />}
          {section === 'settings' && <SettingsSection />}
        </main>

        <footer className="mt-auto rounded-none md:rounded-[20px] border-t md:border border-border/50 bg-[var(--fy-shell)] py-3.5 px-5 eco-shadow">
          <div className="flex flex-col md:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>© 2026 Eco Ledger</span>
              <span>·</span>
              <span>{appCopy[locale].platformDescription}</span>
            </div>
            <div className="flex items-center gap-3">
              <span>{appCopy[locale].user} {user?.name || user?.email}</span>
              <span>·</span>
              <span>GHG Protocol Scope 2</span>
              <span>·</span>
              <span>Hedera Testnet</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
