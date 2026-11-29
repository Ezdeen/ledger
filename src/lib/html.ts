// أدوات تعقيم المخرجات: تهريب HTML، وأسماء ملفات آمنة، وترويسات Content-Disposition.
//
// لماذا هذا الملف؟ قوالب التقارير تُبنى كنصوص HTML ثم تُحوَّل إلى PDF داخل Chromium.
// أي حقل يُدخله المستخدم (اسم المشروع، المدينة، الممول، الملاحظات...) كان يُحقن بلا تهريب،
// كما كان رمز المشروع يدخل في مسار الملف المؤقت وفي ترويسة التنزيل.

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** يهرّب الأحرف الخاصة بـ HTML. يقبل أي قيمة (null/undefined تصبح نصاً فارغاً). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c])
}

function walk(value: unknown, skipKeys: readonly string[], isTop: boolean): unknown {
  if (typeof value === 'string') return escapeHtml(value)
  if (Array.isArray(value)) return value.map((item) => walk(item, skipKeys, false))
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value)
    // نترك الكائنات غير العادية كما هي (Date, Decimal, Buffer...) لأنها ليست نصوصاً.
    if (proto !== Object.prototype && proto !== null) return value
    const out: Record<string, unknown> = {}
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      out[key] = isTop && skipKeys.includes(key) ? inner : walk(inner, skipKeys, false)
    }
    return out
  }
  return value
}

/**
 * يعيد نسخة من الكائن تكون فيها كل القيم النصية (على أي عمق) مُهرَّبة لـ HTML.
 * `skipKeys`: مفاتيح من المستوى الأعلى فقط تُترك كما هي، لأن الكود الذي يستهلكها
 * يهرّب بنفسه (تفادياً للتهريب المزدوج).
 */
export function escapeDeep<T>(value: T, skipKeys: readonly string[] = []): T {
  return walk(value, skipKeys, true) as T
}

/**
 * يحوّل أي نص إلى اسم ملف آمن: أحرف لاتينية وأرقام و . _ - فقط.
 * لا يمكن أن ينتج عنه فاصل مسار أو ".." أو علامة اقتباس أو سطر جديد.
 */
export function safeFileName(input: unknown, fallback = 'report', maxLength = 80): string {
  const cleaned = String(input ?? '')
    .normalize('NFKC')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, maxLength)
    .replace(/[._-]+$/g, '')
  return cleaned || fallback
}

/** ترويسة Content-Disposition آمنة لتنزيل ملف. */
export function attachmentHeader(baseName: unknown, extension: string): string {
  return `attachment; filename="${safeFileName(baseName)}.${safeFileName(extension, 'bin', 8)}"`
}
