// Display-time localization for space-data sync errors.
//
// Sync runs write their errors (in Arabic) into SpaceDataSyncRun.errorSummary, often from a cron
// job with no user language. We keep the stored text as is and translate known messages when an
// API response is built. Unknown messages (e.g. raw upstream errors) are returned unchanged.

import type { Locale } from '@/lib/i18n'

const EXACT_EN: Record<string, string> = {
  'تعذّر قراءة مفتاح Service Account المخزّن (JSON غير صالح)': 'Could not read the stored Service Account key (invalid JSON)',
  'البريد الإلكتروني المسجَّل في soda-pro.com غير مُدخَل': 'The email registered on soda-pro.com has not been entered',
  'تعذّر قراءة إعدادات CAMS المخزّنة': 'Could not read the stored CAMS settings',
  'Client ID غير مُدخَل': 'Client ID has not been entered',
  'تعذّر قراءة إعدادات CDSE المخزّنة': 'Could not read the stored CDSE settings',
  'لم يتم إرجاع بيانات صالحة': 'No valid data was returned',
  'لم يتم إرجاع أي مؤشرات (قد تكون كل المجموعات بلا تغطية سحابية صافية ضمن النافذة الزمنية)':
    'No indicators were returned (all collections may lack clear-sky coverage within the time window)',
  'لم يتم إرجاع أي مؤشرات (قد تكون كل المشاهد ضمن النافذة الزمنية مغطاة بالسحاب بالكامل)':
    'No indicators were returned (all scenes within the time window may be fully cloud-covered)',
  'خطأ غير معروف': 'Unknown error',
  'خطأ غير معروف أثناء تشغيل مقارنة الأرض-الفضاء التلقائية': 'Unknown error while running the automatic ground-vs-space comparison',
  'حدث خطأ أثناء مزامنة البيانات الفضائية': 'An error occurred while syncing the space data',
  'حدث خطأ أثناء جلب البيانات': 'An error occurred while fetching the data',
  'تعذر تحميل لقطات الطقس': 'Could not load the weather snapshots',
}

const PREFIX_EN: Array<[string, string]> = [
  ['فشل الحصول على access token من CDSE:', 'Failed to obtain an access token from CDSE:'],
]

export function localizeSyncError(text: string | null | undefined, lang: Locale): string {
  if (!text) return ''
  if (lang !== 'en') return text
  if (EXACT_EN[text]) return EXACT_EN[text]
  for (const [ar, en] of PREFIX_EN) if (text.startsWith(ar)) return en + text.slice(ar.length)
  return text
}
