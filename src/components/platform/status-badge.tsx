'use client'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { useLocale } from '@/components/providers/locale-provider'

type StatusType =
  | 'active'
  | 'inactive'
  | 'draft'
  | 'under_review'
  | 'approved'
  | 'suspended'
  | 'connected'
  | 'registered'
  | 'offline'
  | 'stale'
  | 'disabled'
  | 'decommissioned'
  | 'pending'
  | 'submitted'
  | 'confirmed'
  | 'mismatch'
  | 'failed'
  | 'superseded'
  | 'validated'
  | 'suspect'
  | 'rejected'
  | 'corrected'
  | 'received'
  | 'valid'
  | 'invalid'
  | 'reviewed'
  | 'estimated'
  | 'verified'
  | 'issued'
  | 'transferred'
  | 'retired'
  | 'cancelled'
  | 'open'
  | 'in_progress'
  | 'resolved'
  | 'closed'
  | 'published'
  | 'revoked'

const STATUS_MAP: Record<StatusType, { label: string; labelEn: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }> = {
  active: { label: 'نشط', labelEn: 'Active', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  inactive: { label: 'غير نشط', labelEn: 'Inactive', variant: 'secondary' },
  draft: { label: 'مسودة', labelEn: 'Draft', variant: 'outline' },
  under_review: { label: 'قيد المراجعة', labelEn: 'Under review', variant: 'outline', className: 'bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-300' },
  approved: { label: 'معتمد', labelEn: 'Approved', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  suspended: { label: 'معلّق', labelEn: 'Suspended', variant: 'destructive' },
  connected: { label: 'متصل', labelEn: 'Connected', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  registered: { label: 'مسجّل', labelEn: 'Registered', variant: 'outline' },
  offline: { label: 'غير متصل', labelEn: 'Offline', variant: 'destructive' },
  stale: { label: 'بيانات قديمة', labelEn: 'Stale data', variant: 'outline', className: 'bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-300' },
  disabled: { label: 'معطّل', labelEn: 'Disabled', variant: 'destructive' },
  decommissioned: { label: 'متقاعد', labelEn: 'Decommissioned', variant: 'secondary' },
  pending: { label: 'بالانتظار', labelEn: 'Pending', variant: 'outline', className: 'bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-300' },
  submitted: { label: 'مُرسل', labelEn: 'Submitted', variant: 'outline', className: 'bg-blue-100 text-blue-700 hover:bg-blue-100 dark:bg-blue-900 dark:text-blue-300' },
  confirmed: { label: 'مؤكَّد', labelEn: 'Confirmed', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  mismatch: { label: 'تباين', labelEn: 'Mismatch', variant: 'destructive' },
  failed: { label: 'فشل', labelEn: 'Failed', variant: 'destructive' },
  superseded: { label: 'مستبدل', labelEn: 'Superseded', variant: 'secondary' },
  validated: { label: 'متحقّق', labelEn: 'Validated', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  suspect: { label: 'مشبوه', labelEn: 'Suspect', variant: 'outline', className: 'bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-300' },
  rejected: { label: 'مرفوض', labelEn: 'Rejected', variant: 'destructive' },
  corrected: { label: 'مصحّح', labelEn: 'Corrected', variant: 'default', className: 'bg-blue-100 text-blue-700 hover:bg-blue-100 dark:bg-blue-900 dark:text-blue-300' },
  received: { label: 'مستلَم', labelEn: 'Received', variant: 'secondary' },
  valid: { label: 'صالح', labelEn: 'Valid', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  invalid: { label: 'غير صالح', labelEn: 'Invalid', variant: 'destructive' },
  reviewed: { label: 'مُراجَع', labelEn: 'Reviewed', variant: 'default' },
  estimated: { label: 'تقديري', labelEn: 'Estimated', variant: 'outline' },
  verified: { label: 'متحقّق', labelEn: 'Verified', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  issued: { label: 'مُصدَر', labelEn: 'Issued', variant: 'default', className: 'bg-blue-100 text-blue-700 hover:bg-blue-100 dark:bg-blue-900 dark:text-blue-300' },
  transferred: { label: 'منقول', labelEn: 'Transferred', variant: 'secondary' },
  retired: { label: 'مُحال', labelEn: 'Retired', variant: 'default', className: 'bg-purple-100 text-purple-700 hover:bg-purple-100 dark:bg-purple-900 dark:text-purple-300' },
  cancelled: { label: 'ملغى', labelEn: 'Cancelled', variant: 'destructive' },
  open: { label: 'مفتوح', labelEn: 'Open', variant: 'outline', className: 'bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-300' },
  in_progress: { label: 'قيد المعالجة', labelEn: 'In progress', variant: 'outline', className: 'bg-blue-100 text-blue-700 hover:bg-blue-100 dark:bg-blue-900 dark:text-blue-300' },
  resolved: { label: 'محلول', labelEn: 'Resolved', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  closed: { label: 'مغلق', labelEn: 'Closed', variant: 'secondary' },
  published: { label: 'منشور', labelEn: 'Published', variant: 'default', className: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-300' },
  revoked: { label: 'مُلغى', labelEn: 'Revoked', variant: 'destructive' },
}

export function StatusBadge({ status, customLabel }: { status: string; customLabel?: string }) {
  const { locale } = useLocale()
  const known = STATUS_MAP[status as StatusType]
  const config = known || { label: status, labelEn: status, variant: 'outline' as const }
  return (
    <Badge variant={config.variant} className={cn('text-xs font-medium', config.className)}>
      {customLabel || (locale === 'en' ? config.labelEn : config.label)}
    </Badge>
  )
}
