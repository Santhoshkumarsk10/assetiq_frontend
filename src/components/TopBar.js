'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useLanguage } from '@/context/LanguageContext';
import { notificationApi } from '@/lib/api';
import { socket } from '@/lib/socket';
import { Bell, Globe, X, CheckCheck, AlertTriangle, RefreshCw, CheckCircle, XCircle, Info, Menu, ChevronDown, Check } from 'lucide-react';
import CountryFlag from '@/components/CountryFlag';
import QuickActions from '@/components/QuickActions';

const languagesList = [
  { code: 'en', label: 'English', sub: 'Default', country: 'gb' },
  { code: 'hi', label: 'हिन्दी', sub: 'Hindi', country: 'in' },
  { code: 'ta', label: 'தமிழ்', sub: 'Tamil', country: 'in' },
  { code: 'ms', label: 'Melayu', sub: 'Malay', country: 'my' },
  { code: 'sw', label: 'Kiswahili', sub: 'Swahili', country: 'ke' },
  { code: 'ar', label: 'العربية', sub: 'Arabic', country: 'ae' },
];

const notifTypeConfig = {
  license_expired: { icon: AlertTriangle, color: 'text-rose-500', bg: 'bg-rose-50' },
  renewal_submitted: { icon: RefreshCw, color: 'text-blue-500', bg: 'bg-blue-50' },
  renewal_approved: { icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  renewal_rejected: { icon: XCircle, color: 'text-rose-500', bg: 'bg-rose-50' },
  user_notify: { icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  ticket_raised: { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-50' },
  ticket_assigned: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50' },
  ticket_resolved: { icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  ticket_closed: { icon: CheckCircle, color: 'text-slate-500', bg: 'bg-slate-50' },
  ticket_cancelled: { icon: XCircle, color: 'text-rose-500', bg: 'bg-rose-50' },
  ticket_comment: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50' },
  ticket_update: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50' },
  info: { icon: Info, color: 'text-slate-400', bg: 'bg-slate-50' },
};

function timeAgo(dateStr) {
  if (!dateStr) return 'just now';
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return 'just now';
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function TopBar({ isOpen, toggleSidebar }) {
  const { user, logout } = useAuth();
  const { language, changeLanguage, t } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showLangDropdown, setShowLangDropdown] = useState(false);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropRef = useRef(null);
  const langDropRef = useRef(null);
  const notifDropRef = useRef(null);

  const loadNotifications = useCallback(async (force = false) => {
    try {
      if (typeof window !== 'undefined') {
        const cachedData = localStorage.getItem('cached_notifications');
        const cachedTime = localStorage.getItem('cached_notifications_time');
        
        if (!force && cachedData && cachedTime && (Date.now() - parseInt(cachedTime, 10) < 60 * 1000)) {
          const parsed = JSON.parse(cachedData);
          setNotifications(parsed.notifications || []);
          setUnreadCount(parsed.unreadCount || 0);
          return;
        }
      }

      const data = await notificationApi.list();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);

      if (typeof window !== 'undefined') {
        localStorage.setItem('cached_notifications', JSON.stringify(data));
        localStorage.setItem('cached_notifications_time', Date.now().toString());
      }
    } catch (e) {
      // Silently fail – non-critical
    }
  }, []);

  useEffect(() => {
    loadNotifications();

    // Join user-specific socket room for live notification push
    if (user?.id && socket) {
      socket.emit('join_user_room', user.id);
      socket.on('new_notification', (notif) => {
        setNotifications(prev => {
          const updated = [notif, ...prev];
          if (typeof window !== 'undefined') {
            const cached = localStorage.getItem('cached_notifications');
            if (cached) {
              const parsed = JSON.parse(cached);
              parsed.notifications = [notif, ...(parsed.notifications || [])];
              parsed.unreadCount = (parsed.unreadCount || 0) + 1;
              localStorage.setItem('cached_notifications', JSON.stringify(parsed));
            }
          }
          return updated;
        });
        setUnreadCount(prev => prev + 1);
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(notif.title || 'Assetcare Notification', {
              body: notif.message || '',
              icon: '/icon.png',
              tag: notif.id ? `assetcare-notif-${notif.id}` : undefined,
            });
          } catch {}
        }
      });
    }

    // Poll every 2 minutes as fallback
    const interval = setInterval(() => loadNotifications(true), 2 * 60 * 1000);
    return () => {
      clearInterval(interval);
      if (socket) socket.off('new_notification');
    };
  }, [user?.id, loadNotifications]);

  useEffect(() => {
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setShowDropdown(false);
      if (langDropRef.current && !langDropRef.current.contains(e.target)) setShowLangDropdown(false);
      if (notifDropRef.current && !notifDropRef.current.contains(e.target)) setShowNotifDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, []);

  const initials = user?.name ? user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) : '??';

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markRead({ mark_all: true });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cached_notifications_time');
      }
    } catch (e) { /* silent */ }
  };

  const handleMarkOneRead = async (id) => {
    try {
      await notificationApi.markRead({ notification_id: id });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cached_notifications_time');
      }
    } catch (e) { /* silent */ }
  };

  const currentLanguageObject = languagesList.find(l => l.code === language) || languagesList[0];

  const routeCrumbMap = {
    '/dashboard': { label: t('dashboard') },
    '/assets': { label: t('assetsManagement') },
    '/license': { label: t('licenseManagement') },
    '/locations': { label: t('locations') },
    '/users': { label: t('users') },
    '/onboarding': { label: t('userOnboarding') },
    '/roles-permissions': { label: t('rolesPermissions') },
    '/audit-logs': { label: t('auditLogs') },
    '/reports': { label: t('reports') },
    '/reports/inventory': { parent: t('reports'), label: t('Asset Inventory Summary') },
    '/reports/allocations': { parent: t('reports'), label: t('Asset In-Out Reports') },
    '/reports/tickets': { parent: t('reports'), label: t('Tickets Reports') },
    '/reports/licenses': { parent: t('reports'), label: t('License Reports') },
    '/reports/audit': { parent: t('reports'), label: t('auditLogs') },
    '/reports/custom-builder': { parent: t('reports'), label: t('Custom Report Builder') },
    '/reports/schedules': { parent: t('reports'), label: t('Scheduled Reports') },
    '/tickets': { label: t('supportTicketing') },
    '/profile': { label: t('profile') },
  };
  const crumb = routeCrumbMap[pathname] || { label: t('dashboard') };

  return (
    <header className={`fixed top-0 right-0 h-[68px] bg-white border-b border-[#e4eaf2] flex items-center justify-between px-4 sm:px-6 lg:px-8 z-[90] transition-all duration-300 ease-[cubic-bezier(.4,0,.2,1)] ${
      isOpen ? 'left-0 lg:left-[268px]' : 'left-0 lg:left-[78px]'
    }`}>
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={toggleSidebar}
          className="lg:hidden w-10 h-10 rounded-[12px] border border-[#e4eaf2] bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-center shrink-0"
          aria-label="Toggle navigation menu"
          title="Toggle Navigation"
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="hidden lg:flex items-center gap-1.5 text-[13.5px] font-semibold text-[#64748b] truncate">
          <span>Assetcare</span>
          <span className="text-slate-300">/</span>
          {crumb.parent && (
            <>
              <span>{crumb.parent}</span>
              <span className="text-slate-300">/</span>
            </>
          )}
          <b className="text-[#0f172a] font-bold">{crumb.label}</b>
        </div>
      </div>
      <div className="flex items-center gap-3 sm:gap-3.5">
        {/* Quick Actions (HRMS style) */}
        <QuickActions />

        {/* Language Selector (Option 5: Hover-Expandable Pill) */}
        <div ref={langDropRef} className="relative">
          <button
            type="button"
            onClick={() => setShowLangDropdown(!showLangDropdown)}
            aria-expanded={showLangDropdown}
            aria-label={t('language')}
            className={`group inline-flex items-center justify-center h-9 px-2.5 hover:px-3.5 rounded-xl border transition-all duration-300 ease-out cursor-pointer text-xs font-semibold overflow-hidden ${
              showLangDropdown
                ? 'px-3.5 border-emerald-500 bg-emerald-50/50 text-emerald-800 ring-2 ring-emerald-500/15'
                : 'border-slate-200 bg-slate-50/70 hover:bg-white hover:border-emerald-400 text-slate-700'
            }`}
          >
            <span className="font-mono text-[11px] font-bold text-emerald-700 shrink-0">
              {currentLanguageObject?.code?.toUpperCase()}
            </span>
            <span
              className={`hidden sm:inline-block overflow-hidden whitespace-nowrap transition-all duration-300 ease-out ${
                showLangDropdown
                  ? 'max-w-[100px] opacity-100 ml-1.5'
                  : 'max-w-0 opacity-0 group-hover:max-w-[100px] group-hover:opacity-100 group-hover:ml-1.5'
              }`}
            >
              {currentLanguageObject?.label}
            </span>
            <ChevronDown
              size={13}
              className={`ml-1 shrink-0 text-slate-400 transition-transform duration-200 ${
                showLangDropdown ? 'rotate-180 text-emerald-600' : ''
              }`}
            />
          </button>
          {showLangDropdown && (
            <div className="absolute top-11 right-0 bg-white border border-slate-200/90 rounded-2xl shadow-[0_18px_38px_-12px_rgba(15,23,42,0.18)] w-[290px] sm:w-[315px] z-[200] p-3 animate-tab-in">
              <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t('language')}
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
                  {languagesList.length} locales
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {languagesList.map((lang) => {
                  const isSelected = language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        isSelected
                          ? 'border-emerald-300 bg-emerald-50/75 text-emerald-900 shadow-2xs'
                          : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100/70 hover:border-slate-200 text-slate-800'
                      }`}
                      onClick={() => {
                        changeLanguage(lang.code);
                        setShowLangDropdown(false);
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          {lang.code.toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold leading-tight truncate flex items-center gap-1">
                            <span className="truncate">{lang.label}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-normal leading-tight truncate mt-0.5">
                            {lang.sub}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Notification Bell */}
        <div ref={notifDropRef} className="relative">
          <button
            onClick={async () => {
              const next = !showNotifDropdown;
              setShowNotifDropdown(next);
              if (next) {
                loadNotifications(true);
                if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
                  try {
                    const perm = await Notification.requestPermission();
                    if (perm === 'granted') {
                      const { requestForToken } = await import('@/lib/firebase');
                      const { userApi } = await import('@/lib/api');
                      const token = await requestForToken();
                      if (token && localStorage.getItem('last_fcm_token') !== token) {
                        await userApi.updateFcmToken(token);
                        localStorage.setItem('last_fcm_token', token);
                      }
                    }
                  } catch {}
                }
              }
            }}
            className="relative w-[34px] h-[34px] p-0 flex items-center justify-center rounded-lg border-none bg-transparent cursor-pointer text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 leading-none">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifDropdown && (
            <>
              {/* Mobile backdrop */}
              <div
                className="fixed inset-0 top-[60px] bg-slate-900/20 backdrop-blur-[1px] sm:hidden z-[190]"
                onClick={() => setShowNotifDropdown(false)}
              />
              <div className="fixed inset-x-3 top-[64px] sm:inset-x-auto sm:top-11 sm:right-0 sm:absolute w-auto sm:w-[380px] max-w-lg sm:max-w-none mx-auto sm:mx-0 bg-white border border-slate-200 rounded-xl shadow-xl z-[200] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Bell size={15} className="text-slate-500" />
                    <span className="text-sm font-semibold text-slate-800">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="bg-rose-100 text-rose-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{unreadCount} new</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium cursor-pointer border-none bg-transparent"
                      >
                        <CheckCheck size={13} /> Mark all read
                      </button>
                    )}
                    <button
                      onClick={() => setShowNotifDropdown(false)}
                      className="text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer p-1"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                {/* Notification list */}
                <div className="max-h-[calc(100vh-140px)] sm:max-h-[380px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-slate-400 gap-2">
                      <Bell size={30} className="opacity-30" />
                      <p className="text-sm">No notifications yet</p>
                    </div>
                  ) : (
                    notifications.map((notif) => {
                      const cfg = notifTypeConfig[notif.type] || notifTypeConfig.info;
                      const Icon = cfg.icon;
                      return (
                        <div
                          key={notif.id}
                          className={`flex gap-3 px-4 py-3 border-b border-slate-50 cursor-pointer hover:bg-slate-50 transition-colors ${!notif.is_read ? 'bg-blue-50/40' : ''}`}
                          onClick={() => !notif.is_read && handleMarkOneRead(notif.id)}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${cfg.bg}`}>
                            <Icon size={15} className={cfg.color} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-semibold text-slate-800 leading-snug ${!notif.is_read ? 'font-bold' : ''}`}>
                              {notif.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed line-clamp-2">{notif.message}</p>
                            <p className="text-[10px] text-slate-400 mt-1">{timeAgo(notif.created_at || notif.createdAt)}</p>
                          </div>
                          {!notif.is_read && (
                            <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 mt-2" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Avatar / Profile Dropdown */}
        <div ref={dropRef} className="relative">
          <button
            type="button"
            className="h-9 pl-1.5 pr-2 sm:pr-3 rounded-full border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 flex items-center gap-2 cursor-pointer transition-colors"
            onClick={() => setShowDropdown(!showDropdown)}
          >
            <div className="relative w-6 h-6 rounded-full bg-[#0B1730] text-white font-bold text-[10px] grid place-items-center shrink-0">
              {initials}
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-slate-700 max-w-[90px] truncate">
              {user?.name?.split(' ')[0] || 'Admin'}
            </span>
          </button>
          {showDropdown && (
            <div className="absolute top-11 right-0 bg-white border border-slate-200 rounded-lg shadow-lg min-w-[200px] z-[200] py-2">
              <div className="px-4 py-2.5 border-b border-slate-100 text-xs">
                <strong className="block text-slate-800 font-bold">{user?.name || 'User'}</strong>
                <span className="text-slate-400 text-[11px]">{user?.email || ''}</span>
              </div>
              <button
                className="block px-4 py-2 text-sm text-slate-600 cursor-pointer w-full text-left hover:bg-slate-50 hover:text-slate-900 bg-transparent border-none"
                onClick={() => { setShowDropdown(false); router.push('/profile'); }}
              >
                {t('profile')}
              </button>
              <button
                className="block px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer w-full text-left bg-transparent border-none"
                onClick={handleLogout}
              >
                {t('logout')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
