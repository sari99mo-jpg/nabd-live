# نبض لايف — منصة بث مباشر وتواصل فوري (Arabic PWA)

تطبيق ويب تقدمي (PWA) متجاوب بالكامل باللغة العربية (`dir="rtl"`) مبني بـ Next.js 15، TypeScript (`strict: true`)، Tailwind CSS، Supabase، LiveKit، Recharts، و Zod.

## خطوات التشغيل المحلي

1. تثبيت الحزم:
   `npm install`
2. نسخ ملف البيئة:
   `cp .env.example .env.local` ثم تعبئة مفاتيح Supabase و LiveKit.
3. إعداد قاعدة البيانات في Supabase SQL Editor بالترتيب:
   - `supabase/schema.sql`
   - `supabase/phase2.sql`
   - `supabase/phase3.sql`
   - `supabase/phase4.sql`
4. ترقية أول مستخدم إلى مدير:
   `update public.users set role = 'admin' where email = 'your@email.com';`
5. التشغيل والتحقق:
   `npm run dev`
   `npm run lint && npm run build`
