'use client';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import {
  Zap, Search, X, Plus, Check, RotateCcw, ArrowLeft,
  LayoutDashboard, Package, KeyRound, MapPin, Users, UserCheck,
  Shield, ClipboardList, BarChart2, Ticket, User, FileSpreadsheet
} from 'lucide-react';

const ALL_SHORTCUTS = [
  { href: '/dashboard', labelKey: 'dashboard', desc: 'Overview & analytics', icon: LayoutDashboard, color: 'from-teal-500 to-emerald-600', permissions: [] },
  { href: '/assets', labelKey: 'assets', desc: 'Manage & allocate assets', icon: Package, color: 'from-blue-500 to-indigo-600', permissions: ['asset.list'] },
  { href: '/license', labelKey: 'license', desc: 'Software licenses & renewals', icon: KeyRound, color: 'from-amber-500 to-orange-600', permissions: ['asset.list'] },
  { href: '/tickets', labelKey: 'tickets', desc: 'Support & issue tracking', icon: Ticket, color: 'from-rose-500 to-pink-600', permissions: ['ticket.list'] },
  { href: '/onboarding', labelKey: 'onboarding', desc: 'Employee onboarding queue', icon: UserCheck, color: 'from-emerald-500 to-teal-600', permissions: ['onboarding.list', 'email_request.list'] },
  { href: '/users', labelKey: 'users', desc: 'Directory & offboarding', icon: Users, color: 'from-violet-500 to-purple-600', permissions: ['user.list'] },
  { href: '/locations', labelKey: 'locations', desc: 'Offices & branches', icon: MapPin, color: 'from-cyan-500 to-sky-600', permissions: ['location.list'] },
  { href: '/roles-permissions', labelKey: 'rolesPermissions', desc: 'Access control & roles', icon: Shield, color: 'from-indigo-500 to-blue-600', permissions: ['role.list'] },
  { href: '/reports', labelKey: 'reports', desc: 'Inventory, license & audit reports', icon: BarChart2, color: 'from-teal-500 to-cyan-600', permissions: ['asset.list'] },
  { href: '/audit-logs', labelKey: 'auditLogs', desc: 'System activity trail', icon: ClipboardList, color: 'from-slate-600 to-slate-800', permissions: ['auditlog.list'] },
  { href: '/profile', labelKey: 'profile', desc: 'Account & MFA settings', icon: User, color: 'from-emerald-600 to-green-700', permissions: [] },
  { href: '/reports/inventory', labelKey: 'Asset Inventory Summary', desc: 'Hardware & stock report', icon: FileSpreadsheet, color: 'from-emerald-500 to-teal-600', permissions: ['asset.list'] },
  { href: '/reports/allocations', labelKey: 'Asset In-Out Reports', desc: 'Allocation history report', icon: FileSpreadsheet, color: 'from-blue-500 to-sky-600', permissions: ['asset.list'] },
  { href: '/reports/licenses', labelKey: 'License Reports', desc: 'Software compliance report', icon: FileSpreadsheet, color: 'from-amber-500 to-orange-600', permissions: ['asset.list'] },
  { href: '/reports/tickets', labelKey: 'Tickets Reports', desc: 'Support SLA & ticket stats', icon: FileSpreadsheet, color: 'from-rose-500 to-pink-600', permissions: ['ticket.list'] },
  { href: '/reports/custom-builder', labelKey: 'Custom Report Builder', desc: 'Build custom queries', icon: FileSpreadsheet, color: 'from-violet-500 to-indigo-600', permissions: ['asset.list'] },
];

const DEFAULT_COUNT = 5;

const toPolygon = (pts) =>
  `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(', ')})`;

