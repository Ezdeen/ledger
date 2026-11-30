/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Laptop,
  LogOut,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

type AuthScreen = 'login' | 'register' | 'forgot';
type WorkspaceTab = 'overview' | 'projects' | 'team' | 'settings';
type LegalDocType = 'terms' | 'privacy' | null;
type TaskPriority = 'عالية' | 'متوسطة' | 'عادية';
type TaskStatus = 'قيد التنفيذ' | 'قيد المراجعة' | 'مكتملة';
type ProjectStatus = 'نشط' | 'قيد المراجعة' | 'مكتمل';

interface UserSession {
  name: string;
  email: string;
  role: string;
  department: string;
  avatarUrl: string;
  notificationsEnabled: boolean;
  weeklyDigest: boolean;
}

interface TaskItem {
  id: string;
  title: string;
  project: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  assignee: string;
}

interface ProjectItem {
  id: string;
  name: string;
  category: string;
  progress: number;
  status: ProjectStatus;
  owner: string;
  dueDate: string;
  budget: string;
  description: string;
}

interface TeamMember {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  activeTasks: number;
  location: string;
  initials: string;
}

interface ActivityEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
}

// ============================================================================
// Constants & Initial Data
// ============================================================================

const ATTACHED_ILLUSTRATION_SRC =
  '/assets/aistudio/Colorful_Illustration_Login_Page_Desktop_Prototype__1__1e8ab5a7.png';

const STORAGE_KEYS = {
  session: 'larana_user_session_v1',
  rememberedEmail: 'larana_remembered_email_v1',
  tasks: 'larana_tasks_v1',
  projects: 'larana_projects_v1',
  team: 'larana_team_v1',
  activities: 'larana_activities_v1',
};

const DEFAULT_USER_SESSION: UserSession = {
  name: 'طارق المنصور',
  email: 'tareq@larana.com',
  role: 'مدير العمليات الرقمية',
  department: 'إدارة المنتج والعمليات',
  avatarUrl: '/src/assets/images/larana_user_avatar_1796057913365.jpg',
  notificationsEnabled: true,
  weeklyDigest: true,
};

const INITIAL_TASKS: TaskItem[] = [
  {
    id: 'TSK-104',
    title: 'اعتماد خطة إطلاق بوابة العملاء المحدثة للربع الرابع',
    project: 'تطوير بوابة Larana للعملاء',
    priority: 'عالية',
    status: 'قيد التنفيذ',
    dueDate: '2026-12-03',
    assignee: 'طارق المنصور',
  },
  {
    id: 'TSK-105',
    title: 'مراجعة نماذج الواجهة الزجاجية وتوافق العرض على الهواتف',
    project: 'تحديث نظام التصميم الموحد',
    priority: 'متوسطة',
    status: 'قيد المراجعة',
    dueDate: '2026-12-05',
    assignee: 'نورة القحطاني',
  },
  {
    id: 'TSK-106',
    title: 'تجهيز تقرير الأداء التشغيلي ومؤشرات الالتزام الشهري',
    project: 'أتمتة التقارير المالية',
    priority: 'عالية',
    status: 'قيد التنفيذ',
    dueDate: '2026-12-02',
    assignee: 'خالد العتيبي',
  },
  {
    id: 'TSK-107',
    title: 'اختبار مسار تسجيل الدخول والتحقق الثنائي للحسابات الجديدة',
    project: 'بنية الهوية والأمان',
    priority: 'عادية',
    status: 'مكتملة',
    dueDate: '2026-11-29',
    assignee: 'سارة السبيعي',
  },
  {
    id: 'TSK-108',
    title: 'تنسيق ورشة عمل مع فريق المبيعات لتوحيد تدفقات العملاء',
    project: 'منصة إدارة العلاقات',
    priority: 'متوسطة',
    status: 'مكتملة',
    dueDate: '2026-11-28',
    assignee: 'فيصل الدوسري',
  },
];

const INITIAL_PROJECTS: ProjectItem[] = [
  {
    id: 'PRJ-01',
    name: 'تطوير بوابة Larana للعملاء',
    category: 'تطوير البرمجيات',
    progress: 78,
    status: 'نشط',
    owner: 'خالد العتيبي',
    dueDate: '2026-12-18',
    budget: '145,000 ر.س',
    description:
      'إعادة بناء لوحة متابعة العقود والفواتير للعملاء المؤسسيين مع دعم كامل للغة العربية وتسجيل الدخول الموحد.',
  },
  {
    id: 'PRJ-02',
    name: 'تحديث نظام التصميم الموحد',
    category: 'التصميم',
    progress: 92,
    status: 'قيد المراجعة',
    owner: 'نورة القحطاني',
    dueDate: '2026-12-08',
    budget: '68,000 ر.س',
    description:
      'توحيد مكونات الواجهة الزجاجية والخطوط العربية ومعايير التباين عبر جميع تطبيقات Larana, Inc.',
  },
  {
    id: 'PRJ-03',
    name: 'أتمتة التقارير المالية',
    category: 'العمليات',
    progress: 64,
    status: 'نشط',
    owner: 'طارق المنصور',
    dueDate: '2026-12-26',
    budget: '92,500 ر.س',
    description:
      'ربط بيانات الفوترة الشهرية بمؤشرات التدفق النقدي لإصدار ملخصات تنفيذية آلية في نهاية كل أسبوع.',
  },
  {
    id: 'PRJ-04',
    name: 'حملة إطلاق الهوية الرقمية 2027',
    category: 'التسويق',
    progress: 100,
    status: 'مكتمل',
    owner: 'سارة السبيعي',
    dueDate: '2026-11-25',
    budget: '54,000 ر.س',
    description:
      'إطلاق الصفحات التعريفية والمواد المرئية الموجهة للشركات المتوسطة في منطقة الشرق الأوسط.',
  },
];

const INITIAL_TEAM: TeamMember[] = [
  {
    id: 'MEM-01',
    name: 'طارق المنصور',
    role: 'مدير العمليات الرقمية',
    department: 'العمليات',
    email: 'tareq@larana.com',
    activeTasks: 6,
    location: 'الرياض',
    initials: 'طم',
  },
  {
    id: 'MEM-02',
    name: 'نورة القحطاني',
    role: 'مصممة منتجات أولى',
    department: 'التصميم',
    email: 'noura@larana.com',
    activeTasks: 4,
    location: 'الرياض',
    initials: 'نق',
  },
  {
    id: 'MEM-03',
    name: 'خالد العتيبي',
    role: 'مهندس برمجيات أول',
    department: 'تطوير البرمجيات',
    email: 'khalid@larana.com',
    activeTasks: 7,
    location: 'جدة',
    initials: 'خع',
  },
  {
    id: 'MEM-04',
    name: 'سارة السبيعي',
    role: 'قائدة نمو وتسويق',
    department: 'التسويق',
    email: 'sara@larana.com',
    activeTasks: 3,
    location: 'دبي',
    initials: 'سس',
  },
  {
    id: 'MEM-05',
    name: 'فيصل الدوسري',
    role: 'محلل أنظمة الأعمال',
    department: 'العمليات',
    email: 'faisal@larana.com',
    activeTasks: 5,
    location: 'الخبر',
    initials: 'فد',
  },
];

