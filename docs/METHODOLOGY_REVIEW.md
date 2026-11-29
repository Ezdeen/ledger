# مراجعة حسابات التقارير وربطها بـ Guardian

> المرجع: [hashgraph/guardian](https://github.com/hashgraph/guardian) — `Methodology Library` (commit مسجّل في `src/lib/methodologies/guardian-provenance.json`).

## 1) ما الذي يعنيه "الربط بـ Guardian" هنا (وما الذي لا يعنيه)

Guardian منصة سياسات MRV تعمل بخدماتها الخاصة (MongoDB وIPFS وHedera). كل منهجية فيها حزمة `.policy` (ZIP) تحوي مخططات JSON وكتل `customLogicBlock` تنفّذ الحساب بـ JavaScript.

ما نُفّذ في هذا التعديل: **الربط بالصيغ والمرجعية** وليس تشغيل مثيل Guardian:

| الطبقة | الملف | الوظيفة |
|---|---|---|
| صيغ منقولة | `src/lib/methodologies/{tool07,ams-id,ar-acm0003}.ts` | دوال نقية تطابق منطق Guardian (مع اختبارات) |
| نسخ ثابتة | جدول `MethodologyVersion` + `resolve.ts` | كل حساب يُربط بنسخة وبصمة SHA-256 |
| بصمات المصدر | `guardian-provenance.json` + `scripts/guardian-sync.mjs` | تسجيل بصمة منطق الحساب في Guardian وكشف انحرافه |
| التقارير | `report-data.ts` + واجهة التقارير + PDF | عرض المنهجية ومرجع Guardian ودرجة الادعاء وحالة التقادم |

لم يُنفَّذ: دفع وثائق MRV (Verifiable Credentials) إلى مثيل Guardian، أو إصدار توكنات. يحتاج ذلك مثيلًا يعمل وSR مهيّأً، وهو مقترح للمرحلة التالية (القسم 6).

## 2) نتائج مراجعة الحسابات

الأولوية: **عالية** = تغيّر معنى الرقم المعروض كادعاء بيئي، **متوسطة** = ثابت مُخترَع يظهر كأنه قياس، **منخفضة** = اتساق.

| # | الموضع | المشكلة | الأولوية | الحالة |
|---|---|---|---|---|
| 1 | `calculations/route.ts`، `report-data.ts` | الكربون "المُتجنَّب" = kWh × معامل شبكة **متوسط** (Scope 2 location-based). هذا معيار جرد مؤسسي، وليس طريقة تخفيض مشروع. AMS-I.D يستخدم **Combined Margin** من Tool 07 (للشمسي: 0.75·OM + 0.25·BM) ويتطلب تقييم الإضافية | عالية | **عُدِّل**: الحساب عبر AMS-I.D + Tool 07؛ يبقى الادعاء `indicative` حتى توفر Combined Margin وتقييم إضافية موثق |
| 2 | التشجير (GET + report-data) | الإزالة = أشجار × **21/22 كغ/شجرة/سنة** ثابتة، والأشجار الحيّة = `treeCount × survivalRateTarget` (نسبة **مستهدفة** لا مقيسة). AR-ACM0003 يعتمد كتلة حيوية مقيسة: `(44/12) × CF × ΔB / T` مع الخشب الميت والفضلات وخط الأساس والتسرب | عالية | **وُسم `indicative`** مع تحذيرات. المحرك الجزئي لا يصدر ادعاء مطابقة حتى استكمال المجاميع والمدخلات المطلوبة |
| 3 | `calculations/route.ts` (POST) | استبعاد قراءات `corrected` في الحساب بينما تُحتسب في KPI والتقارير ⇒ أرقام مختلفة لنفس الفترة | متوسطة | **عُدِّل** (توحيد الحالات) |
| 4 | POST + report-data | تقسيم 70% استهلاك ذاتي / 30% تصدير ثابت، ويُعرض كطاقة مُصدَّرة ومستهلكة | متوسطة | **وُسم تقديريًا** (`estimatedKpis`). لا أثر له على الكربون (كلا التدفقين يُزيحان الشبكة بالمعامل نفسه) لكنه يؤثر على التوفير المالي |
| 5 | POST + report-data | `performanceRatio` بإنتاج مرجعي **5.5 kWh/kWp/يوم** ثابت، و`availability = 0.985` ثابتة | متوسطة | **وُسم**. التوصية: اشتقاق المرجع من الإشعاع الفضائي (`solar-engine.ts` / space-data) وحساب التوافر من أوقات الإرسال الفعلية |
| 6 | KPI + report-data | `accuracy 95.5` و`timeliness 92.0` و`auditCoverage 87.5` أرقام ثابتة | متوسطة | **وُسم** |
| 7 | KPI + report-data | `waterSaved = 1.5 L/kWh` و`waterConsumed = 0.02 L/kWh` بلا مصدر | متوسطة | **وُسم**. التوصية: حذفها أو توثيق مصدر لكل معامل |
| 8 | KPI + report-data | `greenInvestment = 3000 × kWp` (CAPEX مُفترض) و`biomass = 50 كغ/شجرة/سنة` | متوسطة | **وُسم** |
| 9 | `Project.methodology` | القيمة الافتراضية `ghg_protocol_scope2` إطار تقارير وليست منهجية حساب | منخفضة | سلوك متوافق خلفيًا: `resolveCarbonMethodologyCode` يستخدم `cdm_*` إن وُجد، وإلا الافتراضي حسب نوع المشروع |
| 10 | الري الذكي | معادلة ميزان مائي خاصة بالمنصة؛ لا سياسة مقابلة في Guardian. الجزء الكربوني يستخدم معامل شبكة متوسطًا | متوسطة | **موثّق** كمنهجية خاصة (`customMethodologies`) بلا ادعاء ارتباط بـ Guardian. المقترح: ربط الكربون بـ Tool 05 + Tool 07 |
| 11 | جدول `Methodology*` | مشترك بين المؤسسات؛ تعديله يغيّر حسابات الجميع | متوسطة | النشر معطّل حتى ضبط قائمة `METHODOLOGY_ADMIN_EMAILS` لمشرفي المنصة |
| 12 | عدم وجود تقييم Additionality | CDM يشترط إثبات الإضافية (Tool 19/21 للمشاريع الصغيرة، وقوائم Tool 32 الإيجابية) والمنصة لا تتحقق منه | متوسطة | **مفتوح** |

وحدات القياس سليمة: kWh × kgCO₂/kWh يساوي رقميًا MWh × tCO₂/MWh، فلا تحويل مطلوب بين المنصة وAMS-I.D.

## 3) خريطة المنهجيات

| مكوّن المنصة | مقابل Guardian | الحالة |
|---|---|---|
| طاقة شمسية متصلة بالشبكة | CDM AMS-I.D + Tool 07 | ✅ منفّذ |
| استهلاك ذاتي خلف العداد | CDM AMS-I.F (نفس بنية المعامل؛ Tool 05 إن أزاح وقودًا أحفوريًا محليًا) | ⏳ مخطَّط |
| التشجير | CDM AR-ACM0003 (+ AR Tool 03/04) | 🟡 المحرك جاهز، البيانات الحقلية ناقصة |
| الري الذكي | لا مقابل | ⚪ منهجية خاصة موسومة |
| خط الأساس (Before-State) | يتبع منهجية كل مشروع | ⏳ يلزم توحيد أساس المعامل بين الأساس والمشروع |

## 4) كيف يتحول أي تعديل منهجي إلى تعديل في الحسابات

1. **تعديل معامل/افتراض** (مثل `plantClass` أو `carbonFraction`): `POST /api/methodologies` ⇒ صف `MethodologyVersion` جديد (لا يُعدَّل القديم) ⇒ `contentHash` جديد.
2. **تغيّر منطق Guardian نفسه**: `npm run guardian:check` يفشل (exit 1) ⇒ تُراجَع الصيغة في `src/lib/methodologies` ⇒ يُرفع `REVISION` ⇒ `npm run guardian:sync` ⇒ نشر نسخة جديدة.
3. كل `CalculationRun` تحفظ `methodologyVersionId` و`methodologyHash` و`claimGrade`. إذا اختلفت البصمة عن النسخة السارية، يعرض التقرير العملية **stale** مع السبب (`methodology_updated` أو `guardian_logic_updated`)، وتُعاد بـ `POST /api/calculations`.
4. يُنصح بتشغيل `npm run guardian:check` في CI.

## 5) ما تحتاجه لإتمام الربط (قرارات وبيانات مني إليك)

- **قيم EF_OM وEF_BM لكل دولة** مع مصدرها (DNA الوطنية أو مرجع منشور). لم أُدخل أرقامًا من عندي. حتى تُضاف في `GridEmissionFactor.omFactor/bmFactor` تبقى نتائج الكربون `indicative`.
- **بيانات التشجير الحقلية**: كتلة حيوية لكل قطعة قياس، نسبة بقاء مقيسة، CF، نسب الخشب الميت والفضلات، خط الأساس والتسرب.
- قرار حول **Additionality** (القسم 2، البند 12).

## 6) المرحلة التالية المقترحة

- دفع نتائج الرصد كوثائق MRV إلى مثيل Guardian عبر API Gateway، ليكون الاعتماد الكامل للـ Standard Registry والمدقق (VVB).
- AMS-I.F وTool 05 للاستهلاك الذاتي والري.
- محاذاة موضوع Hedera (HCS) في المنصة مع مواضيع Guardian.

## 7) التحقق الذي أُجري وما لم يُجرَ

أُجري: اختبارات الوحدة للمحرك (`npm run methodology:test`)، مزامنة Guardian وكشف الانحراف (محاكاة تلاعب ⇒ exit 1)، وفحص صياغة (esbuild) للملفات المعدّلة.

**لم يُجرَ** (لحجب تنزيل محركات Prisma في بيئتي): `prisma validate/generate` و`tsc --noEmit` و`next build` وتشغيل التطبيق على قاعدة بيانات. نفّذ قبل الدمج:

```bash
bun run db:migrate:deploy   # يطبّق migration المنهجيات المضافة للمشروع
bun run db:generate && bun run typecheck && bun run lint
bun run methodology:test && bun run guardian:check
```