function buildGenieFrames(ix, iy) {
  const pt = Array.from({ length: 8 }, () => [ix, iy]);
  const f1 = [
    [ix - 26, 5],
    [ix - 12, 3],
    [ix + 2, 5],
    [ix + 3, 32],
    [ix + 3, 60],
    [ix - 24, 66],
    [ix - 52, 60],
    [ix - 40, 32],
  ];
  const f2 = [
    [ix - 72, 1],
    [ix - 36, 0],
    [ix + 1, 1],
    [ix + 1, 50],
    [ix + 1, 96],
    [ix - 32, 100],
    [ix - 78, 96],
    [ix - 74, 50],
  ];
  const full = [
    [0, 0],
    [50, 0],
    [100, 0],
    [100, 50],
    [100, 100],
    [50, 100],
    [0, 100],
    [0, 50],
  ];

  return [
    { clipPath: toPolygon(pt), transform: 'scale(.12, .06)', opacity: 0, offset: 0 },
    { clipPath: toPolygon(f1), transform: 'scale(.46, .5)', opacity: 1, offset: 0.3 },
    { clipPath: toPolygon(f2), transform: 'scale(.9, .94)', opacity: 1, offset: 0.66 },
    { clipPath: toPolygon(full), transform: 'scale(1)', opacity: 1, offset: 1 },
  ];
}

