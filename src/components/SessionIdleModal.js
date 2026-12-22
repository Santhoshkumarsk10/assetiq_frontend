'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/lib/api';
import { Clock, LogOut, RefreshCw } from 'lucide-react';

const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes of inactivity
const COUNTDOWN_SECONDS = 60; // 60s grace period before auto-logout
const ACTIVITY_STORAGE_KEY = 'assetcare_last_activity';

export default function SessionIdleModal() {
  const { isAuthenticated, logout, updateLocalUser } = useAuth();
  const router = useRouter();

  const [showPrompt, setShowPrompt] = useState(false);
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [continuing, setContinuing] = useState(false);

  const lastActivityRef = useRef(Date.now());
  const lastWriteRef = useRef(0);
  const showPromptRef = useRef(false);

  useEffect(() => {
    showPromptRef.current = showPrompt;
  }, [showPrompt]);

  const handleLogout = useCallback(async () => {
    setShowPrompt(false);
    await logout();
    router.push('/login');
  }, [logout, router]);

  const handleContinue = useCallback(async () => {
    setContinuing(true);
    try {
      const data = await authApi.me();
      if (data?.user) {
        updateLocalUser(data.user);
        const now = Date.now();
        lastActivityRef.current = now;
        try {
          localStorage.setItem(ACTIVITY_STORAGE_KEY, String(now));
        } catch { /* silent */ }
        setShowPrompt(false);
        setCountdown(COUNTDOWN_SECONDS);
      } else {
        await handleLogout();
      }
    } catch {
      // Backend session already expired -> log out cleanly
      await handleLogout();
    } finally {
      setContinuing(false);
    }
  }, [updateLocalUser, handleLogout]);

  // Track user activity (throttled) and sync across tabs
  useEffect(() => {
    if (!isAuthenticated) return;

    const now = Date.now();
    lastActivityRef.current = now;
    try {
      localStorage.setItem(ACTIVITY_STORAGE_KEY, String(now));
    } catch { /* silent */ }

    const recordActivity = () => {
      if (showPromptRef.current) return;
      const t = Date.now();
      lastActivityRef.current = t;
      if (t - lastWriteRef.current > 2000) {
        lastWriteRef.current = t;
        try {
          localStorage.setItem(ACTIVITY_STORAGE_KEY, String(t));
        } catch { /* silent */ }
      }
    };

    const onStorage = (e) => {
      if (e.key === ACTIVITY_STORAGE_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (!Number.isNaN(ts) && ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
          if (showPromptRef.current) {
            setShowPrompt(false);
            setCountdown(COUNTDOWN_SECONDS);
          }
        }
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((ev) => window.addEventListener(ev, recordActivity, { passive: true }));
    window.addEventListener('storage', onStorage);

    const idleChecker = setInterval(() => {
      if (showPromptRef.current) return;
      if (Date.now() - lastActivityRef.current >= IDLE_TIMEOUT_MS) {
        setCountdown(COUNTDOWN_SECONDS);
        setShowPrompt(true);
      }
    }, 5000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, recordActivity));
      window.removeEventListener('storage', onStorage);
      clearInterval(idleChecker);
    };
  }, [isAuthenticated]);

  // Countdown timer when prompt is visible
  useEffect(() => {
    if (!showPrompt) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleLogout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [showPrompt, handleLogout]);

  const [rendered, setRendered] = useState(false);
  const [visible, setVisible] = useState(false);
  const isDialogOpen = isAuthenticated && showPrompt;

  useEffect(() => {
    if (isDialogOpen) {
      setRendered(true);
      const openTimer = setTimeout(() => setVisible(true), 20);
      return () => clearTimeout(openTimer);
    }
    setVisible(false);
    const closeTimer = setTimeout(() => setRendered(false), 260);
    return () => clearTimeout(closeTimer);
  }, [isDialogOpen]);

  if (!rendered) return null;

  return (
    <div
      className={`fixed inset-0 z-[10000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity duration-[260ms] ease-out ${
        visible ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-idle-title"
    >
      <div
        className={`bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden transform transition-all duration-[260ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          visible ? "scale-100 opacity-100 translate-y-0" : "scale-95 opacity-0 translate-y-3"
        }`}
      >
        {/* Assetcare Navy Header */}
        <div className="bg-[#0B1730] px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Clock size={16} />
            </div>
            <div>
              <h2 id="session-idle-title" className="text-sm font-bold text-white leading-tight">
                Session Inactive
              </h2>
              <p className="text-[11px] text-slate-300">Inactivity protection</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 font-mono text-xs font-bold border border-amber-400/30 tabular-nums">
            {countdown}s
          </span>
        </div>

        {/* Circular Ring Countdown Body */}
        <div className="p-6 text-center">
          <div className="mx-auto relative w-24 h-24 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
              <defs>
                <linearGradient id="idleRingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="50%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#F43F5E" />
                </linearGradient>
              </defs>
              <circle cx="48" cy="48" r="40" fill="none" stroke="#F1F5F9" strokeWidth="7" />
              <circle
                cx="48"
                cy="48"
                r="40"
                fill="none"
                stroke="url(#idleRingGradient)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="251.3"
                strokeDashoffset={(251.3 * (1 - countdown / COUNTDOWN_SECONDS)).toFixed(1)}
                style={{ transition: 'stroke-dashoffset 0.9s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-bold font-mono text-slate-900 tabular-nums leading-none">
                {countdown}s
              </span>
              <span className="text-[10px] font-medium text-slate-400 mt-1">remaining</span>
            </div>
          </div>

          <h3 className="mt-4 text-base font-bold text-slate-900">Still there?</h3>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            You&apos;ve been inactive for a while. Click <strong className="text-slate-700">Continue Session</strong> to keep your workspace open.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleLogout}
              disabled={continuing}
              className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer transition-colors disabled:opacity-50"
            >
              <LogOut size={15} />
              Log Out
            </button>
            <button
              type="button"
              onClick={handleContinue}
              disabled={continuing}
              className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold border-none bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-colors shadow-xs disabled:opacity-60"
            >
              <RefreshCw size={15} className={continuing ? 'animate-spin' : ''} />
              {continuing ? 'Continuing...' : 'Continue Session'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

