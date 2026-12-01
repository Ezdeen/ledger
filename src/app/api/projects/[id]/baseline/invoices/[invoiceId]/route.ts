import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireProjectAccess } from '@/lib/authorization'
import { updateProjectBaselineInvoiceSchema } from '@/lib/validation'
import { localeFromRequest, pick } from '@/lib/i18n'

interface Params {
  params: Promise<{ id: string; invoiceId: string }>
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const lang = localeFromRequest(request)
  try {
    const { id: projectId, invoiceId } = await params
    const auth = await requireProjectAccess(projectId, 'calculation:run')
    if (!auth.authorized) return auth.response

    const existing = await db.projectBaselineInvoice.findUnique({ where: { id: invoiceId } })
    if (!existing || existing.projectId !== projectId) {
      return NextResponse.json({ error: pick(lang, 'الفاتورة غير موجودة لهذا المشروع', 'Invoice not found for this project') }, { status: 404 })
    }

    const project = await db.project.findUnique({ where: { id: projectId }, select: { organizationId: true } })
    if (!project) return NextResponse.json({ error: pick(lang, 'المشروع غير موجود', 'Project not found') }, { status: 404 })

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: pick(lang, 'صيغة JSON غير صالحة', 'Invalid JSON format') }, { status: 400 })
    }

    const parsed = updateProjectBaselineInvoiceSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: pick(lang, 'بيانات التحديث غير صحيحة', 'Invalid update data'), details: parsed.error.flatten() },
        { status: 400 },
      )
    }
    const data = parsed.data

    const nextMonth = data.month ?? existing.month
    const nextYear = data.year ?? existing.year

    if (nextMonth !== existing.month || nextYear !== existing.year) {
      const duplicate = await db.projectBaselineInvoice.findUnique({
        where: {
          projectId_category_month_year: {
            projectId,
            category: existing.category,
            month: nextMonth,
            year: nextYear,
          },
        },
      })
      if (duplicate && duplicate.id !== invoiceId) {
        return NextResponse.json(
          { error: pick(lang, 'توجد فاتورة أخرى مُسجَّلة مسبقًا لهذا الشهر/السنة', 'Another invoice is already recorded for this month/year') },
          { status: 409 },
        )
      }
    }

    const updated = await db.projectBaselineInvoice.update({
      where: { id: invoiceId },
      data: {
        month: data.month ?? undefined,
        year: data.year ?? undefined,
        amount: data.amount ?? undefined,
      },
    })

    await db.auditEvent.create({
      data: {
        organizationId: project.organizationId,
        projectId,
        userId: auth.user.userId,
        actor: auth.user.email,
        action: 'project.baseline_invoice.update',
        resource: 'project_baseline_invoice',
        resourceId: invoiceId,
        result: 'success',
        metadata: JSON.stringify({ changedFields: Object.keys(data) }),
      },
    })

    return NextResponse.json({ success: true, invoice: updated })
  } catch (error) {
    console.error('Failed to update baseline invoice:', error)
    return NextResponse.json({ error: pick(lang, 'حدث خطأ أثناء تحديث الفاتورة', 'An error occurred while updating the invoice') }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const lang = localeFromRequest(request)
  try {
    const { id: projectId, invoiceId } = await params
    const auth = await requireProjectAccess(projectId, 'calculation:run')
    if (!auth.authorized) return auth.response

    const existing = await db.projectBaselineInvoice.findUnique({ where: { id: invoiceId } })
    if (!existing || existing.projectId !== projectId) {
      return NextResponse.json({ error: pick(lang, 'الفاتورة غير موجودة لهذا المشروع', 'Invoice not found for this project') }, { status: 404 })
    }

    const project = await db.project.findUnique({ where: { id: projectId }, select: { organizationId: true } })

    await db.projectBaselineInvoice.delete({ where: { id: invoiceId } })

    if (project) {
      await db.auditEvent.create({
        data: {
          organizationId: project.organizationId,
          projectId,
          userId: auth.user.userId,
          actor: auth.user.email,
          action: 'project.baseline_invoice.delete',
          resource: 'project_baseline_invoice',
          resourceId: invoiceId,
          result: 'success',
          metadata: JSON.stringify({ category: existing.category, month: existing.month, year: existing.year, amount: existing.amount }),
        },
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete baseline invoice:', error)
    return NextResponse.json({ error: pick(lang, 'حدث خطأ أثناء حذف الفاتورة', 'An error occurred while deleting the invoice') }, { status: 500 })
  }
}
