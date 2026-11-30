// Localized, human-readable messages for reading validation rules.
//
// The platform stores `suspectReason` text at ingestion time (sometimes Arabic prose with embedded
// numbers, sometimes a raw `RULE_CODE: {json}` string). We keep what is stored untouched and
// localize it when it is displayed, keyed by the stored `suspectRuleCode`.

import { pick, type Locale } from './i18n'

const RULE_MESSAGES: Record<string, { ar: string; en: string }> = {
  NEGATIVE_VALUE: {
    ar: 'قيمة سالبة لمقياس لا يقبل قيمًا سالبة - غير ممكن فيزيائيًا',
    en: 'Negative value for a metric that cannot be negative - physically impossible',
  },
  ZERO_READING: {
    ar: 'قراءة صفرية - قد تدل على عدم وجود إنتاج',
    en: 'Zero reading - may indicate no production',
  },
  NIGHTTIME_READING: {
    ar: 'قراءة إنتاج كبيرة في ساعة غير نهارية (20:00–06:00) - غير منطقي فيزيائيًا',
    en: 'Significant production reading during night hours (20:00-06:00) - not physically plausible',
  },
  NIGHTTIME_PRODUCTION: {
    ar: 'قراءة في ساعة غير نهارية مع قيمة إنتاج كبيرة - غير منطقي فيزيائيًا',
    en: 'Reading during non-daylight hours with a significant production value - not physically plausible',
  },
  CAPACITY_EXCEEDED: {
    ar: 'الإنتاج المُسجل يتجاوز السعة القصوى الممكنة للمشروع/العاكس',
    en: 'Recorded production exceeds maximum possible plant/inverter capacity',
  },
  SOIL_MOISTURE_OUT_OF_RANGE: {
    ar: 'قراءة مجس رطوبة خارج المدى الفيزيائي الممكن (0-100%) - يُرجَّح عطل بالمجس',
    en: 'Soil moisture reading outside the physically possible range (0-100%) - the sensor is probably faulty',
  },
  WATER_FLOW_SPIKE: {
    ar: 'تدفق مياه مرتفع بشكل غير معتاد (أكثر من 500 م³/س) - يستدعي مراجعة عداد المياه الذكي',
    en: 'Unusually high water flow (above 500 m³/h) - the smart water meter should be reviewed',
  },
  HASH_MISMATCH: {
    ar: 'عدم تطابق الهاش المرسل من n8n مع الهاش المحسوب بالمنصة',
    en: 'The hash sent by n8n does not match the hash computed by the platform',
  },
  CUMULATIVE_ANOMALY: {
    ar: 'احتمال وجود قفزة أو انخفاض في القيمة التراكمية',
    en: 'Possible jump or drop in the cumulative value',
  },
  CUMULATIVE_DELTA_MISMATCH: {
    ar: 'تناقض كبير بين الإنتاج اللحظي والتغير في القراءة التراكمية - غير ممكن فيزيائيًا',
    en: 'Large discrepancy between interval production and cumulative meter delta - physically impossible',
  },
  CUMULATIVE_DECREASED: {
    ar: 'القيمة التراكمية أقل من القراءة السابقة - غير ممكن فيزيائيًا لعداد تراكمي إلا في حال استبدال العداد',
    en: 'The cumulative value is lower than the previous reading - physically impossible for a cumulative meter unless it was replaced',
  },
  CUMULATIVE_UNCHANGED: {
    ar: 'القيمة التراكمية مطابقة للقراءة السابقة - يُحتمل خلل بمصدر البيانات',
    en: 'The cumulative value is identical to the previous reading - possible data-source fault',
  },
  OUT_OF_RANGE: {
    ar: 'القيمة تتجاوز النطاق المتوقع وفق القواعد الإحصائية',
    en: 'The value exceeds the expected range according to the statistical rules',
  },
}

const HAS_ARABIC = /[\u0600-\u06FF]/
const RAW_RULE_JSON = /^[A-Z][A-Z0-9_]*:\s*[{[]/

/** Generic message for a rule code, or null when the code is unknown. */
export function ruleMessage(ruleCode: string | null | undefined, lang: Locale): string | null {
  const m = ruleCode ? RULE_MESSAGES[ruleCode] : undefined
  return m ? pick(lang, m.ar, m.en) : null
}

/**
 * English wording for the two cumulative-meter anomalies, rebuilt from the numbers/date inside the
 * stored Arabic sentence. Returns null when they cannot be read, so the caller falls back to the
 * generic rule message instead of showing wrong figures.
 */
function cumulativeEnglish(ruleCode: string, stored: string): string | null {
  const unit = stored.includes('م³') ? ' m³' : ''
  const nums = [...stored.matchAll(/\(\s*([-+]?\d[\d.,]*)\s*(?:kWh|م³)?\s*\)/g)].map((m) => m[1])
  const date = stored.match(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/)?.[0]
  if (!date) return null

  if (ruleCode === 'CUMULATIVE_DECREASED' && nums.length >= 2) {
    return `The cumulative value (${nums[0]}${unit}) is lower than the previous reading (${nums[1]}${unit}) dated ${date} - physically impossible for a cumulative meter unless the meter was replaced`
  }
  if (ruleCode === 'CUMULATIVE_UNCHANGED') {
    if (unit && nums.length >= 1) {
      return `The cumulative value (${nums[0]}${unit}) is identical to the previous reading dated ${date} - no water consumption recorded; possible data-source fault or meter/pump stoppage`
    }
    if (nums.length >= 3) {
      return `The cumulative value (${nums[0]}) is identical to the previous reading dated ${date} despite reported production (${nums[1]} kWh) above the meter resolution (${nums[2]} kWh) - possible data-source fault`
    }
  }
  return null
}

/**
 * Display text for a stored suspect reason in the viewer's language.
 * - Raw `RULE_CODE: {json}` strings become a readable sentence (both languages).
 * - Arabic prose stays as stored for Arabic viewers.
 * - Arabic prose is replaced by its English equivalent for English viewers.
 * - Anything we do not recognise is returned unchanged (never hide information).
 */
export function localizeSuspectReason(
  reason: string | null | undefined,
  ruleCode: string | null | undefined,
  lang: Locale,
): string | null | undefined {
  if (!reason) return reason

  if (RAW_RULE_JSON.test(reason)) return ruleMessage(ruleCode, lang) ?? reason

  if (lang === 'en' && HAS_ARABIC.test(reason)) {
    if (ruleCode === 'CUMULATIVE_DECREASED' || ruleCode === 'CUMULATIVE_UNCHANGED') {
      return cumulativeEnglish(ruleCode, reason) ?? ruleMessage(ruleCode, 'en') ?? reason
    }
    return ruleMessage(ruleCode, 'en') ?? reason
  }

  return reason
}
