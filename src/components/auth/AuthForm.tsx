"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Phone, Lock, UserPlus, LogIn, KeyRound, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthMethod = "email" | "phone";
type EmailMode = "login" | "register";
type PhoneStep = "request_otp" | "verify_otp";

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/";

  const [method, setMethod] = useState<AuthMethod>("email");
  const [emailMode, setEmailMode] = useState<EmailMode>("login");
  const [phoneStep, setPhoneStep] = useState<PhoneStep>("request_otp");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const supabase = createClient();
      if (emailMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error(error.message);
        router.push(redirectPath);
        router.refresh();
        return;
      }
      if (displayName.trim().length < 2) throw new Error("يرجى إدخال الاسم الظاهر (حرفان على الأقل).");
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: displayName.trim() } },
      });
      if (error) throw new Error(error.message);
      if (data.session) {
        router.push(redirectPath);
        router.refresh();
      } else {
        setSuccessMessage("تم إنشاء الحساب بنجاح! يرجى تأكيد بريدك الإلكتروني ثم تسجيل الدخول.");
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء المصادقة.");
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const normalizedPhone = phone.trim();
      if (!normalizedPhone.startsWith("+") || normalizedPhone.length < 9) {
        throw new Error("يرجى إدخال رقم الجوال بالصيغة الدولية، مثل: +966500000000");
      }
      if (phoneStep === "request_otp") {
        const { error } = await supabase.auth.signInWithOtp({
          phone: normalizedPhone,
          options: { data: displayName.trim() ? { display_name: displayName.trim() } : undefined },
        });
        if (error) throw new Error(error.message);
        setPhoneStep("verify_otp");
        setSuccessMessage("تم إرسال رمز التحقق SMS إلى رقم جوالك.");
        return;
      }
      const { error } = await supabase.auth.verifyOtp({ phone: normalizedPhone, token: otpCode.trim(), type: "sms" });
      if (error) throw new Error(error.message);
      router.push(redirectPath);
      router.refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "تعذر إتمام التحقق عبر رقم الجوال.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-[#121423] p-6 shadow-2xl sm:p-8">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-extrabold text-white">مرحباً بك في نبض لايف</h1>
        <p className="mt-1.5 text-xs text-slate-400">سجّل دخولك أو أنشئ حساباً جديداً عبر البريد الإلكتروني أو رقم الجوال</p>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-[#09090f] p-1.5">
        <button type="button" onClick={() => { setMethod("email"); setErrorMessage(null); setSuccessMessage(null); }} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${method === "email" ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white shadow" : "text-slate-400 hover:text-white"}`}>
          <Mail className="h-4 w-4" /> البريد الإلكتروني
        </button>
        <button type="button" onClick={() => { setMethod("phone"); setErrorMessage(null); setSuccessMessage(null); }} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${method === "phone" ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white shadow" : "text-slate-400 hover:text-white"}`}>
          <Phone className="h-4 w-4" /> رقم الجوال
        </button>
      </div>

      {errorMessage && (
        <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" /><span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div role="status" className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /><span>{successMessage}</span>
        </div>
      )}

      {method === "email" ? (
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div className="flex items-center justify-center gap-4 border-b border-white/10 pb-3 text-xs font-bold">
            <button type="button" onClick={() => setEmailMode("login")} className={`pb-1 transition ${emailMode === "login" ? "border-b-2 border-pink-500 text-pink-400" : "text-slate-400 hover:text-white"}`}>تسجيل الدخول</button>
            <button type="button" onClick={() => setEmailMode("register")} className={`pb-1 transition ${emailMode === "register" ? "border-b-2 border-pink-500 text-pink-400" : "text-slate-400 hover:text-white"}`}>إنشاء حساب جديد</button>
          </div>
          {emailMode === "register" && (
            <div>
              <label htmlFor="display-name" className="mb-1.5 block text-xs font-semibold text-slate-300">الاسم الظاهر</label>
              <input id="display-name" type="text" required minLength={2} maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="مثال: سارة العتيبي" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-pink-500 focus:outline-none" />
            </div>
          )}
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-slate-300">البريد الإلكتروني</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input id="email" type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="w-full rounded-xl border border-white/10 bg-[#09090f] pe-4 ps-10 py-3 text-sm text-white placeholder:text-slate-500 focus:border-pink-500 focus:outline-none" />
            </div>
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-slate-300">كلمة المرور</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input id="password" type="password" required minLength={6} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-xl border border-white/10 bg-[#09090f] pe-4 ps-10 py-3 text-sm text-white placeholder:text-slate-500 focus:border-pink-500 focus:outline-none" />
            </div>
          </div>
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 py-3 text-sm font-bold text-white shadow-lg shadow-pink-500/20 transition hover:opacity-90 disabled:opacity-50">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : emailMode === "login" ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {emailMode === "login" ? "دخول" : "إنشاء الحساب"}
          </button>
        </form>
      ) : (
        <form onSubmit={handlePhoneSubmit} className="space-y-4">
          <div>
            <label htmlFor="phone-display-name" className="mb-1.5 block text-xs font-semibold text-slate-300">الاسم الظاهر (اختياري للحسابات الجديدة)</label>
            <input id="phone-display-name" type="text" maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="مثال: خالد" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-pink-500 focus:outline-none" />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-xs font-semibold text-slate-300">رقم الجوال بالصيغة الدولية</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input id="phone" type="tel" required dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+966500000000" className="w-full rounded-xl border border-white/10 bg-[#09090f] pe-4 ps-10 py-3 text-sm text-white placeholder:text-slate-500 focus:border-pink-500 focus:outline-none" />
            </div>
          </div>
          {phoneStep === "verify_otp" && (
            <div>
              <label htmlFor="otp" className="mb-1.5 block text-xs font-semibold text-slate-300">رمز التحقق (OTP)</label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input id="otp" type="text" required dir="ltr" inputMode="numeric" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="123456" className="w-full rounded-xl border border-white/10 bg-[#09090f] pe-4 ps-10 py-3 text-sm tracking-widest text-white placeholder:text-slate-500 focus:border-pink-500 focus:outline-none" />
              </div>
            </div>
          )}
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 py-3 text-sm font-bold text-white shadow-lg shadow-pink-500/20 transition hover:opacity-90 disabled:opacity-50">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {phoneStep === "request_otp" ? "إرسال رمز التحقق" : "تأكيد الرمز والدخول"}
          </button>
          {phoneStep === "verify_otp" && (
            <button type="button" onClick={() => setPhoneStep("request_otp")} className="w-full text-center text-xs font-medium text-slate-400 hover:text-white">تغيير رقم الجوال</button>
          )}
        </form>
      )}
    </div>
  );
}