function readCustomHrefs(storageKey) {
  if (typeof window === 'undefined' || !storageKey) return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export default function QuickActions() {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();
  const permissions = user?.permissions || [];
  const storageKey = user?.id ? `assetcare_qa_pins_${user.id}` : 'assetcare_qa_pins_guest';

  const [isOpen, setIsOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [tilesVisible, setTilesVisible] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [customHrefs, setCustomHrefs] = useState(null);
  const [search, setSearch] = useState('');

  const btnRef = useRef(null);
  const gwRef = useRef(null);
  const gpRef = useRef(null);
  const searchInputRef = useRef(null);
  const animRef = useRef(null);
  const isOpenRef = useRef(false);
  const transitionIdRef = useRef(0);
  const tilesTimerRef = useRef(null);
  const navTimerRef = useRef(null);

  const availableShortcuts = useMemo(() => {
    return ALL_SHORTCUTS.filter(
      (item) => item.permissions.length === 0 || item.permissions.some((p) => permissions.includes(p))
    );
  }, [permissions]);

  const defaultActions = useMemo(() => {
    return availableShortcuts.slice(0, DEFAULT_COUNT);
  }, [availableShortcuts]);

  const pinnedActions = useMemo(() => {
    if (!customHrefs) return defaultActions;
    const map = new Map(availableShortcuts.map((a) => [a.href, a]));
    const resolved = customHrefs.map((h) => map.get(h)).filter(Boolean);
    return resolved.length > 0 ? resolved : defaultActions;
  }, [customHrefs, availableShortcuts, defaultActions]);

  const filteredPinned = useMemo(() => {
    const ql = search.trim().toLowerCase();
    if (!ql) return pinnedActions;
    return pinnedActions.filter(
      (item) =>
        t(item.labelKey).toLowerCase().includes(ql) ||
        item.desc.toLowerCase().includes(ql)
    );
  }, [pinnedActions, search, t]);

  const filteredCatalog = useMemo(() => {
    const ql = search.trim().toLowerCase();
    if (!ql) return availableShortcuts;
    return availableShortcuts.filter(
      (item) =>
        t(item.labelKey).toLowerCase().includes(ql) ||
        item.desc.toLowerCase().includes(ql)
    );
  }, [availableShortcuts, search, t]);

  const placePanel = useCallback(() => {
    const btn = btnRef.current;
    const gw = gwRef.current;
    const gp = gpRef.current;
    if (!btn || !gw || !gp) return null;

    const ib = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(540, vw - 24);
    const left = Math.min(Math.max(12, ib.right - width + 8), vw - width - 12);

    gw.style.width = `${width}px`;
    gw.style.left = `${left}px`;
    gw.style.top = `${ib.bottom + 14}px`;
    gp.style.maxHeight = `${Math.max(260, vh - ib.bottom - 34)}px`;
    return ib;
  }, []);

  const getGenieOrigin = useCallback(() => {
    const ib = placePanel();
    const gp = gpRef.current;
    if (!ib || !gp) return { ix: 90, iy: -10 };
    const r = gp.getBoundingClientRect();
    if (!r.width || !r.height) return { ix: 90, iy: -10 };
    const ix = ((ib.left + ib.width / 2 - r.left) / r.width) * 100;
    const iy = ((ib.top + ib.height / 2 - r.top) / r.height) * 100;
    return { ix, iy };
  }, [placePanel]);

  const openPanel = useCallback(() => {
    if (isOpenRef.current) return;
    isOpenRef.current = true;
    const token = ++transitionIdRef.current;

    if (tilesTimerRef.current) clearTimeout(tilesTimerRef.current);

    setCustomHrefs(readCustomHrefs(storageKey));
    setSearch('');
    setIsCustomizing(false);
    setTilesVisible(false);
    setIsOpen(true);
    setIsRendered(true);

    requestAnimationFrame(() => {
      if (transitionIdRef.current !== token) return;
      const gp = gpRef.current;
      if (!gp) return;

      const { ix, iy } = getGenieOrigin();
      gp.style.transformOrigin = `${ix.toFixed(1)}% ${iy.toFixed(1)}%`;

      if (animRef.current) {
        animRef.current.cancel();
        animRef.current = null;
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced || typeof gp.animate !== 'function') {
        gp.style.opacity = '1';
        setTilesVisible(true);
        searchInputRef.current?.focus({ preventScroll: true });
        return;
      }

      if (gwRef.current) {
        gwRef.current.style.visibility = 'visible';
      }
      const anim = gp.animate(buildGenieFrames(ix, iy), {
        duration: 420,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      });
      animRef.current = anim;

      tilesTimerRef.current = setTimeout(() => {
        if (transitionIdRef.current === token) {
          setTilesVisible(true);
        }
      }, 90);

      anim.onfinish = () => {
        if (transitionIdRef.current === token) {
          setTimeout(() => {
            searchInputRef.current?.focus({ preventScroll: true });
          }, 20);
        }
      };
    });
  }, [getGenieOrigin, storageKey]);

  const closePanel = useCallback(() => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    const token = ++transitionIdRef.current;

    if (tilesTimerRef.current) {
      clearTimeout(tilesTimerRef.current);
      tilesTimerRef.current = null;
    }

    setIsOpen(false);

    const gp = gpRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!gp || prefersReduced || typeof gp.animate !== 'function') {
      animRef.current?.cancel();
      animRef.current = null;
      setIsRendered(false);
      return;
    }

    const finishClose = (anim) => {
      if (transitionIdRef.current !== token) return;
      if (gwRef.current) {
        gwRef.current.style.visibility = 'hidden';
      }
      if (gpRef.current) {
        gpRef.current.style.opacity = '0';
      }
      anim?.cancel();
      if (animRef.current === anim) {
        animRef.current = null;
      }
      setTilesVisible(false);
      setIsRendered(false);
    };

    const existingAnim = animRef.current;
    if (existingAnim && existingAnim.playState === 'running') {
      existingAnim.playbackRate = -1.2;
      existingAnim.onfinish = () => finishClose(existingAnim);
      existingAnim.play();
      return;
    }

    const { ix, iy } = getGenieOrigin();
    gp.style.transformOrigin = `${ix.toFixed(1)}% ${iy.toFixed(1)}%`;
    existingAnim?.cancel();

    const reverseFrames = [...buildGenieFrames(ix, iy)]
      .reverse()
      .map((frame) => ({ ...frame, offset: 1 - frame.offset }));

    const closeAnim = gp.animate(reverseFrames, {
      duration: 340,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'both',
    });
    animRef.current = closeAnim;
    closeAnim.onfinish = () => finishClose(closeAnim);
  }, [getGenieOrigin]);

  const togglePanel = useCallback(() => {
    if (isOpenRef.current) {
      closePanel();
    } else {
      openPanel();
    }
  }, [closePanel, openPanel]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isOpenRef.current) {
        if (isCustomizing) {
          setIsCustomizing(false);
          setSearch('');
        } else {
          closePanel();
        }
        return;
      }
      if (
        (e.key === 'q' || e.key === 'Q') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const tag = e.target?.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          e.target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        togglePanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closePanel, togglePanel, isCustomizing]);

  useEffect(() => {
    const handleResize = () => {
      if (isOpenRef.current) {
        placePanel();
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [placePanel]);

  useEffect(() => {
    return () => {
      if (tilesTimerRef.current) clearTimeout(tilesTimerRef.current);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      animRef.current?.cancel();
    };
  }, []);

  const handleSelect = (href) => {
    closePanel();
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      router.push(href);
    }, 220);
  };

  const togglePinnedHref = (href) => {
    const currentHrefs = pinnedActions.map((a) => a.href);
    const exists = currentHrefs.includes(href);
    let next;
    if (exists) {
      if (currentHrefs.length <= 1) return;
      next = currentHrefs.filter((h) => h !== href);
    } else {
      next = [...currentHrefs, href];
    }
    setCustomHrefs(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch { /* silent */ }
  };

  const resetToDefaults = () => {
    setCustomHrefs(null);
    try {
      localStorage.removeItem(storageKey);
    } catch { /* silent */ }
  };

  const pinnedSet = useMemo(() => new Set(pinnedActions.map((a) => a.href)), [pinnedActions]);

  return (
    <>
      {/* Top Bar Lightning Trigger Button (HRMS Genie style) */}
      <button
        ref={btnRef}
        type="button"
        onClick={togglePanel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label="Quick Actions"
        className={`relative w-9 h-9 rounded-xl grid place-items-center bg-gradient-to-br from-teal-500 to-green-600 text-white shadow-[0_10px_18px_-10px_#0d9488] transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_14px_22px_-10px_#0d9488] active:scale-95 focus:outline-none border-0 shrink-0 ${
          isOpen ? 'ring-2 ring-teal-500/30' : ''
        }`}
      >
        <Zap
          size={18}
          strokeWidth={2.2}
          className={`transition-transform duration-300 ease-[cubic-bezier(.3,1.5,.5,1)] ${
            isOpen ? 'rotate-90 scale-110' : ''
          }`}
        />
      </button>

      {/* Portal Backdrop + Genie Dialog */}
      {isRendered &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              onClick={closePanel}
              className={`fixed inset-0 z-[190] bg-slate-900/25 transition-opacity duration-300 ${
                isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
              aria-hidden="true"
            />
            <div
              ref={gwRef}
              className={`fixed z-[200] ${
                isOpen ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <div
                ref={gpRef}
                role="dialog"
                aria-modal="true"
                aria-label="Quick Actions"
                style={{ opacity: 0 }}
                className="bg-white rounded-[26px] overflow-hidden flex flex-col border border-slate-200/80 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.28)]"
              >
                {/* Header */}
                <div className="flex items-center gap-3.5 px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5">
                  {isCustomizing ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomizing(false);
                        setSearch('');
                      }}
                      className="w-11 h-11 rounded-[14px] bg-slate-100 hover:bg-slate-200 text-slate-700 grid place-items-center shrink-0 transition-colors cursor-pointer border-0"
                      aria-label="Back to Quick Actions"
                    >
                      <ArrowLeft size={20} />
                    </button>
                  ) : (
                    <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-teal-500 to-green-600 grid place-items-center shrink-0 shadow-[0_10px_16px_-8px_#0d9488] text-white">
                      <Zap size={20} strokeWidth={2.2} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <b className="block text-[17px] font-extrabold text-slate-900 leading-tight">
                      {isCustomizing ? 'Customize Shortcuts' : 'Quick Actions'}
                    </b>
                    <small className="block text-[12.5px] text-slate-500 mt-0.5">
                      {isCustomizing
                        ? `Select shortcuts to pin (${pinnedActions.length} selected)`
                        : 'Frequently used shortcuts'}
                    </small>
                  </div>
                  <div className="ml-auto flex items-center gap-2 shrink-0">
                    {isCustomizing && customHrefs && (
                      <button
                        type="button"
                        onClick={resetToDefaults}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border-0 cursor-pointer transition-colors"
                      >
                        <RotateCcw size={13} /> Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closePanel}
                      aria-label="Close Quick Actions"
                      className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center transition-all duration-200 hover:rotate-90 cursor-pointer border-0 shrink-0"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {/* Search Bar */}
                <div className="flex items-center gap-2.5 mx-4 sm:mx-5 mb-3.5 h-[44px] rounded-[14px] bg-[#f5f8fa] border-[1.5px] border-transparent focus-within:bg-white focus-within:border-teal-600 focus-within:shadow-[0_0_0_4px_rgba(13,148,136,0.12)] px-3.5 transition-all">
                  <Search size={16} className="text-slate-400 shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !isCustomizing && filteredPinned.length > 0) {
                        e.preventDefault();
                        handleSelect(filteredPinned[0].href);
                      }
                    }}
                    placeholder={isCustomizing ? 'Filter available pages...' : 'Search actions...'}
                    autoComplete="off"
                    className="flex-1 border-0 outline-none bg-transparent font-semibold text-sm text-slate-800 placeholder:text-slate-400 placeholder:font-medium min-w-0"
                  />
                  <kbd className="text-[11px] font-extrabold text-slate-400 bg-white border border-slate-200 rounded-md px-2 py-0.5 shrink-0">
                    Esc
                  </kbd>
                </div>

                {/* Content Area */}
                <div className="px-4 sm:px-5 pb-4 sm:pb-5 max-h-[380px] overflow-y-auto">
                  {!isCustomizing ? (
                    /* Main View: 5 (or pinned) Shortcuts + 6th "+ Add More" Tile */
                    filteredPinned.length === 0 && search.trim() ? (
                      <div className="py-8 text-center text-sm text-slate-400">
                        No matching shortcuts found
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {filteredPinned.map((item, idx) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.href}
                              type="button"
                              onClick={() => handleSelect(item.href)}
                              style={{
                                transitionDelay: tilesVisible ? `${Math.min(idx * 22, 160)}ms` : '0ms',
                              }}
                              className={`group flex flex-col items-start gap-2 p-3 rounded-2xl bg-slate-50/80 hover:bg-teal-50/60 border border-slate-200/70 hover:border-teal-200 transition-all duration-300 cursor-pointer text-left ${
                                tilesVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-2 scale-95'
                              }`}
                            >
                              <span
                                className={`w-9 h-9 rounded-xl bg-gradient-to-br ${item.color} text-white grid place-items-center shadow-xs group-hover:scale-105 transition-transform`}
                              >
                                <Icon size={17} />
                              </span>
                              <div className="min-w-0 w-full">
                                <div className="text-[12.5px] font-bold text-slate-800 truncate group-hover:text-teal-700">
                                  {t(item.labelKey)}
                                </div>
                                <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                                  {item.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}

                        {/* 6th Tile: + Add More */}
                        {!search.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomizing(true);
                              setSearch('');
                              setTimeout(() => searchInputRef.current?.focus(), 40);
                            }}
                            style={{
                              transitionDelay: tilesVisible ? `${Math.min(filteredPinned.length * 22, 160)}ms` : '0ms',
                            }}
                            className={`group flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border-2 border-dashed border-slate-200 hover:border-teal-400 bg-slate-50/40 hover:bg-teal-50/40 transition-all duration-300 cursor-pointer text-center min-h-[96px] ${
                              tilesVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-2 scale-95'
                            }`}
                          >
                            <span className="w-9 h-9 rounded-xl bg-slate-200/70 group-hover:bg-teal-500 text-slate-600 group-hover:text-white grid place-items-center transition-colors">
                              <Plus size={18} strokeWidth={2.4} />
                            </span>
                            <span className="text-[12.5px] font-bold text-slate-600 group-hover:text-teal-700">
                              Add More
                            </span>
                          </button>
                        )}
                      </div>
                    )
                  ) : (
                    /* Customize Mode: Full List of Available Pages to Pin/Unpin */
                    <div className="space-y-1.5">
                      {filteredCatalog.map((item) => {
                        const Icon = item.icon;
                        const isPinned = pinnedSet.has(item.href);
                        return (
                          <button
                            key={item.href}
                            type="button"
                            onClick={() => togglePinnedHref(item.href)}
                            className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-all cursor-pointer text-left ${
                              isPinned
                                ? 'bg-teal-50/70 border-teal-200'
                                : 'bg-white border-slate-200/70 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-lg bg-gradient-to-br ${item.color} text-white grid place-items-center shrink-0`}
                              >
                                <Icon size={15} />
                              </span>
                              <div className="min-w-0">
                                <div className="text-[13px] font-bold text-slate-800 truncate">
                                  {t(item.labelKey)}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {item.desc}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`w-6 h-6 rounded-lg grid place-items-center shrink-0 transition-colors ${
                                isPinned
                                  ? 'bg-teal-600 text-white'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {isPinned ? <Check size={14} strokeWidth={2.5} /> : <Plus size={14} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Footer in Customize Mode */}
                {isCustomizing && (
                  <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomizing(false);
                        setSearch('');
                      }}
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer border-0 transition-colors"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  );
}
