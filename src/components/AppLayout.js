'use client';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import PageLoader from '@/components/PageLoader';
import SessionIdleModal from '@/components/SessionIdleModal';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';

const routePermissions = {
  '/roles-permissions': ['role.list'],
  '/audit-logs': ['auditlog.list'],
  '/locations': ['location.list'],
  '/users': ['user.list'],
  '/assets': ['asset.list'],
  '/onboarding': ['onboarding.list', 'email_request.list']
};

export default function AppLayout({ children }) {
  const { isAuthenticated, loading, user } = useAuth();
  const { isAuxinzio, isDark } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Global listener to prevent background scrolling when any modal, filter sheet, or popup is visible
  useEffect(() => {
    if (typeof document === 'undefined') return;

    let isLockedByObserver = false;

    const overlaySelector = [
      '.animate-sheet-fade-in',
      '.animate-sheet-slide-up',
      '[role="dialog"]',
      '.fixed.inset-0.z-\\[500\\]',
      '.fixed.inset-0.z-\\[1000\\]',
      '.fixed.inset-0.z-\\[10000\\]',
      '.fixed.inset-0.bg-black\\/50',
      '.fixed.inset-0.bg-black\\/40',
      '.fixed.inset-0.bg-slate-900\\/60',
      '.fixed.inset-0.bg-slate-900\\/40'
    ].join(', ');

    const checkOverlays = () => {
      const elements = document.querySelectorAll(overlaySelector);
      let visibleOverlay = false;
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        if (el.classList.contains('invisible') || el.classList.contains('opacity-0')) {
          continue;
        }
        visibleOverlay = true;
        break;
      }

      if (visibleOverlay && !isLockedByObserver) {
        lockScroll();
        isLockedByObserver = true;
      } else if (!visibleOverlay && isLockedByObserver) {
        unlockScroll();
        isLockedByObserver = false;
      }
    };

    checkOverlays();

    let rafId = null;
    const scheduleCheck = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        checkOverlays();
      });
    };

    const observer = new MutationObserver(scheduleCheck);

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style']
    });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer.disconnect();
      if (isLockedByObserver) {
        unlockScroll();
      }
    };
  }, []);

  // Register Firebase Service Worker
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/firebase-messaging-sw.js')
      .then((registration) => {
        console.log('[SW] Service worker registered successfully:', registration.scope);
      })
      .catch((err) => {
        console.error('[SW ERROR] Service worker registration failed:', err);
      });
  }, []);

  // Request FCM token when authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      const fetchFcmToken = async () => {
        try {
          const { requestForToken } = await import('@/lib/firebase');
          const token = await requestForToken();
          if (token) {
            const cachedToken = localStorage.getItem('last_fcm_token');
            if (cachedToken !== token) {
              const { userApi } = await import('@/lib/api');
              await userApi.updateFcmToken(token);
              localStorage.setItem('last_fcm_token', token);
              console.log('[FIREBASE] Registered FCM Token on backend.');
            } else {
              console.log('[FIREBASE] FCM Token is already up-to-date (cached locally).');
            }
          }
        } catch (err) {
          console.error('[FCM REGISTRATION ERROR]', err);
        }
      };
      // Short delay to let Service Worker get ready
      const timer = setTimeout(fetchFcmToken, 2000);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, user]);

  // Listen for foreground Firebase Cloud Messages and display native system alerts
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    let unsubscribe = () => {};

    const setupListener = async () => {
      try {
        const { registerOnMessage } = await import('@/lib/firebase');
        unsubscribe = registerOnMessage((payload) => {
          console.log('[FIREBASE] Foreground message received: ', payload);
          if (payload && payload.notification) {
            // Show native OS/system notification
            if (Notification.permission === 'granted') {
              new Notification(payload.notification.title, {
                body: payload.notification.body,
                icon: '/icon.png'
              });
            }
          }
        });
      } catch (err) {
        console.error('[FCM FOREGROUND LISTENER ERROR]', err);
      }
    };

    setupListener();

    return () => {
      unsubscribe();
    };
  }, [isAuthenticated, user]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      } else {
        try {
          setSidebarOpen(localStorage.getItem('assetcare_sb_rail') !== '1');
        } catch (e) {
          setSidebarOpen(true);
        }
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleToggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        try {
          localStorage.setItem('assetcare_sb_rail', next ? '0' : '1');
        } catch (e) { /* silent */ }
      }
      return next;
    });
  };

  useEffect(() => {
    if (!loading) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (user) {
        const permissions = user.permissions || [];
        // Find matching restricted path
        const matchPath = Object.keys(routePermissions).find(path => 
          pathname === path || pathname.startsWith(path + '/')
        );
        if (matchPath) {
          const allowedPermissions = routePermissions[matchPath];
          const hasAccess = allowedPermissions.some(p => permissions.includes(p));
          if (!hasAccess) {
            router.push('/dashboard');
          }
        }
      }
    }
  }, [loading, isAuthenticated, user, pathname, router]);

  if (loading) {
    return <PageLoader fullScreen label="Loading..." />;
  }

  if (!isAuthenticated) return null;

  return (
    <div className={`flex min-h-screen ${isAuxinzio ? 'bg-[#f3f6fb]' : isDark ? 'bg-[#0F1115]' : 'bg-slate-50'}`}>
      <Sidebar isOpen={sidebarOpen} toggleSidebar={handleToggleSidebar} setSidebarOpen={setSidebarOpen} />
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-[95] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <TopBar isOpen={sidebarOpen} toggleSidebar={handleToggleSidebar} />
      <main className={`flex-1 pt-[68px] max-w-full overflow-x-hidden transition-all duration-300 ease-[cubic-bezier(.4,0,.2,1)] ${
        sidebarOpen ? 'ml-0 lg:ml-[268px]' : 'ml-0 lg:ml-[78px]'
      }`}>
        <div key={pathname} className="px-4 py-2.5 sm:px-6 sm:py-3 lg:px-8 lg:py-3 max-w-full min-h-[calc(100vh-68px)] flex flex-col animate-page-enter">{children}</div>
      </main>
      <SessionIdleModal />
    </div>
  );
}
