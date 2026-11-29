export const locales = ['ar', 'en'] as const

export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = 'ar'

export const appCopy = {
  ar: {
    appName: 'منصة dMRV للمشاريع الصغيرة والمتوسطة',
    appNameLong: 'منصة dMRV ',
    loading: 'جاري التحقق من الجلسة...',
    search: 'بحث...',
    language: 'اللغة',
    logout: 'تسجيل الخروج',
    logoutSuccess: 'تم تسجيل الخروج بنجاح',
    logoutError: 'فشل تسجيل الخروج',
    lastUpdated: 'آخر تحديث:',
    user: 'المستخدم:',
    userLabel: 'مستخدم',
    dataEntry: 'مدخل بيانات',
    createProject: 'إنشاء مشروع جديد',
    dataEntryDescription: 'صلاحية حسابك تقتصر على إدخال بيانات مشروع جديد فقط. لا يمكنك الوصول إلى أقسام أخرى بالمنصة.',
    projectCreated: 'تم إنشاء المشروع بنجاح',
    platformDescription: 'منصة dMRV للمنشآت الصغيرة والمتوسطة',
    accessDenied: 'هذا القسم متاح فقط لمدير المؤسسة',
  },
  en: {
    appName: 'dMRV Platform',
    appNameLong: ' dMRV Platform',
    loading: 'Checking session...',
    search: 'Search...',
    language: 'Language',
    logout: 'Log out',
    logoutSuccess: 'Logged out successfully',
    logoutError: 'Could not log out',
    lastUpdated: 'Last updated:',
    user: 'User:',
    userLabel: 'User',
    dataEntry: 'Data entry',
    createProject: 'Create a new project',
    dataEntryDescription: 'Your account can only enter data for a new project. You cannot access other platform sections.',
    projectCreated: 'Project created successfully',
    platformDescription: 'dMRV platform for SMEs',
    accessDenied: 'This section is only available to the organization administrator',
  },
} as const

export const loginCopy = {
  ar: {
    platformDescription: 'منصة dMRV للمنشآت الصغيرة والمتوسطة',
    logoAlt: 'شعار المنصة',
    headline: 'قِس أثر منشأتك البيئي',
    headlineHighlight: 'وافتح باب التمويل الأخضر',
    description: 'منصة SaaS متعددة المؤسسات تساعد المنشآت الصغيرة والمتوسطة على قياس أثرها البيئي وإصدار تقارير استدامة ESG موثوقة، بدعم توثيق Hedera وحسابات الكربون المتجنب وفق GHG Protocol.',
    verifiedData: 'بيانات موثّقة',
    realTimeMeasurement: 'قياس بيئي في الوقت الفعلي',
    avoidedCarbon: 'كربون متجنب',
    ghgProtocol: 'وفق بروتوكول GHG',
    hederaAttestation: 'توثيق Hedera',
    immutableRecord: 'سجل غير قابل للتعديل',
    login: 'تسجيل الدخول',
    loginDescription: 'سجّل دخولك للوصول إلى لوحة القيادة',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    required: 'هذا الحقل مطلوب',
    forgotPassword: 'نسيت كلمة المرور؟',
    forgotPasswordMessage: 'تواصل مع مدير النظام لإعادة تعيين كلمة المرور',
    hidePassword: 'إخفاء كلمة المرور',
    showPassword: 'إظهار كلمة المرور',
    loggingIn: 'جاري تسجيل الدخول...',
    enterCredentials: 'يرجى إدخال البريد الإلكتروني وكلمة المرور',
    loginFailed: 'فشل تسجيل الدخول',
    connectionError: 'حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى',
    loginSuccess: 'أهلاً {name}! تم تسجيل الدخول بنجاح',
    demoAccounts: 'حسابات تجريبية',
    demoHint: 'اضغط على حساب لتعبئة البيانات تلقائياً',
    organizationAdmin: 'مدير المؤسسة',
    projectManager: 'مدير المشروع',
  },
  en: {
    platformDescription: 'dMRV platform for SMEs',
    logoAlt: 'Platform logo',
    headline: 'Measure your organization’s environmental impact',
    headlineHighlight: 'and unlock green financing',
    description: 'A multi-tenant SaaS platform that helps SMEs measure environmental impact and issue trusted ESG sustainability reports, supported by Hedera attestation and avoided-carbon calculations under the GHG Protocol.',
    verifiedData: 'Verified data',
    realTimeMeasurement: 'Real-time environmental measurement',
    avoidedCarbon: 'Avoided carbon',
    ghgProtocol: 'Based on the GHG Protocol',
    hederaAttestation: 'Hedera attestation',
    immutableRecord: 'Immutable record',
    login: 'Sign in',
    loginDescription: 'Sign in to access the command center',
    email: 'Email address',
    password: 'Password',
    required: 'This field is required',
    forgotPassword: 'Forgot your password?',
    forgotPasswordMessage: 'Contact your system administrator to reset your password',
    hidePassword: 'Hide password',
    showPassword: 'Show password',
    loggingIn: 'Signing in...',
    enterCredentials: 'Enter your email address and password',
    loginFailed: 'Sign-in failed',
    connectionError: 'A connection error occurred. Please try again.',
    loginSuccess: 'Welcome, {name}! You have signed in successfully.',
    demoAccounts: 'Demo accounts',
    demoHint: 'Select an account to fill the credentials automatically',
    organizationAdmin: 'Organization administrator',
    projectManager: 'Project manager',
  },
} as const

// ───────────────────────── Locale helpers (shared by client + server) ─────────────────────────

/** Cookie that carries the chosen language so the server (layout, API routes, PDFs) can read it. */
export const LOCALE_COOKIE = 'eco-locale'

export function isLocale(value: unknown): value is Locale {
  return value === 'ar' || value === 'en'
}

export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : defaultLocale
}

export function dirOf(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr'
}

/** Pick the string for the active locale: `pick(locale, 'مرحبا', 'Hello')`. */
export function pick<T>(locale: Locale, ar: T, en: T): T {
  return locale === 'en' ? en : ar
}

/** Locale tag for Intl APIs. Gregorian calendar is forced for Arabic (ar-SA defaults to Umm al-Qura). */
export function intlLocaleOf(locale: Locale): string {
  return locale === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB'
}

/**
 * Resolve the locale of an incoming API request: explicit `?lang=` wins,
 * then the language cookie, then the default.
 */
export function localeFromRequest(request: { url: string; headers: Headers }): Locale {
  const fromQuery = new URL(request.url).searchParams.get('lang')
  if (isLocale(fromQuery)) return fromQuery
  const cookie = request.headers.get('cookie') ?? ''
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=(ar|en)`))
  return match ? (match[1] as Locale) : defaultLocale
}
