'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/lib/api';
import { isValidEmail, sanitizeEmailInput } from '@/lib/validation';
import { Mail, Lock, Eye, EyeOff, ArrowRight, ArrowLeft, ShieldCheck, CheckCircle2 } from 'lucide-react';

const SHOWCASE_SLIDES = [
  {
    eyebrow: 'LIFECYCLE INTELLIGENCE',
    titleLead: 'The Intelligent Core of',
    titleAccent: 'Enterprise IT Infrastructure',
    desc: 'Streamlining physical and virtual asset lifecycles, monitoring real-time system performance, and orchestrating secure, automated multi-level workflows.',
    cardTitle: 'Live Infrastructure Snapshot',
    metrics: [
      { value: '99.8%', label: 'Asset Uptime' },
      { value: 'Global', label: 'Multi-Branch' },
      { value: 'MFA', label: 'Zero-Trust Auth' },
    ],
  },
  {
    eyebrow: 'ONBOARDING & PROVISIONING',
    titleLead: 'Zero-Touch Employee',
    titleAccent: 'Onboarding Workflows',
    desc: 'Coordinate HR approvals, corporate email creation, and hardware allocation in one unified 6-step automated pipeline.',
    cardTitle: 'Provisioning Pipeline',
    metrics: [
      { value: '6 Steps', label: 'Automated Flow' },
      { value: '100%', label: 'Audit Tracked' },
      { value: 'Real-Time', label: 'Status Sync' },
    ],
  },
  {
    eyebrow: 'LICENSE GOVERNANCE',
    titleLead: 'Never Miss a Critical',
    titleAccent: 'Software Renewal',
    desc: 'Proactive expiry alerts, seat utilization analytics, and renewal request workflows built for multi-region teams.',
    cardTitle: 'License Compliance',
    metrics: [
      { value: 'Auto', label: 'Expiry Alerts' },
      { value: 'Seats', label: 'Utilization' },
      { value: 'CSV/PDF', label: 'Instant Export' },
    ],
  },
  {
    eyebrow: 'SECURITY & COMPLIANCE',
    titleLead: 'Enterprise RBAC &',
    titleAccent: 'Immutable Audit Trails',
    desc: 'Enforce 2FA, granular role permissions, and scheduled compliance reports delivered directly to leadership.',
    cardTitle: 'Security Posture',
    metrics: [
      { value: 'RBAC', label: 'Granular Scopes' },
      { value: '2FA', label: 'Authenticator' },
      { value: '24/7', label: 'Live Alerts' },
    ],
  },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [accountStatus, setAccountStatus] = useState('idle'); // 'idle' | 'checking' | 'verified' | 'error'
  const [confirmedAccount, setConfirmedAccount] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [activeSlide, setActiveSlide] = useState(0);

  // Flip-to-Forgot-Password states
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotStep, setForgotStep] = useState('email'); // 'email' | 'otp' | 'reset' | 'done'
  const [forgotOtp, setForgotOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState('');
  const otpInputRefs = useRef([]);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);

  // MFA challenge states
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaSetup, setMfaSetup] = useState(false);
  const [qrCode, setQrCode] = useState('');
  // H-03 Fix: mfaSecret is no longer stored/sent from the client.
  // The backend stores the pending TOTP secret in the DB on first setup.
  const [tempToken, setTempToken] = useState('');
  const [otp, setOtp] = useState('');

  const { login, verifyMfaChallenge } = useAuth();
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // Resend OTP cooldown countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const currentSlide = SHOWCASE_SLIDES[activeSlide];

  const verifyIdentifier = async (rawValue = email) => {
    const trimmed = String(rawValue || '').trim();
    if (!trimmed) {
      setAccountStatus('idle');
      setConfirmedAccount(null);
      return false;
    }
    if (trimmed.length < 2) {
      setAccountStatus('error');
      setConfirmedAccount(null);
      setFieldErrors((prev) => ({ ...prev, email: 'Please enter at least 2 characters.' }));
      return false;
    }
    if (trimmed.includes('@') && !isValidEmail(trimmed)) {
      setAccountStatus('error');
      setConfirmedAccount(null);
      setFieldErrors((prev) => ({ ...prev, email: 'Please enter a valid email address (e.g. name@company.com).' }));
      return false;
    }

    setAccountStatus('checking');
    try {
      const data = await authApi.checkEmail({ loginIdentifier: trimmed });
      if (data.exists) {
        setConfirmedAccount(data.user || { email: trimmed, name: trimmed.split('@')[0] });
        setAccountStatus('verified');
        setFieldErrors((prev) => ({ ...prev, email: '' }));
        return true;
      } else {
        setConfirmedAccount(null);
        setAccountStatus('error');
        setFieldErrors((prev) => ({ ...prev, email: data.error || 'No account found with this email or username.' }));
        return false;
      }
    } catch (err) {
      setConfirmedAccount(null);
      setAccountStatus('error');
      setFieldErrors((prev) => ({ ...prev, email: err.data?.error || 'No account found with this email or username.' }));
      return false;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldErrors({ email: 'Email address or username is required.' });
      return;
    }
    if (trimmed.includes('@') && !isValidEmail(trimmed)) {
      setFieldErrors({ email: 'Please enter a valid email address (e.g. name@company.com).' });
      return;
    }
    if (accountStatus !== 'verified') {
      const ok = await verifyIdentifier(trimmed);
      if (!ok) return;
    }
    if (!password) {
      setFieldErrors({ password: 'Password is required.' });
      return;
    }
    if (password.length < 6) {
      setFieldErrors({ password: 'Password must be at least 6 characters.' });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const data = await login(confirmedAccount?.email || email.trim(), password);
      if (data.mfaRequired) {
        setMfaRequired(true);
        setMfaSetup(data.mfaSetup);
        if (data.mfaSetup) {
          setQrCode(data.qrCode);
          // H-03 Fix: secret is no longer returned from the API
        }
        setTempToken(data.tempToken);
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err.data?.error || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (otp.length !== 6) {
      setFieldErrors({ otp: 'Please enter the 6-digit verification code.' });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      // H-03 Fix: No longer pass mfaSecret — backend reads it from DB
      await verifyMfaChallenge(tempToken, otp);
      router.push('/dashboard');
    } catch (err) {
      setError(err.data?.error || 'Invalid authenticator code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');
    const trimmed = forgotEmail.trim();
    if (!trimmed) {
      setFieldErrors({ forgotEmail: 'Email address is required.' });
      return;
    }
    if (!isValidEmail(trimmed)) {
      setFieldErrors({ forgotEmail: 'Please enter a valid email address (e.g. name@company.com).' });
      return;
    }
    setFieldErrors({});
    setForgotLoading(true);
    setResendNotice('');
    try {
      const isResend = forgotStep === 'otp';
      const data = await authApi.forgotPassword({ email: trimmed });
      setForgotOtp('');
      setForgotStep('otp');
      setResendCooldown(data?.retryAfter || 30);
      if (isResend) {
        setResendNotice('A new 6-digit code has been sent to your email.');
      }
      setTimeout(() => otpInputRefs.current[0]?.focus(), 80);
    } catch (err) {
      if (err.data?.retryAfter) {
        setResendCooldown(err.data.retryAfter);
      }
      if (forgotStep === 'otp') {
        setForgotError(err.data?.error || 'Please wait before requesting another code.');
      } else {
        setFieldErrors({ forgotEmail: err.data?.error || 'No account found with this email address.' });
      }
    } finally {
      setForgotLoading(false);
    }
  };

  const handleOtpBoxChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const digits = Array.from({ length: 6 }, (_, i) => forgotOtp[i] || '');
    digits[index] = digit;
    const nextOtp = digits.join('');
    setForgotOtp(nextOtp);
    if (fieldErrors.forgotOtp) setFieldErrors((prev) => ({ ...prev, forgotOtp: '' }));
    if (forgotError) setForgotError('');
    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpBoxKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      const digits = Array.from({ length: 6 }, (_, i) => forgotOtp[i] || '');
      if (digits[index]) {
        digits[index] = '';
        setForgotOtp(digits.join(''));
      } else if (index > 0) {
        digits[index - 1] = '';
        setForgotOtp(digits.join(''));
        otpInputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    setForgotOtp(pasted);
    if (fieldErrors.forgotOtp) setFieldErrors((prev) => ({ ...prev, forgotOtp: '' }));
    const focusIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyResetOtp = async (e) => {
    e.preventDefault();
    setForgotError('');
    if (!/^\d{6}$/.test(forgotOtp)) {
      setFieldErrors({ forgotOtp: 'Please enter the 6-digit verification code.' });
      return;
    }
    setFieldErrors({});
    setForgotLoading(true);
    try {
      await authApi.verifyResetOtp({ email: forgotEmail.trim(), otp: forgotOtp });
      setNewPassword('');
      setConfirmPassword('');
      setForgotStep('reset');
    } catch (err) {
      setForgotError(err.data?.error || 'Invalid or expired verification code.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');
    if (!newPassword) {
      setFieldErrors({ newPassword: 'New password is required.' });
      return;
    }
    if (newPassword.length < 8) {
      setFieldErrors({ newPassword: 'Password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFieldErrors({ confirmPassword: 'Passwords do not match.' });
      return;
    }
    setFieldErrors({});
    setForgotLoading(true);
    try {
      await authApi.resetPassword({
        email: forgotEmail.trim(),
        otp: forgotOtp,
        newPassword
      });
      setForgotStep('done');
    } catch (err) {
      setForgotError(err.data?.error || 'Failed to reset password. Please try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  const openForgotFlip = () => {
    setForgotError('');
    setForgotStep('email');
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setFieldErrors({});
    const targetEmail = confirmedAccount?.email || (isValidEmail(email.trim()) ? email.trim() : '');
    if (targetEmail) setForgotEmail(targetEmail);
    setIsForgotMode(true);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 relative overflow-hidden font-sans">
      {/* Left side: Existing Tech-Mandala + Bg 1B Kinetic Cyber-Core Rings + Option 1 Glass Telemetry */}
      <div className="hidden md:flex md:w-[55%] lg:w-[58%] xl:w-[60%] flex-col justify-between bg-[#071124] p-10 lg:p-12 text-white relative overflow-hidden border-r border-slate-900">
        {/* Subtle grid + aurora glow overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:36px_36px] pointer-events-none" />
        <div className="absolute -top-28 -right-20 w-[440px] h-[440px] rounded-full bg-[radial-gradient(circle,rgba(13,148,136,0.32),transparent_70%)] blur-2xl pointer-events-none animate-pulse" />
        <div className="absolute -bottom-32 -left-20 w-[400px] h-[400px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.22),transparent_70%)] blur-2xl pointer-events-none" />

        {/* Existing Tech Mandala Background with radial fade to eliminate square PNG edges */}
        <div className="absolute top-[46%] left-[54%] -translate-x-1/2 -translate-y-1/2 w-[138%] aspect-square max-w-[980px] pointer-events-none opacity-45 mix-blend-screen select-none [mask-image:radial-gradient(circle,black_42%,transparent_70%)] [-webkit-mask-image:radial-gradient(circle,black_42%,transparent_70%)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/tech_mandala.png"
            alt="Technology Mandala Pattern"
            className="w-full h-full object-contain animate-[spin_180s_linear_infinite]"
          />
        </div>

        {/* Logo Header */}
        <div className="relative z-10 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-white.png" alt="AssetCare" className="h-11 lg:h-12 w-auto object-contain" />
        </div>

        {/* Option 1: Bottom-Left Showcase + Glowing Feature Pills (Leaves Mandala Uncovered) */}
        <div className="relative z-10 max-w-[620px] flex-1 flex flex-col justify-end pb-7">
          <div key={activeSlide} className="transition-all duration-500">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-400">
              {currentSlide.eyebrow}
            </span>
            <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight text-white mt-2.5 leading-[1.15]">
              {currentSlide.titleLead} <br />
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 bg-clip-text text-transparent">
                {currentSlide.titleAccent}
              </span>
            </h2>
            <p className="text-slate-300/90 text-sm mt-3.5 leading-relaxed min-h-[44px]">
              {currentSlide.desc}
            </p>

            {/* Sleek Inline Capability Pills (Single Line) */}
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 mt-5">
              {currentSlide.metrics.map((m) => (
                <div
                  key={m.label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B1730]/75 backdrop-blur-md border border-white/15 text-[11.5px] font-semibold text-slate-200 shadow-sm whitespace-nowrap shrink-0"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00B86B] shadow-[0_0_8px_#00B86B] shrink-0" />
                  <span className="text-white font-bold">{m.value}</span>
                  <span className="text-slate-400 font-medium">{m.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Clickable Auto-Progress Dots */}
          <div className="flex items-center gap-2 mt-5">
            {SHOWCASE_SLIDES.map((_, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setActiveSlide(idx)}
                  className={`h-1.5 rounded-full border-none cursor-pointer relative overflow-hidden transition-all duration-300 ${
                    isActive ? 'w-12 bg-white/20' : 'w-6 bg-white/15 hover:bg-white/30'
                  }`}
                >
                  {isActive && (
                    <span
                      key={`bar-${activeSlide}`}
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-teal-400 to-emerald-400 rounded-full animate-[loginProgress_4.5s_linear_forwards]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Credits / Footer */}
        <div className="relative z-10 flex justify-between items-center text-xs text-slate-400/80 border-t border-white/[0.07] pt-5">
          <span>&copy; 2026 Aux AssetCare Enterprise.</span>
          <a
            href="https://auxinz.io"
            target="_blank"
            rel="noopener noreferrer"
            title="AUXINZ.io - Your Growth Catalyst"
            className="opacity-85 hover:opacity-100 transition-opacity"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/auxinz-logo-white.png"
              alt="AUXINZ.io - Your Growth Catalyst"
              className="h-7 lg:h-8 w-auto object-contain"
            />
          </a>
        </div>

        <style jsx>{`
          @keyframes loginProgress {
            from { width: 0%; }
            to { width: 100%; }
          }
        `}</style>
      </div>

      {/* Right side: Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 md:p-14 bg-white relative z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(16,185,129,0.04),transparent_50%),radial-gradient(circle_at_20%_80%,rgba(56,189,248,0.04),transparent_50%)] pointer-events-none" />
        
        <div className="w-full max-w-[400px] flex flex-col justify-center relative z-10">
          {/* Assetcare Brand Header above Login Form */}
          <div className="flex flex-col items-center md:items-start mb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="AssetCare" className="h-10 sm:h-11 w-auto object-contain mb-1" />
            <p className="md:hidden text-slate-400 text-xs">Enterprise IT Asset Management</p>
          </div>

          {/* 3D Flip Container: Front = Login/MFA, Back = Forgot Password */}
          <div className="[perspective:1400px]">
            <div
              className={`grid grid-cols-1 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] ${
                isForgotMode ? '[transform:rotateY(180deg)]' : ''
              }`}
            >
              {/* FRONT FACE: Login / MFA */}
              <div
                className={`[grid-area:1/1] [backface-visibility:hidden] bg-white ${
                  isForgotMode ? 'pointer-events-none select-none' : ''
                }`}
              >
            {!mfaRequired ? (
              <>
                <div className="mb-7 text-left">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold uppercase tracking-wider mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00B86B]" />
                    Admin Control Portal
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#0B1730] tracking-tight">Welcome Back</h2>
                  <p className="text-slate-500 text-sm mt-1">Sign in to manage assets, licenses, onboarding, and audits.</p>
                </div>

                {error && (
                  <div className="bg-rose-50 text-rose-600 border border-rose-100 p-3.5 rounded-xl text-xs mb-6 flex items-start gap-2.5">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form noValidate onSubmit={handleSubmit} className="space-y-5 text-left">
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">Email or Username</label>
                      {accountStatus === 'checking' && (
                        <span className="text-[11px] font-medium text-slate-400">Checking account...</span>
                      )}
                      {accountStatus === 'verified' && confirmedAccount && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                          <CheckCircle2 size={12} />
                          {confirmedAccount.name}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Mail size={18} className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                        fieldErrors.email ? 'text-rose-400' : accountStatus === 'verified' ? 'text-emerald-500' : 'text-slate-400'
                      }`} />
                      <input
                        className={`w-full px-3.5 py-3 pl-10.5 pr-10 border rounded-xl text-sm text-slate-800 outline-none bg-slate-50/50 hover:bg-slate-50 focus:bg-white placeholder-slate-400 transition-all ${
                          fieldErrors.email
                            ? 'border-rose-400 focus:border-rose-500 focus:shadow-[0_0_0_4px_rgba(244,63,94,0.12)]'
                            : accountStatus === 'verified'
                            ? 'border-emerald-400 focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)]'
                            : 'border-slate-200 focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)]'
                        }`}
                        type="text"
                        placeholder="name@company.com or username"
                        maxLength={100}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value.trimStart());
                          setAccountStatus('idle');
                          setConfirmedAccount(null);
                          if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                          if (error) setError('');
                        }}
                        onBlur={() => {
                          if (email.trim() && accountStatus === 'idle') {
                            verifyIdentifier(email);
                          }
                        }}
                        autoFocus
                      />
                      {accountStatus === 'verified' && (
                        <CheckCircle2 size={17} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#00B86B]" />
                      )}
                    </div>
                    {fieldErrors.email && (
                      <p className="text-[11.5px] font-medium text-rose-600 mt-1.5">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">Password</label>
                      <button
                        type="button"
                        onClick={openForgotFlip}
                        className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline bg-transparent border-none p-0 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock size={18} className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                        fieldErrors.password ? 'text-rose-400' : accountStatus !== 'verified' ? 'text-slate-300' : 'text-slate-400'
                      }`} />
                      <input
                        className={`w-full px-3.5 py-3 pl-10.5 border rounded-xl text-sm outline-none placeholder-slate-400 transition-all ${
                          accountStatus !== 'verified'
                            ? 'bg-slate-100/80 border-slate-200 text-slate-400 cursor-not-allowed'
                            : fieldErrors.password
                            ? 'bg-slate-50/50 text-slate-800 border-rose-400 focus:bg-white focus:border-rose-500 focus:shadow-[0_0_0_4px_rgba(244,63,94,0.12)]'
                            : 'bg-slate-50/50 hover:bg-slate-50 text-slate-800 border-slate-200 focus:bg-white focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)]'
                        }`}
                        type={showPass ? 'text' : 'password'}
                        placeholder={accountStatus === 'verified' ? '••••••••' : 'Verify email or username first'}
                        value={password}
                        readOnly={accountStatus !== 'verified'}
                        onFocus={() => {
                          if (accountStatus !== 'verified' && email.trim() && accountStatus !== 'checking') {
                            verifyIdentifier(email);
                          }
                        }}
                        onChange={(e) => {
                          if (accountStatus !== 'verified') return;
                          setPassword(e.target.value);
                          if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                        }}
                      />
                      <button
                        type="button"
                        disabled={accountStatus !== 'verified'}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 bg-transparent border-none cursor-pointer hover:text-slate-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        onClick={() => setShowPass(!showPass)}
                      >
                        {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-[11.5px] font-medium text-rose-600 mt-1.5">{fieldErrors.password}</p>
                    )}
                  </div>

                  <div className="flex items-center">
                    <label className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/20 focus:ring-2 accent-emerald-500 cursor-pointer"
                      />
                      Remember device for 30 days
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 border-none rounded-xl bg-gradient-to-r from-[#0D9488] to-[#00B86B] text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all shadow-[0_8px_20px_-4px_rgba(0,184,107,0.35)] hover:shadow-[0_12px_24px_-4px_rgba(0,184,107,0.45)] hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={loading || accountStatus !== 'verified'}
                  >
                    {loading ? 'Authenticating...' : 'Sign In to Workspace'}
                    {!loading && <ArrowRight size={16} />}
                  </button>
                </form>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11.5px] text-slate-500 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={13} className="text-emerald-600" />
                    256-bit TLS Encrypted
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-teal-600" />
                    2FA / MFA Ready
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="mb-6 text-left">
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {mfaSetup ? '2-Factor Setup' : '2-Factor Verification'}
                  </h2>
                  <p className="text-slate-500 text-sm mt-1.5 leading-relaxed">
                    {mfaSetup 
                      ? 'Scan the QR code below with your authenticator app to secure your account.' 
                      : 'Please enter the 6-digit verification code from your authenticator app.'}
                  </p>
                </div>

                {error && (
                  <div className="bg-rose-50 text-rose-600 border border-rose-100 p-3.5 rounded-xl text-xs mb-6 flex items-start gap-2.5">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {mfaSetup && qrCode && (
                  <div className="flex flex-col items-center bg-slate-50 border border-slate-100 rounded-2xl p-5 mb-6 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrCode} alt="MFA QR Code" className="w-40 h-40 border border-slate-200 bg-white p-1 rounded-xl shadow-sm" />
                  </div>
                )}

                <form noValidate onSubmit={handleMfaSubmit} className="space-y-5 text-left">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">Verification Code</label>
                    <div className="relative">
                      <Lock size={18} className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${fieldErrors.otp ? 'text-rose-400' : 'text-slate-400'}`} />
                      <input
                        className={`w-full px-3.5 py-3 pl-10.5 border rounded-xl text-sm text-slate-800 outline-none bg-slate-50/50 hover:bg-slate-50 focus:bg-white placeholder-slate-400 transition-all font-bold tracking-[0.25em] text-center ${
                          fieldErrors.otp
                            ? 'border-rose-400 focus:border-rose-500 focus:shadow-[0_0_0_4px_rgba(244,63,94,0.12)]'
                            : 'border-slate-200 focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)]'
                        }`}
                        type="text"
                        maxLength={6}
                        placeholder="000000"
                        value={otp}
                        onChange={(e) => {
                          setOtp(e.target.value.replace(/\D/g, ''));
                          if (fieldErrors.otp) setFieldErrors((prev) => ({ ...prev, otp: '' }));
                        }}
                        autoFocus
                      />
                    </div>
                    {fieldErrors.otp && (
                      <p className="text-[11.5px] font-medium text-rose-600 mt-1.5">{fieldErrors.otp}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 border-none rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all hover:shadow-[0_10px_20px_-5px_rgba(16,185,129,0.3)] active:translate-y-[1px] disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={loading || otp.length !== 6}
                  >
                    {loading ? 'Verifying...' : 'Verify & Sign In'}
                    {!loading && <ArrowRight size={16} />}
                  </button>

                  <button
                    type="button"
                    className="w-full py-2.5 border border-slate-200 rounded-xl bg-transparent hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                    onClick={() => {
                      setMfaRequired(false);
                      setOtp('');
                      setError('');
                    }}
                  >
                    Back to Sign In
                  </button>
                </form>
              </>
            )}
              </div>

              {/* BACK FACE: 6-Digit OTP Forgot Password Flow */}
              <div
                className={`[grid-area:1/1] [backface-visibility:hidden] [transform:rotateY(180deg)] bg-white flex flex-col justify-center ${
                  !isForgotMode ? 'pointer-events-none select-none' : ''
                }`}
              >
                {forgotStep === 'email' && (
                  <>
                    <div className="mb-7 text-left">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 text-[11px] font-bold uppercase tracking-wider mb-3">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                        Account Recovery
                      </div>
                      <h2 className="text-2xl font-extrabold text-[#0B1730] tracking-tight">Forgot Password?</h2>
                      <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                        Enter your registered email to receive a 6-digit verification code.
                      </p>
                    </div>

                    {forgotError && (
                      <div className="bg-rose-50 text-rose-600 border border-rose-100 p-3.5 rounded-xl text-xs mb-6 flex items-start gap-2.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                        <span>{forgotError}</span>
                      </div>
                    )}

                    <form noValidate onSubmit={handleForgotSubmit} className="space-y-5 text-left">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">Email Address</label>
                        <div className="relative">
                          <Mail size={18} className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${fieldErrors.forgotEmail ? 'text-rose-400' : 'text-slate-400'}`} />
                          <input
                            className={`w-full px-3.5 py-3 pl-10.5 border rounded-xl text-sm text-slate-800 outline-none bg-slate-50/50 hover:bg-slate-50 focus:bg-white placeholder-slate-400 transition-all ${
                              fieldErrors.forgotEmail
                                ? 'border-rose-400 focus:border-rose-500 focus:shadow-[0_0_0_4px_rgba(244,63,94,0.12)]'
                                : 'border-slate-200 focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)]'
                            }`}
                            type="email"
                            placeholder="name@company.com"
                            maxLength={100}
                            value={forgotEmail}
                            onChange={(e) => {
                              setForgotEmail(sanitizeEmailInput(e.target.value));
                              if (fieldErrors.forgotEmail) setFieldErrors((prev) => ({ ...prev, forgotEmail: '' }));
                            }}
                          />
                        </div>
                        {fieldErrors.forgotEmail && (
                          <p className="text-[11.5px] font-medium text-rose-600 mt-1.5">{fieldErrors.forgotEmail}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3.5 border-none rounded-xl bg-gradient-to-r from-[#0D9488] to-[#00B86B] text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all shadow-[0_8px_20px_-4px_rgba(0,184,107,0.35)] hover:shadow-[0_12px_24px_-4px_rgba(0,184,107,0.45)] hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={forgotLoading}
                      >
                        {forgotLoading ? 'Sending Code...' : 'Send 6-Digit Code'}
                        {!forgotLoading && <ArrowRight size={16} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsForgotMode(false)}
                        className="w-full py-2.5 border border-slate-200 rounded-xl bg-transparent hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                      >
                        <ArrowLeft size={14} />
                        Back to Sign In
                      </button>
                    </form>
                  </>
                )}

                {forgotStep === 'otp' && (
                  <>
                    <div className="mb-6 text-left">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 text-[11px] font-bold uppercase tracking-wider mb-3">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                        Verify Email Code
                      </div>
                      <h2 className="text-2xl font-extrabold text-[#0B1730] tracking-tight">Enter 6-Digit Code</h2>
                      <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                        We sent a 6-digit verification code to <strong className="text-slate-700">{forgotEmail}</strong>. Valid for 10 minutes.
                      </p>
                    </div>

                    {forgotError && (
                      <div className="bg-rose-50 text-rose-600 border border-rose-100 p-3.5 rounded-xl text-xs mb-5 flex items-start gap-2.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                        <span>{forgotError}</span>
                      </div>
                    )}

                    <form noValidate onSubmit={handleVerifyResetOtp} className="space-y-5 text-left">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">6-Digit OTP</label>
                          {resendCooldown > 0 ? (
                            <span className="text-xs font-medium text-slate-400">
                              Resend in {resendCooldown >= 60 ? `${Math.floor(resendCooldown / 60)}m ${resendCooldown % 60}s` : `${resendCooldown}s`}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={handleForgotSubmit}
                              disabled={forgotLoading}
                              className="text-xs font-semibold text-teal-600 hover:text-teal-700 hover:underline bg-transparent border-none p-0 cursor-pointer disabled:opacity-50"
                            >
                              Resend code
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-6 gap-2 sm:gap-2.5" onPaste={handleOtpPaste}>
                          {[0, 1, 2, 3, 4, 5].map((idx) => {
                            const char = forgotOtp[idx] || '';
                            return (
                              <input
                                key={idx}
                                ref={(el) => { otpInputRefs.current[idx] = el; }}
                                type="text"
                                inputMode="numeric"
                                autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                                maxLength={1}
                                value={char}
                                onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                                onKeyDown={(e) => handleOtpBoxKeyDown(idx, e)}
                                className={`h-12 w-full text-center text-lg font-extrabold rounded-xl border outline-none transition-all ${
                                  fieldErrors.forgotOtp
                                    ? 'border-rose-400 bg-rose-50/40 text-rose-700 focus:border-rose-500 focus:shadow-[0_0_0_4px_rgba(244,63,94,0.12)]'
                                    : char
                                    ? 'border-emerald-500 bg-emerald-50/40 text-[#0B1730] focus:border-emerald-600 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.14)]'
                                    : 'border-slate-200 bg-slate-50/60 text-slate-800 hover:bg-slate-50 focus:bg-white focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.12)]'
                                }`}
                              />
                            );
                          })}
                        </div>
                        {resendNotice && (
                          <p className="text-[11.5px] font-medium text-emerald-600 mt-2">{resendNotice}</p>
                        )}
                        {fieldErrors.forgotOtp && (
                          <p className="text-[11.5px] font-medium text-rose-600 mt-1.5">{fieldErrors.forgotOtp}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3.5 border-none rounded-xl bg-gradient-to-r from-[#0D9488] to-[#00B86B] text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all shadow-[0_8px_20px_-4px_rgba(0,184,107,0.35)] hover:shadow-[0_12px_24px_-4px_rgba(0,184,107,0.45)] hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={forgotLoading}
                      >
                        {forgotLoading ? 'Verifying Code...' : 'Verify Code'}
                        {!forgotLoading && <ArrowRight size={16} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setForgotError('');
                          setForgotStep('email');
                        }}
                        className="w-full py-2.5 border border-slate-200 rounded-xl bg-transparent hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                      >
                        <ArrowLeft size={14} />
                        Change Email
                      </button>
                    </form>
                  </>
                )}

                {forgotStep === 'reset' && (
                  <>
                    <div className="mb-6 text-left">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold uppercase tracking-wider mb-3">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#00B86B]" />
                        Code Verified
                      </div>
                      <h2 className="text-2xl font-extrabold text-[#0B1730] tracking-tight">Set New Password</h2>
                      <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                        Choose a strong password (minimum 8 characters) for <strong className="text-slate-700">{forgotEmail}</strong>.
                      </p>
                    </div>

                    {forgotError && (
                      <div className="bg-rose-50 text-rose-600 border border-rose-100 p-3.5 rounded-xl text-xs mb-5 flex items-start gap-2.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                        <span>{forgotError}</span>
                      </div>
                    )}

                    <form noValidate onSubmit={handleResetPasswordSubmit} className="space-y-4 text-left">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">New Password</label>
                        <div className="relative">
                          <Lock size={18} className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${fieldErrors.newPassword ? 'text-rose-400' : 'text-slate-400'}`} />
                          <input
                            className={`w-full px-3.5 py-3 pl-10.5 border rounded-xl text-sm text-slate-800 outline-none bg-slate-50/50 hover:bg-slate-50 focus:bg-white placeholder-slate-400 transition-all ${
                              fieldErrors.newPassword
                                ? 'border-rose-400 focus:border-rose-500 focus:shadow-[0_0_0_4px_rgba(244,63,94,0.12)]'
                                : 'border-slate-200 focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)]'
                            }`}
                            type={showNewPass ? 'text' : 'password'}
                            placeholder="Min. 8 characters"
                            value={newPassword}
                            onChange={(e) => {
                              setNewPassword(e.target.value);
                              if (fieldErrors.newPassword) setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                            }}
                          />
                          <button
                            type="button"
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 bg-transparent border-none cursor-pointer hover:text-slate-600 transition-colors"
                            onClick={() => setShowNewPass(!showNewPass)}
                          >
                            {showNewPass ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                        {fieldErrors.newPassword && (
                          <p className="text-[11.5px] font-medium text-rose-600 mt-1.5">{fieldErrors.newPassword}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">Confirm Password</label>
                        <div className="relative">
                          <Lock size={18} className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${fieldErrors.confirmPassword ? 'text-rose-400' : 'text-slate-400'}`} />
                          <input
                            className={`w-full px-3.5 py-3 pl-10.5 border rounded-xl text-sm text-slate-800 outline-none bg-slate-50/50 hover:bg-slate-50 focus:bg-white placeholder-slate-400 transition-all ${
                              fieldErrors.confirmPassword
                                ? 'border-rose-400 focus:border-rose-500 focus:shadow-[0_0_0_4px_rgba(244,63,94,0.12)]'
                                : 'border-slate-200 focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)]'
                            }`}
                            type={showNewPass ? 'text' : 'password'}
                            placeholder="Re-enter new password"
                            value={confirmPassword}
                            onChange={(e) => {
                              setConfirmPassword(e.target.value);
                              if (fieldErrors.confirmPassword) setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                            }}
                          />
                        </div>
                        {fieldErrors.confirmPassword && (
                          <p className="text-[11.5px] font-medium text-rose-600 mt-1.5">{fieldErrors.confirmPassword}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3.5 border-none rounded-xl bg-gradient-to-r from-[#0D9488] to-[#00B86B] text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all shadow-[0_8px_20px_-4px_rgba(0,184,107,0.35)] hover:shadow-[0_12px_24px_-4px_rgba(0,184,107,0.45)] hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={forgotLoading}
                      >
                        {forgotLoading ? 'Updating Password...' : 'Reset Password'}
                        {!forgotLoading && <ArrowRight size={16} />}
                      </button>
                    </form>
                  </>
                )}

                {forgotStep === 'done' && (
                  <div className="text-center py-4">
                    <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center text-[#00B86B] mx-auto mb-5 shadow-sm">
                      <CheckCircle2 size={32} />
                    </div>
                    <h2 className="text-2xl font-extrabold text-[#0B1730] tracking-tight">Password Updated!</h2>
                    <p className="text-slate-500 text-sm mt-2.5 leading-relaxed">
                      Your password has been reset successfully. You can now sign in with your new password.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotMode(false);
                        setForgotStep('email');
                        setPassword('');
                      }}
                      className="mt-7 w-full py-3.5 border-none rounded-xl bg-gradient-to-r from-[#0D9488] to-[#00B86B] text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-2 shadow-[0_8px_20px_-4px_rgba(0,184,107,0.35)] transition-all"
                    >
                      <ArrowLeft size={15} />
                      Back to Sign In
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400 mt-16 text-center">&copy; 2026 Aux AssetCare. Enterprise-grade IT Asset Management.</p>
        </div>
      </div>
    </div>
  );
}
