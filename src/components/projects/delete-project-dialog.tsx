'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Loader2, Trash2, AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useLocale } from '@/components/providers/locale-provider'

interface DeleteProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: any | null
  onDeleted: () => void
}

export function DeleteProjectDialog({ open, onOpenChange, project, onDeleted }: DeleteProjectDialogProps) {
  const { t } = useLocale()
  const [loading, setLoading] = useState(false)

  const handleDelete = async () => {
    if (!project) return

    setLoading(true)
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: 'DELETE' })
      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || t('فشل حذف المشروع', 'Failed to delete the project'))
        return
      }

      toast.success(t('تم حذف المشروع بنجاح', 'Project deleted successfully'))
      onOpenChange(false)
      onDeleted()
    } catch (err) {
      toast.error(t('حدث خطأ في الاتصال', 'A connection error occurred'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="h-5 w-5" />
            {t('تأكيد حذف المشروع', 'Confirm project deletion')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t('هل أنت متأكد من حذف المشروع', 'Are you sure you want to delete the project')}{' '}
            <strong className="text-foreground">
              {project?.nameAr || project?.name}
            </strong>{' '}
            ({project?.code}){t('؟', '?')}
            <br />
            <br />
            {t(
              'سيتم حذف جميع البيانات المرتبطة به نهائيًا: المواقع، الأصول، الأجهزة، القراءات، الحسابات، التقارير، الحالات، والإشعارات.',
              'All associated data will be permanently deleted: sites, assets, devices, readings, calculations, reports, cases, and notifications.',
            )}
            <br />
            <br />
            <span className="text-red-600 font-medium">
              {t(
                '⚠️ ملاحظة: لا يمكن حذف المشاريع التي تحتوي على توثيقات Hedera أو وحدات أثر لضمان سلامة السجل. يمكنك إيقاف المشروع بدلاً من حذفه.',
                '⚠️ Note: Projects with Hedera attestations or impact units cannot be deleted, to preserve the integrity of the record. You can suspend the project instead of deleting it.',
              )}
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{t('إلغاء', 'Cancel')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={loading}
            className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 me-1 animate-spin" />
                {t('جاري الحذف...', 'Deleting...')}
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4 me-1" />
                {t('نعم، احذف المشروع', 'Yes, delete the project')}
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