const INITIAL_ACTIVITIES: ActivityEntry[] = [
  {
    id: 'ACT-01',
    actor: 'نورة القحطاني',
    action: 'رفعت مراجعة واجهات',
    target: 'تحديث نظام التصميم الموحد',
    timestamp: 'منذ 18 دقيقة',
  },
  {
    id: 'ACT-02',
    actor: 'خالد العتيبي',
    action: 'أكمل دمج بوابة التحقق في',
    target: 'تطوير بوابة Larana للعملاء',
    timestamp: 'منذ ساعتين',
  },
  {
    id: 'ACT-03',
    actor: 'سارة السبيعي',
    action: 'أغلقت المرحلة النهائية من',
    target: 'حملة إطلاق الهوية الرقمية 2027',
    timestamp: 'أمس، 16:40',
  },
  {
    id: 'ACT-04',
    actor: 'فيصل الدوسري',
    action: 'حدّث جدول الميزانية لمشروع',
    target: 'أتمتة التقارير المالية',
    timestamp: 'أمس، 11:15',
  },
];

const NAV_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'overview', label: 'لوحة التحكم' },
  { id: 'projects', label: 'المشاريع' },
  { id: 'team', label: 'الفريق' },
  { id: 'settings', label: 'الإعدادات' },
];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ============================================================================
// Shared UI Components
// ============================================================================

