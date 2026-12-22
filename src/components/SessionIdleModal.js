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
        className={`bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-5 transform transition-all duration-[260ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          visible ? "scale-100 opacity-100 translate-y-0" : "scale-95 opacity-0 translate-y-3"
        }`}
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 grid place-items-center shrink-0">
            <Clock size={24} />
          </div>
          <div className="min-w-0">
            <h2 id="session-idle-title" className="text-lg font-bold text-slate-900">
              Session Inactive
            </h2>
            <p className="text-sm text-slate-500 mt-1 leading-relaxed">
              You&apos;ve been inactive for a while. Do you want to continue your session or log out?
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-600">
          <span>Auto-logout in</span>
          <span className="font-bold text-amber-600 tabular-nums">{countdown}s</span>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleLogout}
            disabled={continuing}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer transition-colors disabled:opacity-50"
          >
            <LogOut size={16} />
            Log Out
          </button>
          <button
            type="button"
            onClick={handleContinue}
            disabled={continuing}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold border-none bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-colors shadow-xs disabled:opacity-60"
          >
            <RefreshCw size={16} className={continuing ? 'animate-spin' : ''} />
            {continuing ? 'Continuing...' : 'Continue Session'}
          </button>
        </div>
      </div>
    </div>
  );
}