function BrandMark({
  onClick,
  lightText = false,
}: {
  onClick?: () => void;
  lightText?: boolean;
}) {
  const content = (
    <span className="flex items-center gap-3 whitespace-nowrap shrink-0">
      <span className="flex flex-col gap-1 items-center justify-center" aria-hidden="true">
        <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 shadow-sm" />
        <span className="w-3.5 h-6 rounded-full bg-emerald-400 opacity-90 shadow-sm" />
      </span>
      <span
        className={`text-xl font-extrabold tracking-tight ${
          lightText ? 'text-white' : 'text-slate-900'
        }`}
      >
        Larana, Inc.
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-xl px-1.5 py-1 transition-opacity hover:opacity-90 cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return <div className="px-1.5 py-1">{content}</div>;
}

function LegalModal({
  docType,
  onClose,
}: {
  docType: LegalDocType;
  onClose: () => void;
}) {
  if (!docType) return null;

  const isTerms = docType === 'terms';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="glass-surface w-full max-w-xl rounded-3xl p-6 md:p-8 shadow-2xl text-slate-900 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-900/10">
          <h2 id="legal-modal-title" className="text-xl font-extrabold text-slate-900">
            {isTerms ? 'شروط الخدمة — Larana, Inc.' : 'سياسة الخصوصية — Larana, Inc.'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-800 max-h-[60vh] overflow-y-auto pe-1">
          {isTerms ? (
            <>
              <p>
                مرحباً بك في بوابة الأعمال الخاصة بشركة Larana, Inc. يخضع استخدامك لهذه المنصة
                ومساحات العمل المشتركة للشروط التنظيمية المعتمدة لضمان أمن البيانات واستمرارية
                العمليات.
              </p>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">1. صلاحيات الحساب والوصول</h3>
                <p>
                  يلتزم كل مستخدم بالحفاظ على سرية بيانات الدخول وعدم مشاركة كلمات المرور مع أطراف
                  خارجية. يتم تسجيل كافة التعديلات الإدارية ضمن سجل النشاط الداخلي للمؤسسة.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">2. ملكية المشاريع والمحتوى</h3>
                <p>
                  تبقى جميع الوثائق والمهام والجداول المنشأة داخل مساحة العمل ملكاً حصرياً للمؤسسة
                  المستفيدة، ولا تستخدم لأي أغراض تسويقية أو تحليلية خارجية.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">3. توافر الخدمة والدعم</h3>
                <p>
                  تعمل Larana, Inc. على توفير وصول مستقر للمنصة مع إشعار مسبق بأي نوافذ صيانة
                  مجدولة قبل 48 ساعة عبر البريد الإلكتروني المسجل.
                </p>
              </div>
            </>
          ) : (
            <>
              <p>
                تلتزم Larana, Inc. بحماية خصوصية بيانات المستخدمين والمؤسسات وفق أعلى معايير
                التشفير والأمان المؤسسي.
              </p>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">1. البيانات التي نجمعها</h3>
                <p>
                  نجمع فقط المعلومات الضرورية لتشغيل حسابك، وتشمل الاسم، البريد الإلكتروني للعمل،
                  الدور الوظيفي، وتفضيلات الإشعارات وسجلات المهام التي تنشئها داخل المنصة.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">2. حفظ الجلسات والتفضيلات</h3>
                <p>
                  يتم حفظ حالة الجلسة وتفضيلات التذكر محلياً على متصفحك بشكل آمن لتسريع الدخول
                  المتكرر، ويمكنك إنهاء الجلسة أو مسح التفضيلات في أي وقت.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">3. عدم مشاركة البيانات</h3>
                <p>
                  لا تقوم Larana, Inc. ببيع أو تأجير بيانات الفرق أو المشاريع لأي جهات إعلانية أو
                  أطراف ثالثة تحت أي ظرف.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-900/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            فهمت ذلك
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Workspace Modals
// ============================================================================

function NewTaskModal({
  isOpen,
  projects,
  team,
  defaultAssignee,
  onClose,
  onCreate,
}: {
  isOpen: boolean;
  projects: ProjectItem[];
  team: TeamMember[];
  defaultAssignee: string;
  onClose: () => void;
  onCreate: (task: Omit<TaskItem, 'id'>) => void;
}) {
  const [title, setTitle] = useState('');
  const [project, setProject] = useState(
    projects[0]?.name ?? 'تطوير بوابة Larana للعملاء'
  );
  const [priority, setPriority] = useState<TaskPriority>('متوسطة');
  const [assignee, setAssignee] = useState(defaultAssignee);
  const [dueDate, setDueDate] = useState('2026-12-10');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      setError('يرجى كتابة عنوان واضح للمهمة.');
      return;
    }
    onCreate({
      title: title.trim(),
      project,
      priority,
      status: 'قيد التنفيذ',
      dueDate,
      assignee,
    });
    setTitle('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-title"
      onClick={onClose}
    >
      <div
        className="glass-surface w-full max-w-lg rounded-3xl p-6 md:p-8 shadow-2xl text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-900/10">
          <h2 id="new-task-title" className="text-xl font-extrabold text-slate-900">
            إضافة مهمة جديدة
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-100 border border-rose-300 px-4 py-2.5 text-sm text-rose-900">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-sm font-bold text-slate-800 mb-1.5">
              عنوان المهمة
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: مراجعة مسودة العقد السنوي مع الفريق القانوني"
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-project"
                className="block text-sm font-bold text-slate-800 mb-1.5"
              >
                المشروع المرتبط
              </label>
              <select
                id="task-project"
                value={project}
                onChange={(e) => setProject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="block text-sm font-bold text-slate-800 mb-1.5"
              >
                الأولوية
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                <option value="عالية">عالية</option>
                <option value="متوسطة">متوسطة</option>
                <option value="عادية">عادية</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-assignee"
                className="block text-sm font-bold text-slate-800 mb-1.5"
              >
                المسؤول عن التنفيذ
              </label>
              <select
                id="task-assignee"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                {team.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-due" className="block text-sm font-bold text-slate-800 mb-1.5">
                تاريخ الاستحقاق
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-900/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              حفظ المهمة
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProjectDetailModal({
  project,
  onClose,
  onUpdateProject,
}: {
  project: ProjectItem | null;
  onClose: () => void;
  onUpdateProject: (id: string, progress: number, status: ProjectStatus) => void;
}) {
  const [progress, setProgress] = useState(project?.progress ?? 0);
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'نشط');

  if (!project) return null;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onUpdateProject(project.id, progress, status);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-title"
      onClick={onClose}
    >
      <div
        className="glass-surface w-full max-w-lg rounded-3xl p-6 md:p-8 shadow-2xl text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/10">
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1">
              {project.id} · {project.category}
            </p>
            <h2 id="project-detail-title" className="text-xl font-extrabold text-slate-900">
              {project.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          <p className="text-sm leading-relaxed text-slate-700">{project.description}</p>

          <div className="grid grid-cols-3 gap-4 py-3 border-y border-slate-900/10 text-sm">
            <div>
              <span className="block text-xs text-slate-500">المسؤول</span>
              <span className="font-bold text-slate-900">{project.owner}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">تاريخ التسليم</span>
              <span className="font-bold font-mono-tabular text-slate-900">{project.dueDate}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">الميزانية</span>
              <span className="font-bold font-mono-tabular text-slate-900">{project.budget}</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="project-progress" className="text-sm font-bold text-slate-800">
                نسبة الإنجاز
              </label>
              <span className="font-mono-tabular text-sm font-bold text-emerald-700">
                {progress}%
              </span>
            </div>
            <input
              id="project-progress"
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <label htmlFor="project-status" className="block text-sm font-bold text-slate-800 mb-1.5">
              حالة المشروع
            </label>
            <select
              id="project-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none cursor-pointer"
            >
              <option value="نشط">نشط</option>
              <option value="قيد المراجعة">قيد المراجعة</option>
              <option value="مكتمل">مكتمل</option>
            </select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              تحديث المشروع
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function InviteMemberModal({
  isOpen,
  onClose,
  onInvite,
}: {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (member: Omit<TeamMember, 'id' | 'activeTasks' | 'initials'>) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState('تطوير البرمجيات');
  const [location, setLocation] = useState('الرياض');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || !email.includes('@') || role.trim().length < 2) {
      setError('يرجى استكمال الاسم والبريد الإلكتروني والمسمى الوظيفي.');
      return;
    }
    onInvite({
      name: name.trim(),
      email: email.trim(),
      role: role.trim(),
      department,
      location: location.trim() || 'الرياض',
    });
    setName('');
    setEmail('');
    setRole('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-member-title"
      onClick={onClose}
    >
      <div
        className="glass-surface w-full max-w-md rounded-3xl p-6 md:p-8 shadow-2xl text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-900/10">
          <h2 id="invite-member-title" className="text-xl font-extrabold text-slate-900">
            دعوة عضو إلى الفريق
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-100 border border-rose-300 px-4 py-2.5 text-sm text-rose-900">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="member-name" className="block text-sm font-bold text-slate-800 mb-1">
              الاسم الكامل
            </label>
            <input
              id="member-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ريم الحربي"
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="member-email" className="block text-sm font-bold text-slate-800 mb-1">
              البريد الإلكتروني
            </label>
            <input
              id="member-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reem@larana.com"
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="member-role" className="block text-sm font-bold text-slate-800 mb-1">
              المسمى الوظيفي
            </label>
            <input
              id="member-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="مهندسة جودة برمجيات"
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="member-dept" className="block text-sm font-bold text-slate-800 mb-1">
                القسم
              </label>
              <select
                id="member-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none cursor-pointer"
              >
                <option value="تطوير البرمجيات">تطوير البرمجيات</option>
                <option value="التصميم">التصميم</option>
                <option value="العمليات">العمليات</option>
                <option value="التسويق">التسويق</option>
              </select>
            </div>
            <div>
              <label htmlFor="member-city" className="block text-sm font-bold text-slate-800 mb-1">
                المدينة
              </label>
              <input
                id="member-city"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              إرسال الدعوة
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// Authentication Screens (Login, Register, Forgot Password)
// ============================================================================

function AuthView({
  screen,
  onChangeScreen,
  onAuthenticated,
  onOpenLegal,
  rememberedEmail,
}: {
  screen: AuthScreen;
  onChangeScreen: (screen: AuthScreen) => void;
  onAuthenticated: (session: UserSession, rememberMe: boolean) => void;
  onOpenLegal: (doc: LegalDocType) => void;
  rememberedEmail: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const [loginEmail, setLoginEmail] = useState(rememberedEmail || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [loginError, setLoginError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regDepartment, setRegDepartment] = useState('إدارة المنتج والعمليات');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [regError, setRegError] = useState('');

  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'email' | 'verify'>('email');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [forgotError, setForgotError] = useState('');

  const handleScreenSwitch = (next: AuthScreen) => {
    setLoginError('');
    setRegError('');
    setForgotError('');
    if (next !== 'login') {
      setStatusNotice('');
    }
    if (next === 'forgot') {
      setForgotStep('email');
      setOtpCode('');
      setNewPassword('');
    }
    onChangeScreen(next);
  };

  const handleFillDemo = () => {
    setLoginEmail(DEFAULT_USER_SESSION.email);
    setLoginPassword('Larana@2026');
    setRememberMe(true);
    setLoginError('');
    setStatusNotice('');
  };

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setStatusNotice('');

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || trimmedEmail.length < 3) {
      setLoginError('يرجى إدخال البريد الإلكتروني أو اسم المستخدم.');
      return;
    }
    if (!loginPassword || loginPassword.length < 4) {
      setLoginError('يرجى إدخال كلمة المرور (4 أحرف على الأقل).');
      return;
    }

    const derivedName =
      trimmedEmail.toLowerCase() === DEFAULT_USER_SESSION.email
        ? DEFAULT_USER_SESSION.name
        : trimmedEmail.includes('@')
          ? trimmedEmail.split('@')[0]
          : trimmedEmail;

    onAuthenticated(
      {
        ...DEFAULT_USER_SESSION,
        name: derivedName,
        email: trimmedEmail.includes('@')
          ? trimmedEmail
          : `${trimmedEmail}@larana.com`,
      },
      rememberMe
    );
  };

  const handleRegisterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (regName.trim().length < 2) {
      setRegError('يرجى إدخال الاسم الكامل.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setRegError('يرجى إدخال بريد إلكتروني صحيح للعمل.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('كلمتا المرور غير متطابقتين.');
      return;
    }
    if (!acceptTerms) {
      setRegError('يرجى الموافقة على شروط الخدمة وسياسة الخصوصية للمتابعة.');
      return;
    }

    onAuthenticated(
      {
        ...DEFAULT_USER_SESSION,
        name: regName.trim(),
        email: regEmail.trim(),
        department: regDepartment,
        role: `عضو فريق · ${regDepartment}`,
      },
      true
    );
  };

  const handleForgotSubmit = (e: FormEvent) => {
    e.preventDefault();
    setForgotError('');

    if (forgotStep === 'email') {
      if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
        setForgotError('يرجى إدخال بريد إلكتروني صالح مسجل في Larana, Inc.');
        return;
      }
      setForgotStep('verify');
      return;
    }

    if (otpCode.trim() !== '482910') {
      setForgotError('رمز التحقق غير صحيح. استخدم الرمز التجريبي 482910.');
      return;
    }
    if (newPassword.length < 6) {
      setForgotError('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.');
      return;
    }

    setLoginEmail(forgotEmail.trim());
    setLoginPassword('');
    setStatusNotice('تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.');
    handleScreenSwitch('login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-[1440px] bg-white/20 rounded-[2.5rem] shadow-2xl backdrop-blur-xl border border-white/40 p-6 md:p-12 lg:p-16 flex flex-col justify-between min-h-[820px] relative overflow-hidden">
        {/* Background subtle ambient glow spots */}
        <div
          className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Brand Header */}
        <header className="flex items-center justify-between gap-8 relative z-10 w-full">
          <BrandMark onClick={() => handleScreenSwitch('login')} />
          <div className="flex items-center gap-6">
            {screen === 'login' ? (
              <button
                type="button"
                onClick={handleFillDemo}
                className="text-sm font-semibold text-slate-800 hover:text-emerald-950 underline underline-offset-4 decoration-slate-800/40 hover:decoration-emerald-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                تعبئة بيانات تجريبية
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleScreenSwitch('login')}
                className="text-sm font-semibold text-slate-800 hover:text-emerald-950 underline underline-offset-4 decoration-slate-800/40 hover:decoration-emerald-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                العودة إلى تسجيل الدخول
              </button>
            )}
          </div>
        </header>

        {/* Two-column split layout for Illustration & Glass Form Card */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center my-auto py-6 relative z-10">
          {/* Attached 3D Illustration Section */}
          <section
            className="lg:col-span-6 flex justify-center items-center order-2 lg:order-1"
            aria-label="رسم توضيحي لمساحة العمل"
          >
            <div className="relative w-full max-w-lg transition-transform duration-500 hover:scale-[1.02]">
              {!imgFailed ? (
                <img
                  src={ATTACHED_ILLUSTRATION_SRC}
                  alt="شخص يعمل على مكتب مع شاشة وجهاز حاسوب ونبتة - Larana Inc"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full max-w-[480px] mx-auto object-contain drop-shadow-[0_20px_35px_rgba(0,0,0,0.18)]"
                />
              ) : (
                <div className="rounded-[2rem] border border-white/55 bg-gradient-to-br from-emerald-100/80 to-indigo-100/80 aspect-[4/3] flex flex-col items-center justify-center p-8 text-center shadow-[0_20px_35px_rgba(0,0,0,0.12)]">
                  <Laptop className="w-16 h-16 text-emerald-700 mb-4" />
                  <p className="text-lg font-bold text-slate-900">بيئة عمل Larana, Inc.</p>
                  <p className="text-sm text-slate-700 mt-1">
                    إدارة المشاريع والمهام اليومية من مكان واحد
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Glassmorphic Form Section */}
          <section className="lg:col-span-6 flex justify-center lg:justify-end order-1 lg:order-2">
            <div className="glass-panel w-full max-w-md rounded-3xl p-8 md:p-10 text-white shadow-2xl relative transition-all duration-300">
              {screen === 'login' && (
                <>
                  <div className="mb-8">
                    <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-wide mb-2">
                      تسجيل الدخول
                    </h1>
                    <p className="text-emerald-50/95 text-sm md:text-base font-normal">
                      مرحباً بك مجدداً في Larana, Inc.
                    </p>
                  </div>

                  {statusNotice && (
                    <div
                      role="status"
                      className="mb-5 rounded-xl bg-emerald-950/45 border border-emerald-200/40 px-4 py-3 text-sm text-emerald-50 flex items-start gap-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-300" />
                      <span>{statusNotice}</span>
                    </div>
                  )}

                  {loginError && (
                    <div
                      role="alert"
                      className="mb-5 rounded-xl bg-rose-950/55 border border-rose-200/40 px-4 py-3 text-sm text-rose-50"
                    >
                      {loginError}
                    </div>
                  )}

                  <form className="space-y-6" onSubmit={handleLoginSubmit} noValidate>
                    <div className="flex flex-col gap-1.5">
                      <label
                        className="text-sm font-semibold text-white"
                        htmlFor="login-username"
                      >
                        البريد الإلكتروني أو اسم المستخدم
                      </label>
                      <input
                        className="glass-input w-full py-2.5 px-1 text-base focus:ring-0 focus:outline-none"
                        id="login-username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        placeholder="name@larana.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        required
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 relative">
                      <label
                        className="text-sm font-semibold text-white"
                        htmlFor="login-password"
                      >
                        كلمة المرور
                      </label>
                      <div className="relative flex items-center">
                        <input
                          className="glass-input w-full py-2.5 pe-10 ps-1 text-base focus:ring-0 focus:outline-none tracking-wider"
                          id="login-password"
                          name="password"
                          type={showLoginPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="••••••••"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          aria-label={
                            showLoginPassword
                              ? 'إخفاء كلمة المرور'
                              : 'إظهار كلمة المرور'
                          }
                          className="absolute left-1 top-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-white/85 hover:text-white transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                        >
                          {showLoginPassword ? (
                            <Eye className="w-5 h-5" />
                          ) : (
                            <EyeOff className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm text-white/95 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          className="w-4 h-4 rounded text-emerald-500 border-white/60 bg-white/20 focus:ring-emerald-300 focus:ring-offset-0 focus:ring-2 transition cursor-pointer"
                          name="remember_me"
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                        />
                        <span>تذكرني</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => handleScreenSwitch('forgot')}
                        className="hover:underline text-white font-semibold transition duration-200 cursor-pointer"
                      >
                        نسيت كلمة المرور؟
                      </button>
                    </div>

                    <div className="pt-3">
                      <button
                        type="submit"
                        className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] text-white font-bold text-lg shadow-lg hover:shadow-emerald-500/40 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer whitespace-nowrap"
                      >
                        <span>تسجيل الدخول</span>
                        <ArrowLeft className="w-5 h-5 transform group-hover:-translate-x-1 transition-transform" />
                      </button>
                    </div>

                    <div className="text-center pt-2 text-sm text-white/95">
                      <span>ليس لديك حساب؟</span>
                      <button
                        type="button"
                        onClick={() => handleScreenSwitch('register')}
                        className="font-bold text-white underline decoration-2 underline-offset-4 hover:text-emerald-200 transition-colors ms-1.5 cursor-pointer"
                      >
                        إنشاء حساب جديد
                      </button>
                    </div>
                  </form>
                </>
              )}

              {screen === 'register' && (
                <>
                  <div className="mb-6">
                    <h1 className="text-3xl font-extrabold text-white tracking-wide mb-1.5">
                      إنشاء حساب جديد
                    </h1>
                    <p className="text-emerald-50/95 text-sm font-normal">
                      أنشئ ملفك الوظيفي للانضمام إلى Larana, Inc.
                    </p>
                  </div>

                  {regError && (
                    <div
                      role="alert"
                      className="mb-4 rounded-xl bg-rose-950/55 border border-rose-200/40 px-4 py-3 text-sm text-rose-50"
                    >
                      {regError}
                    </div>
                  )}

                  <form className="space-y-4" onSubmit={handleRegisterSubmit} noValidate>
                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-semibold text-white" htmlFor="reg-name">
                        الاسم الكامل
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        className="glass-input w-full py-2 px-1 text-base focus:ring-0 focus:outline-none"
                        placeholder="سارة المنصور"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-semibold text-white" htmlFor="reg-email">
                        البريد الإلكتروني للعمل
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        className="glass-input w-full py-2 px-1 text-base focus:ring-0 focus:outline-none"
                        placeholder="sara@larana.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-semibold text-white" htmlFor="reg-dept">
                        القسم
                      </label>
                      <select
                        id="reg-dept"
                        value={regDepartment}
                        onChange={(e) => setRegDepartment(e.target.value)}
                        className="glass-input glass-select w-full py-2 px-1 text-base focus:ring-0 focus:outline-none cursor-pointer"
                      >
                        <option value="إدارة المنتج والعمليات">إدارة المنتج والعمليات</option>
                        <option value="تطوير البرمجيات">تطوير البرمجيات</option>
                        <option value="التصميم">التصميم</option>
                        <option value="التسويق">التسويق</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1 relative">
                        <label
                          className="text-sm font-semibold text-white"
                          htmlFor="reg-password"
                        >
                          كلمة المرور
                        </label>
                        <div className="relative flex items-center">
                          <input
                            id="reg-password"
                            type={showRegPassword ? 'text' : 'password'}
                            className="glass-input w-full py-2 pe-9 ps-1 text-base focus:ring-0 focus:outline-none"
                            placeholder="••••••"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPassword((prev) => !prev)}
                            aria-label={
                              showRegPassword
                                ? 'إخفاء كلمة المرور'
                                : 'إظهار كلمة المرور'
                            }
                            className="absolute left-0.5 top-1.5 p-1 text-white/85 hover:text-white cursor-pointer"
                          >
                            {showRegPassword ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          className="text-sm font-semibold text-white"
                          htmlFor="reg-confirm"
                        >
                          تأكيد كلمة المرور
                        </label>
                        <input
                          id="reg-confirm"
                          type={showRegPassword ? 'text' : 'password'}
                          className="glass-input w-full py-2 px-1 text-base focus:ring-0 focus:outline-none"
                          placeholder="••••••"
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-white/95 pt-1 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={acceptTerms}
                        onChange={(e) => setAcceptTerms(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-500 border-white/60 bg-white/20 focus:ring-emerald-300 cursor-pointer"
                      />
                      <span>
                        أوافق على{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('terms')}
                          className="underline font-semibold hover:text-emerald-200 cursor-pointer"
                        >
                          شروط الخدمة
                        </button>{' '}
                        و{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('privacy')}
                          className="underline font-semibold hover:text-emerald-200 cursor-pointer"
                        >
                          سياسة الخصوصية
                        </button>
                      </span>
                    </label>

                    <div className="pt-2">
                      <button
                        type="submit"
                        className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] text-white font-bold text-lg shadow-lg hover:shadow-emerald-500/40 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer whitespace-nowrap"
                      >
                        <span>إنشاء الحساب</span>
                        <ArrowLeft className="w-5 h-5 transform group-hover:-translate-x-1 transition-transform" />
                      </button>
                    </div>

                    <div className="text-center pt-1 text-sm text-white/95">
                      <span>لديك حساب بالفعل؟</span>
                      <button
                        type="button"
                        onClick={() => handleScreenSwitch('login')}
                        className="font-bold text-white underline decoration-2 underline-offset-4 hover:text-emerald-200 transition-colors ms-1.5 cursor-pointer"
                      >
                        تسجيل الدخول
                      </button>
                    </div>
                  </form>
                </>
              )}

              {screen === 'forgot' && (
                <>
                  <div className="mb-7">
                    <h1 className="text-3xl font-extrabold text-white tracking-wide mb-2">
                      استعادة كلمة المرور
                    </h1>
                    <p className="text-emerald-50/95 text-sm font-normal">
                      {forgotStep === 'email'
                        ? 'أدخل بريدك الإلكتروني لإرسال رمز التحقق الأمني.'
                        : `أدخل رمز التحقق المرسل إلى ${forgotEmail}`}
                    </p>
                  </div>

                  {forgotError && (
                    <div
                      role="alert"
                      className="mb-5 rounded-xl bg-rose-950/55 border border-rose-200/40 px-4 py-3 text-sm text-rose-50"
                    >
                      {forgotError}
                    </div>
                  )}

                  {forgotStep === 'verify' && (
                    <div className="mb-5 rounded-xl bg-emerald-950/45 border border-emerald-200/40 px-4 py-3 text-sm text-emerald-50">
                      رمز التحقق التجريبي لحسابك هو:{' '}
                      <span className="font-mono-tabular font-bold text-white">482910</span>
                    </div>
                  )}

                  <form className="space-y-6" onSubmit={handleForgotSubmit} noValidate>
                    {forgotStep === 'email' ? (
                      <div className="flex flex-col gap-1.5">
                        <label
                          className="text-sm font-semibold text-white"
                          htmlFor="forgot-email"
                        >
                          البريد الإلكتروني المسجل
                        </label>
                        <input
                          id="forgot-email"
                          type="email"
                          className="glass-input w-full py-2.5 px-1 text-base focus:ring-0 focus:outline-none"
                          placeholder="name@larana.com"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          required
                        />
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-col gap-1.5">
                          <label
                            className="text-sm font-semibold text-white"
                            htmlFor="forgot-otp"
                          >
                            رمز التحقق (6 أرقام)
                          </label>
                          <input
                            id="forgot-otp"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            className="glass-input font-mono-tabular w-full py-2.5 px-1 text-base tracking-[0.25em] focus:ring-0 focus:outline-none"
                            placeholder="482910"
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            required
                          />
                        </div>

                        <div className="flex flex-col gap-1.5 relative">
                          <label
                            className="text-sm font-semibold text-white"
                            htmlFor="forgot-new-password"
                          >
                            كلمة المرور الجديدة
                          </label>
                          <div className="relative flex items-center">
                            <input
                              id="forgot-new-password"
                              type={showNewPassword ? 'text' : 'password'}
                              className="glass-input w-full py-2.5 pe-10 ps-1 text-base focus:ring-0 focus:outline-none"
                              placeholder="••••••••"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword((prev) => !prev)}
                              aria-label={
                                showNewPassword
                                  ? 'إخفاء كلمة المرور'
                                  : 'إظهار كلمة المرور'
                              }
                              className="absolute left-1 top-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
                            >
                              {showNewPassword ? (
                                <Eye className="w-5 h-5" />
                              ) : (
                                <EyeOff className="w-5 h-5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </>
                    )}

                    <div className="pt-2">
                      <button
                        type="submit"
                        className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] text-white font-bold text-lg shadow-lg hover:shadow-emerald-500/40 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer whitespace-nowrap"
                      >
                        <span>
                          {forgotStep === 'email'
                            ? 'إرسال رمز التحقق'
                            : 'تحديث كلمة المرور'}
                        </span>
                        <ArrowLeft className="w-5 h-5 transform group-hover:-translate-x-1 transition-transform" />
                      </button>
                    </div>

                    <div className="text-center pt-1 text-sm text-white/95">
                      <button
                        type="button"
                        onClick={() => handleScreenSwitch('login')}
                        className="font-bold text-white underline decoration-2 underline-offset-4 hover:text-emerald-200 transition-colors cursor-pointer"
                      >
                        العودة لتسجيل الدخول
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </section>
        </main>

        {/* Minimalist bottom desktop bar */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-800 pt-4 border-t border-white/30 relative z-10">
          <p>© 2026 Larana, Inc. جميع الحقوق محفوظة.</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:underline hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              شروط الخدمة
            </button>
            <span className="text-slate-600" aria-hidden="true">
              •
            </span>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:underline hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              سياسة الخصوصية
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

// ============================================================================
// Authenticated Workspace View
// ============================================================================

function WorkspaceView({
  session,
  tasks,
  projects,
  team,
  activities,
  onUpdateSession,
  onAddTask,
  onToggleTaskStatus,
  onDeleteTask,
  onUpdateProject,
  onInviteMember,
  onSignOut,
  onOpenLegal,
}: {
  session: UserSession;
  tasks: TaskItem[];
  projects: ProjectItem[];
  team: TeamMember[];
  activities: ActivityEntry[];
  onUpdateSession: (next: UserSession) => void;
  onAddTask: (task: Omit<TaskItem, 'id'>) => void;
  onToggleTaskStatus: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onUpdateProject: (id: string, progress: number, status: ProjectStatus) => void;
  onInviteMember: (
    member: Omit<TeamMember, 'id' | 'activeTasks' | 'initials'>
  ) => void;
  onSignOut: () => void;
  onOpenLegal: (doc: LegalDocType) => void;
}) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [taskSearch, setTaskSearch] = useState('');
  const [taskFilter, setTaskFilter] = useState<'الكل' | TaskStatus>('الكل');
  const [projectCategory, setProjectCategory] = useState('الكل');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [teamSearch, setTeamSearch] = useState('');
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);

  const [settingsName, setSettingsName] = useState(session.name);
  const [settingsRole, setSettingsRole] = useState(session.role);
  const [settingsDept, setSettingsDept] = useState(session.department);
  const [settingsNotifications, setSettingsNotifications] = useState(
    session.notificationsEnabled
  );
  const [settingsDigest, setSettingsDigest] = useState(session.weeklyDigest);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const completedTasksCount = tasks.filter((t) => t.status === 'مكتملة').length;
  const activeTasksCount = tasks.filter((t) => t.status !== 'مكتملة').length;
  const activeProjectsCount = projects.filter((p) => p.status !== 'مكتمل').length;
  const completionRate =
    tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  const filteredTasks = tasks.filter((t) => {
    const matchesFilter = taskFilter === 'الكل' || t.status === taskFilter;
    const q = taskSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.project.toLowerCase().includes(q) ||
      t.assignee.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const projectCategories = [
    'الكل',
    'تطوير البرمجيات',
    'التصميم',
    'العمليات',
    'التسويق',
  ];

  const filteredProjects = projects.filter(
    (p) => projectCategory === 'الكل' || p.category === projectCategory
  );

  const filteredTeam = team.filter((m) => {
    const q = teamSearch.trim().toLowerCase();
    return (
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q) ||
      m.department.toLowerCase().includes(q)
    );
  });

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    onUpdateSession({
      ...session,
      name: settingsName.trim() || session.name,
      role: settingsRole.trim() || session.role,
      department: settingsDept,
      notificationsEnabled: settingsNotifications,
      weeklyDigest: settingsDigest,
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  const getPriorityStyle = (priority: TaskItem['priority']) => {
    if (priority === 'عالية') return 'text-rose-700 font-bold';
    if (priority === 'متوسطة') return 'text-amber-700 font-semibold';
    return 'text-slate-600 font-medium';
  };

  const getStatusStyle = (status: TaskStatus) => {
    if (status === 'مكتملة') return 'text-emerald-700 font-bold';
    if (status === 'قيد المراجعة') return 'text-amber-700 font-semibold';
    return 'text-slate-700 font-semibold';
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-[1440px] bg-white/25 rounded-[2.5rem] shadow-2xl backdrop-blur-xl border border-white/45 p-6 md:p-10 lg:p-12 flex flex-col justify-between min-h-[820px] relative overflow-hidden">
        <div
          className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-300/25 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-300/25 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Top Bar Contract: Zone 1 (Brand) — Zone 2 (4 Nav Links) — Zone 3 (Primary Action + Sign Out) */}
        <header className="relative z-10 flex items-center justify-between gap-8 pb-5 border-b border-white/35">
          <BrandMark onClick={() => setActiveTab('overview')} />

          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-semibold"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-emerald-700 text-slate-950 font-bold'
                      : 'border-transparent text-slate-700 hover:text-slate-950 hover:border-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsNewTaskOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>مهمة جديدة</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="px-3.5 py-2.5 rounded-xl bg-white/55 hover:bg-white/80 text-slate-800 text-sm font-semibold border border-white/60 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </header>

        {/* Mobile Navigation Strip */}
        <nav
          aria-label="التنقل على الجوال"
          className="flex md:hidden items-center gap-2 overflow-x-auto py-3 border-b border-white/30 relative z-10"
        >
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/50 text-slate-800 hover:bg-white/75'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Main Workspace Content */}
        <main className="relative z-10 flex-1 py-7 space-y-7">
          {activeTab === 'overview' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {!avatarFailed ? (
                    <img
                      src={session.avatarUrl}
                      alt={session.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-14 h-14 rounded-2xl object-cover border-2 border-white/70 shadow-sm shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-emerald-700 text-white font-bold text-lg flex items-center justify-center shrink-0">
                      {session.name.slice(0, 2)}
                    </div>
                  )}
                  <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
                      مرحباً، {session.name}
                    </h1>
                    <p className="text-sm text-slate-700 mt-0.5">
                      {session.role} · {session.department}
                    </p>
                  </div>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    placeholder="ابحث في المهام أو المشاريع..."
                    aria-label="ابحث في المهام"
                    className="w-full rounded-xl bg-white/65 border border-white/70 py-2.5 pr-10 pl-4 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                  />
                </div>
              </div>

              <section
                aria-label="ملخص المؤشرات"
                className="grid grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <div className="glass-surface rounded-2xl p-5">
                  <span className="text-xs font-semibold text-slate-600">المشاريع النشطة</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold font-mono-tabular text-slate-900">
                      {activeProjectsCount}
                    </span>
                    <span className="text-xs text-slate-600">من أصل {projects.length}</span>
                  </div>
                </div>

                <div className="glass-surface rounded-2xl p-5">
                  <span className="text-xs font-semibold text-slate-600">المهام الجارية</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold font-mono-tabular text-slate-900">
                      {activeTasksCount}
                    </span>
                    <span className="text-xs text-slate-600">مطلوب متابعتها</span>
                  </div>
                </div>

                <div className="glass-surface rounded-2xl p-5">
                  <span className="text-xs font-semibold text-slate-600">المهام المنجزة</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold font-mono-tabular text-emerald-700">
                      {completedTasksCount}
                    </span>
                    <span className="text-xs text-slate-600">هذا الأسبوع</span>
                  </div>
                </div>

                <div className="glass-surface rounded-2xl p-5">
                  <span className="text-xs font-semibold text-slate-600">نسبة الإنجاز</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold font-mono-tabular text-slate-900">
                      {completionRate}%
                    </span>
                    <span className="text-xs text-emerald-700 font-semibold">مسار منتظم</span>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-8 glass-surface rounded-3xl p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-900/10">
                    <h2 className="text-lg font-extrabold text-slate-900">
                      قائمة المهام التشغيلية
                    </h2>

                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/5 overflow-x-auto">
                      {(['الكل', 'قيد التنفيذ', 'قيد المراجعة', 'مكتملة'] as const).map(
                        (status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setTaskFilter(status)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              taskFilter === status
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {status}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {filteredTasks.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-sm font-semibold text-slate-700">
                        لا توجد مهام مطابقة لمعايير البحث الحالية.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setTaskSearch('');
                          setTaskFilter('الكل');
                        }}
                        className="mt-3 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer"
                      >
                        عرض جميع المهام
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-900/10">
                      {filteredTasks.map((task) => {
                        const isDone = task.status === 'مكتملة';
                        return (
                          <li
                            key={task.id}
                            className="py-4 flex items-start justify-between gap-4 group"
                          >
                            <div className="flex items-start gap-3.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => onToggleTaskStatus(task.id)}
                                aria-label={
                                  isDone
                                    ? `إعادة فتح مهمة ${task.title}`
                                    : `إتمام مهمة ${task.title}`
                                }
                                className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  isDone
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-400 bg-white/70 hover:border-emerald-600'
                                }`}
                              >
                                {isDone && <Check className="w-4 h-4" />}
                              </button>

                              <div className="min-w-0">
                                <p
                                  className={`text-sm md:text-base font-bold leading-snug ${
                                    isDone
                                      ? 'line-through text-slate-500'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {task.title}
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                                  <span>{task.project}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{task.assignee}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-tabular">{task.dueDate}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className={getPriorityStyle(task.priority)}>
                                    أولوية {task.priority}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className={getStatusStyle(task.status)}>
                                    {task.status}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onDeleteTask(task.id)}
                              aria-label={`حذف ${task.title}`}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <aside className="lg:col-span-4 glass-surface rounded-3xl p-6">
                  <div className="pb-4 border-b border-slate-900/10 flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-slate-900">سجل النشاط الأخير</h2>
                    <span className="text-xs font-mono-tabular text-slate-600">
                      {activities.length} تحديثات
                    </span>
                  </div>

                  <ul className="divide-y divide-slate-900/10">
                    {activities.map((item) => (
                      <li key={item.id} className="py-3.5 text-sm">
                        <p className="text-slate-800 leading-relaxed">
                          <span className="font-bold text-slate-950">{item.actor}</span>{' '}
                          {item.action}{' '}
                          <span className="font-semibold text-emerald-800">{item.target}</span>
                        </p>
                        <p className="text-xs text-slate-500 mt-1">{item.timestamp}</p>
                      </li>
                    ))}
                  </ul>
                </aside>
              </div>
            </>
          )}

          {activeTab === 'projects' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
                    محفظة المشاريع
                  </h1>
                  <p className="text-sm text-slate-700 mt-0.5">
                    اضغط على أي مشروع لتحديث نسبة الإنجاز أو الحالة التشغيلية.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-white/55 border border-white/60 overflow-x-auto">
                  {projectCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProjectCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        projectCategory === cat
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-700 hover:text-slate-950'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setSelectedProject(project)}
                    className="glass-surface rounded-3xl p-6 text-right hover:bg-white/75 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 text-xs text-slate-600 mb-2">
                        <span>
                          {project.id} · {project.category}
                        </span>
                        <span
                          className={`font-bold ${
                            project.status === 'مكتمل'
                              ? 'text-emerald-700'
                              : project.status === 'قيد المراجعة'
                                ? 'text-amber-700'
                                : 'text-slate-800'
                          }`}
                        >
                          {project.status}
                        </span>
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        {project.name}
                      </h2>
                      <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                        {project.description}
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-900/10">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          المسؤول: <strong className="text-slate-900">{project.owner}</strong>
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-900">
                          {project.progress}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-900/10 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                        <span>التسليم: {project.dueDate}</span>
                        <span className="font-mono-tabular font-semibold text-slate-800">
                          {project.budget}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'team' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
                    فريق العمل ({team.length})
                  </h1>
                  <p className="text-sm text-slate-700 mt-0.5">
                    إدارة الأعضاء وتوزيع المهام عبر أقسام Larana, Inc.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative w-56 sm:w-64">
                    <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو القسم..."
                      className="w-full rounded-xl bg-white/65 border border-white/70 py-2 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsInviteOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>دعوة عضو</span>
                  </button>
                </div>
              </div>

              <div className="glass-surface rounded-3xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead className="border-b border-slate-900/10 text-xs text-slate-600">
                      <tr>
                        <th className="py-3.5 px-5 font-bold">العضو</th>
                        <th className="py-3.5 px-4 font-bold">الدور الوظيفي</th>
                        <th className="py-3.5 px-4 font-bold">القسم</th>
                        <th className="py-3.5 px-4 font-bold">المقر</th>
                        <th className="py-3.5 px-5 font-bold text-left">المهام النشطة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/10">
                      {filteredTeam.map((member) => (
                        <tr key={member.id} className="hover:bg-white/40 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <span className="w-9 h-9 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                                {member.initials}
                              </span>
                              <div>
                                <div className="font-bold text-slate-900">{member.name}</div>
                                <div className="text-xs font-mono-tabular text-slate-600">
                                  {member.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-800">{member.role}</td>
                          <td className="py-3.5 px-4 text-slate-700">{member.department}</td>
                          <td className="py-3.5 px-4 text-slate-700">{member.location}</td>
                          <td className="py-3.5 px-5 text-left font-mono-tabular font-bold text-slate-900">
                            {member.activeTasks}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'settings' && (
            <section className="max-w-2xl space-y-6">
              <div>
                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
                  إعدادات الحساب
                </h1>
                <p className="text-sm text-slate-700 mt-0.5">
                  تحديث بيانات الملف الوظيفي وتفضيلات الإشعارات في مساحة العمل.
                </p>
              </div>

              <form
                onSubmit={handleSaveSettings}
                className="glass-surface rounded-3xl p-6 md:p-8 space-y-5"
              >
                {settingsSaved && (
                  <div
                    role="status"
                    className="rounded-xl bg-emerald-100 border border-emerald-300 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>تم حفظ تحديثات الملف الشخصي بنجاح.</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="settings-name"
                      className="block text-sm font-bold text-slate-800 mb-1.5"
                    >
                      الاسم الكامل
                    </label>
                    <input
                      id="settings-name"
                      type="text"
                      value={settingsName}
                      onChange={(e) => setSettingsName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white/85 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-email"
                      className="block text-sm font-bold text-slate-800 mb-1.5"
                    >
                      البريد الإلكتروني
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      value={session.email}
                      disabled
                      className="w-full rounded-xl border border-slate-200 bg-slate-100/80 px-4 py-2.5 text-sm font-mono-tabular text-slate-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="settings-role"
                      className="block text-sm font-bold text-slate-800 mb-1.5"
                    >
                      المسمى الوظيفي
                    </label>
                    <input
                      id="settings-role"
                      type="text"
                      value={settingsRole}
                      onChange={(e) => setSettingsRole(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white/85 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-dept"
                      className="block text-sm font-bold text-slate-800 mb-1.5"
                    >
                      القسم
                    </label>
                    <select
                      id="settings-dept"
                      value={settingsDept}
                      onChange={(e) => setSettingsDept(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none cursor-pointer"
                    >
                      <option value="إدارة المنتج والعمليات">إدارة المنتج والعمليات</option>
                      <option value="تطوير البرمجيات">تطوير البرمجيات</option>
                      <option value="التصميم">التصميم</option>
                      <option value="التسويق">التسويق</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-900/10 space-y-3">
                  <label className="flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        إشعارات المهام الفورية
                      </span>
                      <span className="text-xs text-slate-600">
                        استلام تنبيه عند إسناد مهمة جديدة أو تحديث حالة مراجعة.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settingsNotifications}
                      onChange={(e) => setSettingsNotifications(e.target.checked)}
                      className="w-5 h-5 rounded text-emerald-600 border-slate-400 focus:ring-emerald-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        الملخص الأسبوعي للأداء
                      </span>
                      <span className="text-xs text-slate-600">
                        تقرير أسبوعي كل يوم أحد يلخص تقدم المشاريع والميزانية.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settingsDigest}
                      onChange={(e) => setSettingsDigest(e.target.checked)}
                      className="w-5 h-5 rounded text-emerald-600 border-slate-400 focus:ring-emerald-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    حفظ التغييرات
                  </button>
                </div>
              </form>
            </section>
          )}
        </main>

        <footer className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-800 pt-4 border-t border-white/30 relative z-10">
          <p>© 2026 Larana, Inc. جميع الحقوق محفوظة.</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:underline hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              شروط الخدمة
            </button>
            <span className="text-slate-600" aria-hidden="true">
              •
            </span>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:underline hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              سياسة الخصوصية
            </button>
          </div>
        </footer>
      </div>

      <NewTaskModal
        isOpen={isNewTaskOpen}
        projects={projects}
        team={team}
        defaultAssignee={session.name}
        onClose={() => setIsNewTaskOpen(false)}
        onCreate={onAddTask}
      />

      <ProjectDetailModal
        key={selectedProject?.id ?? 'none'}
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onUpdateProject={onUpdateProject}
      />

      <InviteMemberModal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        onInvite={onInviteMember}
      />
    </div>
  );
}

// ============================================================================
// Root App Entry
// ============================================================================

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() =>
    readStorage<UserSession | null>(STORAGE_KEYS.session, null)
  );
  const [rememberedEmail, setRememberedEmail] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.rememberedEmail, '')
  );
  const [authScreen, setAuthScreen] = useState<AuthScreen>('login');
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  const [tasks, setTasks] = useState<TaskItem[]>(() =>
    readStorage<TaskItem[]>(STORAGE_KEYS.tasks, INITIAL_TASKS)
  );
  const [projects, setProjects] = useState<ProjectItem[]>(() =>
    readStorage<ProjectItem[]>(STORAGE_KEYS.projects, INITIAL_PROJECTS)
  );
  const [team, setTeam] = useState<TeamMember[]>(() =>
    readStorage<TeamMember[]>(STORAGE_KEYS.team, INITIAL_TEAM)
  );
  const [activities, setActivities] = useState<ActivityEntry[]>(() =>
    readStorage<ActivityEntry[]>(STORAGE_KEYS.activities, INITIAL_ACTIVITIES)
  );

  useEffect(() => {
    try {
      if (session) {
        window.localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.session);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [session]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    } catch {
      // Ignore
    }
  }, [tasks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
    } catch {
      // Ignore
    }
  }, [projects]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.team, JSON.stringify(team));
    } catch {
      // Ignore
    }
  }, [team]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.activities,
        JSON.stringify(activities)
      );
    } catch {
      // Ignore
    }
  }, [activities]);

  const pushActivity = (actor: string, action: string, target: string) => {
    const entry: ActivityEntry = {
      id: `ACT-${Date.now()}`,
      actor,
      action,
      target,
      timestamp: 'الآن',
    };
    setActivities((prev) => [entry, ...prev].slice(0, 12));
  };

  const handleAuthenticated = (nextSession: UserSession, rememberMe: boolean) => {
    setSession(nextSession);
    if (rememberMe) {
      setRememberedEmail(nextSession.email);
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.rememberedEmail,
          JSON.stringify(nextSession.email)
        );
      } catch {
        // Ignore
      }
    } else {
      setRememberedEmail('');
      try {
        window.localStorage.removeItem(STORAGE_KEYS.rememberedEmail);
      } catch {
        // Ignore
      }
    }
  };

  const handleSignOut = () => {
    setSession(null);
    setAuthScreen('login');
  };

  const handleAddTask = (taskInput: Omit<TaskItem, 'id'>) => {
    const newTask: TaskItem = {
      ...taskInput,
      id: `TSK-${Math.floor(110 + Math.random() * 890)}`,
    };
    setTasks((prev) => [newTask, ...prev]);
    if (session) {
      pushActivity(session.name, 'أضاف مهمة جديدة بعنوان', newTask.title);
    }
  };

  const handleToggleTaskStatus = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextStatus = t.status === 'مكتملة' ? 'قيد التنفيذ' : 'مكتملة';
        if (session) {
          pushActivity(
            session.name,
            nextStatus === 'مكتملة' ? 'أتمّ مهمة' : 'أعاد فتح مهمة',
            t.title
          );
        }
        return { ...t, status: nextStatus };
      })
    );
  };

  const handleDeleteTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (target && session) {
      pushActivity(session.name, 'حذف مهمة', target.title);
    }
  };

  const handleUpdateProject = (
    id: string,
    progress: number,
    status: ProjectStatus
  ) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        if (session) {
          pushActivity(session.name, `حدّث تقدم مشروع (${progress}%)`, p.name);
        }
        return { ...p, progress, status };
      })
    );
  };

  const handleInviteMember = (
    memberInput: Omit<TeamMember, 'id' | 'activeTasks' | 'initials'>
  ) => {
    const words = memberInput.name.split(/\s+/).filter(Boolean);
    const initials =
      words.length >= 2
        ? `${words[0][0] ?? ''}${words[1][0] ?? ''}`
        : memberInput.name.slice(0, 2);

    const newMember: TeamMember = {
      ...memberInput,
      id: `MEM-${Math.floor(10 + Math.random() * 89)}`,
      activeTasks: 0,
      initials,
    };

    setTeam((prev) => [...prev, newMember]);
    if (session) {
      pushActivity(session.name, 'أرسل دعوة انضمام إلى', newMember.name);
    }
  };

  return (
    <>
      {session ? (
        <WorkspaceView
          session={session}
          tasks={tasks}
          projects={projects}
          team={team}
          activities={activities}
          onUpdateSession={setSession}
          onAddTask={handleAddTask}
          onToggleTaskStatus={handleToggleTaskStatus}
          onDeleteTask={handleDeleteTask}
          onUpdateProject={handleUpdateProject}
          onInviteMember={handleInviteMember}
          onSignOut={handleSignOut}
          onOpenLegal={setLegalDoc}
        />
      ) : (
        <AuthView
          screen={authScreen}
          onChangeScreen={setAuthScreen}
          onAuthenticated={handleAuthenticated}
          onOpenLegal={setLegalDoc}
          rememberedEmail={rememberedEmail}
        />
      )}

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </>
  );
}
