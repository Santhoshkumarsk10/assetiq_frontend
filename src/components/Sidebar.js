'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import {
  LayoutDashboard, Users, ClipboardList,
  MapPin, Package, Shield, UserCheck, BarChart2, KeyRound, Ticket,
  ChevronRight, ChevronsLeft, X
} from 'lucide-react';

const navGroups = [
  {
    group: 'Overview',
    items: [
      { href: '/dashboard', labelKey: 'dashboard', icon: LayoutDashboard, permissions: [] },
      { href: '/assets', labelKey: 'assets', icon: Package, permissions: ['asset.list'] },
    ],
  },
  {
    group: 'Manage',
    items: [
      { href: '/license', labelKey: 'license', icon: KeyRound, permissions: ['asset.list'] },
      { href: '/locations', labelKey: 'locations', icon: MapPin, permissions: ['location.list'] },
      { href: '/users', labelKey: 'users', icon: Users, permissions: ['user.list'] },
      { href: '/onboarding', labelKey: 'onboarding', icon: UserCheck, permissions: ['onboarding.list', 'email_request.list'] },
    ],
  },
  {
    group: 'Security',
    items: [
      { href: '/roles-permissions', labelKey: 'rolesPermissions', icon: Shield, permissions: ['role.list'] },
      { href: '/audit-logs', labelKey: 'auditLogs', icon: ClipboardList, permissions: ['auditlog.list'] },
    ],
  },
  {
    group: 'Insights',
    items: [
      {
        href: '/reports',
        labelKey: 'reports',
        icon: BarChart2,
        permissions: ['asset.list'],
        children: [
          { href: '/reports/inventory', labelKey: 'Asset Inventory Summary', permissions: ['asset.list'] },
          { href: '/reports/allocations', labelKey: 'Asset In-Out Reports', permissions: ['asset.list'] },
          { href: '/reports/tickets', labelKey: 'Tickets Reports', permissions: ['ticket.list'] },
          { href: '/reports/licenses', labelKey: 'License Reports', permissions: ['asset.list'] },
          { href: '/reports/audit', labelKey: 'System AuditTrail', permissions: ['auditlog.list'] },
          { href: '/reports', labelKey: 'Custom Report Builder', permissions: ['asset.list'] },
        ],
      },
    ],
  },
  {
    group: 'Support',
    items: [
      { href: '/tickets', labelKey: 'tickets', icon: Ticket, permissions: ['ticket.list'] },
    ],
  },
];

export default function Sidebar({ isOpen, toggleSidebar, setSidebarOpen }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { t } = useLanguage();
  const permissions = user?.permissions || [];

  const [expandedMenus, setExpandedMenus] = useState(() => {
    const initial = {};
    if (pathname.startsWith('/reports/')) {
      initial['reports'] = true;
    }
    return initial;
  });

  // Rail hover tooltip & flyout state
  const [tooltip, setTooltip] = useState({ show: false, text: '', left: 0, top: 0 });
  const [flyout, setFlyout] = useState({ show: false, item: null, left: 0, top: 0 });
  const flyoutTimerRef = useRef(null);
  const navRef = useRef(null);
  const [indicator, setIndicator] = useState({ top: 0, height: 42, visible: false });

  useEffect(() => {
    const updateIndicator = () => {
      const nav = navRef.current;
      if (!nav) return;
      const activeEl = nav.querySelector('[data-nav-active="true"]');
      if (activeEl) {
        setIndicator({
          top: activeEl.offsetTop,
          height: activeEl.offsetHeight,
          visible: true,
        });
      } else {
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }
    };
    const raf = requestAnimationFrame(updateIndicator);
    const t2 = setTimeout(updateIndicator, 310);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t2);
    };
  }, [pathname, isOpen, expandedMenus, permissions.length]);

  useEffect(() => {
    const isReportsRoute = pathname === '/reports' || pathname.startsWith('/reports/');
    setExpandedMenus(prev => (prev.reports === isReportsRoute ? prev : { ...prev, reports: isReportsRoute }));
    setFlyout(prev => (prev.show ? { ...prev, show: false } : prev));
    setTooltip(prev => (prev.show ? { ...prev, show: false } : prev));
  }, [pathname]);

  // Keyboard shortcut: '[' to toggle sidebar rail
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.key === '[' &&
        document.activeElement &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
      ) {
        toggleSidebar();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);

  const filteredGroups = useMemo(() => {
    return navGroups
      .map((grp) => {
        const permittedItems = grp.items.filter(
          (item) => item.permissions.length === 0 || item.permissions.some((p) => permissions.includes(p))
        );
        const mappedItems = permittedItems.map((item) => {
          const permittedChildren = (item.children || []).filter(
            (child) => child.permissions.length === 0 || child.permissions.some((p) => permissions.includes(p))
          );
          return { ...item, visibleChildren: permittedChildren };
        });

        if (mappedItems.length === 0) return null;
        return { ...grp, items: mappedItems };
      })
      .filter(Boolean);
  }, [permissions]);

  const showTip = (e, label) => {
    if (isOpen || (typeof window !== 'undefined' && window.innerWidth < 1024)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setFlyout((prev) => (prev.show ? { ...prev, show: false } : prev));
    setTooltip({
      show: true,
      text: label,
      left: rect.right + 12,
      top: rect.top + rect.height / 2 - 18,
    });
  };

  const hideTip = () => setTooltip((prev) => (prev.show ? { ...prev, show: false } : prev));

  const showFly = (e, item) => {
    if (isOpen || (typeof window !== 'undefined' && window.innerWidth < 1024)) return;
    clearTimeout(flyoutTimerRef.current);
    hideTip();
    const rect = e.currentTarget.getBoundingClientRect();
    setFlyout({
      show: true,
      item,
      left: rect.right + 12,
      top: Math.max(8, rect.top - 4),
    });
  };

  const scheduleHideFly = () => {
    flyoutTimerRef.current = setTimeout(() => {
      setFlyout((prev) => (prev.show ? { ...prev, show: false } : prev));
    }, 200);
  };

  const closeMobileIfNeeded = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && setSidebarOpen) {
      setSidebarOpen(false);
    }
  };

  const isCollapsed = !isOpen;

  return (
    <>
      <aside
        className={`fixed top-0 bottom-0 left-0 flex flex-col z-[100] h-screen min-h-screen max-h-screen select-none transition-all duration-300 ease-[cubic-bezier(.4,0,.2,1)] bg-gradient-to-b from-[#0a1336] via-[#0e1a4a] to-[#101e55] text-[#e6ecfb] shadow-2xl ${
          isOpen
            ? 'w-[284px] lg:w-[268px] translate-x-0'
            : 'w-[284px] lg:w-[78px] -translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Desktop Edge Collapse/Expand Button (straddles sidebar right border) */}
        <button
          onClick={toggleSidebar}
          type="button"
          className={`hidden lg:grid place-items-center absolute -right-3.5 top-[20px] z-[110] w-7 h-7 rounded-full bg-[#0e1a4a] border border-white/20 text-[#a8b6de] hover:bg-[#14b8a6] hover:border-[#14b8a6] hover:text-white transition-all duration-300 cursor-pointer shadow-md ${
            isCollapsed ? 'rotate-180' : ''
          }`}
          title={isOpen ? 'Collapse sidebar ([)' : 'Expand sidebar ([)'}
          aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          <ChevronsLeft size={15} strokeWidth={2.4} />
        </button>

        {/* Top Brand Row (seamless dark navy, no hard border) */}
        <div className="flex items-center justify-between h-[64px] px-4 shrink-0">
          <Link
            href="/dashboard"
            className="flex-1 flex items-center justify-center min-w-0 overflow-hidden"
            onClick={closeMobileIfNeeded}
          >
            {isCollapsed ? (
              <>
                <img
                  src="/logo-white.png"
                  alt="AssetCare"
                  className="lg:hidden h-10 max-w-[185px] w-auto object-contain"
                />
                <img
                  src="/images/logo-icon.png"
                  alt="AssetCare"
                  className="hidden lg:block h-10 w-10 object-contain shrink-0"
                />
              </>
            ) : (
              <img
                src="/logo-white.png"
                alt="AssetCare"
                className="h-10 max-w-[185px] w-auto object-contain"
              />
            )}
          </Link>

          {/* Mobile Close Button */}
          <button
            onClick={toggleSidebar}
            type="button"
            className="lg:hidden grid place-items-center w-8 h-8 rounded-[10px] text-[#8e9bc6] hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer border-0 bg-transparent shrink-0"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          ref={navRef}
          aria-label="Main navigation"
          className={`relative flex-1 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
            isCollapsed ? 'lg:px-[11px] lg:py-1 px-3 py-1' : 'px-3 py-1'
          }`}
        >
          {/* Smooth Sliding Active Pill + Glowing Edge Bar */}
          {indicator.visible && (
            <>
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute rounded-[13px] bg-[linear-gradient(90deg,rgba(45,212,191,0.28),rgba(45,212,191,0.05))] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isCollapsed ? 'lg:left-[11px] lg:right-[11px] left-3 right-3' : 'left-3 right-3'
                }`}
                style={{ top: indicator.top, height: indicator.height }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 w-1 rounded-r bg-[#2dd4bf] shadow-[0_0_14px_#2dd4bf] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ top: indicator.top + 8, height: Math.max(16, indicator.height - 16) }}
              />
            </>
          )}
          {filteredGroups.map((grp, grpIdx) => (
              <div key={grp.group}>
                {/* Group Title / Collapsed Divider */}
                <div
                  className={
                    isCollapsed
                      ? `${grpIdx === 0 ? 'lg:hidden' : 'lg:h-px lg:bg-white/[0.09] lg:my-2.5 lg:mx-2 lg:p-0 lg:text-[0px]'} text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#8e9bc6] px-3 pt-3 pb-1.5`
                      : 'text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#8e9bc6] px-3 pt-3 pb-1.5 first:pt-1'
                  }
                >
                  {grp.group}
                </div>

                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const label = t(item.labelKey);
                  const hasChildren = item.visibleChildren && item.visibleChildren.length > 0;
                  const isChildActive =
                    hasChildren && item.visibleChildren.some((c) => pathname === c.href);
                  const isActive =
                    !hasChildren &&
                    (pathname === item.href ||
                      (item.href !== '/dashboard' && pathname.startsWith(item.href + '/')));
                  const isExpanded = Boolean(expandedMenus[item.labelKey] || isChildActive);

                  const activeRowClass = isActive || isChildActive
                    ? 'text-[#e6ecfb]'
                    : 'text-[#8e9bc6] hover:bg-white/[0.07] hover:text-[#e6ecfb] hover:translate-x-0.5';

                  const iconBoxClass = isActive || isChildActive
                    ? 'bg-gradient-to-br from-[#14b8a6] to-[#0d9488] text-white shadow-[0_8px_16px_-8px_#14b8a6]'
                    : 'text-current';

                  if (hasChildren) {
                    return (
                      <div key={item.href} className="mb-0.5">
                        <button
                          type="button"
                          data-nav-active={isChildActive ? 'true' : undefined}
                          onClick={(e) => {
                            if (isCollapsed && typeof window !== 'undefined' && window.innerWidth >= 1024) {
                              showFly(e, item);
                              return;
                            }
                            setExpandedMenus((prev) => ({
                              ...prev,
                              [item.labelKey]: !prev[item.labelKey],
                            }));
                          }}
                          onMouseEnter={(e) => showFly(e, item)}
                          onMouseLeave={scheduleHideFly}
                          aria-expanded={isExpanded}
                          className={`relative z-10 flex items-center gap-[13px] w-full rounded-[13px] font-semibold text-[14px] cursor-pointer transition-all duration-200 border-0 text-left bg-transparent ${
                            isCollapsed
                              ? 'lg:justify-center lg:px-0 lg:h-[46px] h-[42px] px-3'
                              : 'h-[42px] px-3'
                          } ${activeRowClass}`}
                        >
                          <span
                            className={`grid place-items-center rounded-[11px] shrink-0 transition-all ${
                              isCollapsed ? 'lg:w-[40px] lg:h-[40px] w-[34px] h-[34px]' : 'w-[34px] h-[34px]'
                            } ${iconBoxClass}`}
                          >
                            <Icon size={18} />
                          </span>
                          <span className={`flex-1 truncate ${isCollapsed ? 'lg:hidden' : ''}`}>
                            {label}
                          </span>
                          <ChevronRight
                            size={16}
                            className={`text-[#8e9bc6] transition-transform duration-300 shrink-0 ${
                              isExpanded ? 'rotate-90' : ''
                            } ${isCollapsed ? 'lg:hidden' : ''}`}
                          />
                        </button>

                        {/* Sub-items accordion */}
                        <div
                          className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.4,0,.2,1)] ${
                            isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                          } ${isCollapsed ? 'lg:hidden' : ''}`}
                        >
                          <div className="overflow-hidden">
                            <div className="ml-7 pl-[18px] my-0.5 mb-1.5 border-l-[1.5px] border-white/[0.09] space-y-0.5">
                              {item.visibleChildren.map((child) => {
                                const childActive = pathname === child.href;
                                return (
                                  <Link
                                    key={child.href}
                                    href={child.href}
                                    onClick={() => {
                                      const reportId = child.href.split('/').pop();
                                      sessionStorage.removeItem(`report_filters_${reportId}`);
                                      if (reportId === 'inventory') {
                                        sessionStorage.removeItem('report_filters_maintenance');
                                      }
                                      closeMobileIfNeeded();
                                    }}
                                    className={`relative flex items-center h-[38px] px-3 rounded-[11px] text-[13.5px] font-semibold transition-all duration-150 ${
                                      childActive
                                        ? 'text-[#5eead4] bg-white/[0.07]'
                                        : 'text-[#8e9bc6] hover:bg-white/[0.07] hover:text-[#e6ecfb]'
                                    }`}
                                  >
                                    <span
                                      className={`absolute -left-[22px] w-[7px] h-[7px] rounded-full transition-all ${
                                        childActive
                                          ? 'bg-[#2dd4bf] shadow-[0_0_10px_#2dd4bf]'
                                          : 'bg-white/20'
                                      }`}
                                    />
                                    <span className="truncate">
                                      {t(child.labelKey)}
                                    </span>
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={true}
                      data-nav-active={isActive ? 'true' : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      onMouseEnter={(e) => showTip(e, label)}
                      onMouseLeave={hideTip}
                      onClick={() => {
                        if (item.href === '/tickets') {
                          sessionStorage.removeItem('ticket_list_filters');
                        }
                        closeMobileIfNeeded();
                      }}
                      className={`relative z-10 flex items-center gap-[13px] mb-0.5 rounded-[13px] font-semibold text-[14px] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
                        isCollapsed
                          ? 'lg:justify-center lg:px-0 lg:h-[46px] h-[42px] px-3'
                          : 'h-[42px] px-3'
                      } ${activeRowClass}`}
                    >
                      <span
                        className={`grid place-items-center rounded-[11px] shrink-0 transition-all ${
                          isCollapsed ? 'lg:w-[40px] lg:h-[40px] w-[34px] h-[34px]' : 'w-[34px] h-[34px]'
                        } ${iconBoxClass}`}
                      >
                        <Icon size={18} />
                      </span>
                      <span className={`flex-1 truncate ${isCollapsed ? 'lg:hidden' : ''}`}>
                        {label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
        </nav>

        {/* Bottom AUXINZ.io Brand Footer */}
        <div
          className={`shrink-0 border-t border-white/[0.09] flex items-center justify-center ${
            isCollapsed ? 'lg:p-2.5 p-2.5' : 'py-2.5 px-3.5'
          }`}
        >
          <a
            href="https://auxinz.io"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center py-1 px-2 rounded-lg hover:opacity-90 transition-opacity"
            title="AUXINZ.io - Your Growth Catalyst"
          >
            {isCollapsed ? (
              <>
                <img
                  src="/images/auxinz-logo-white.png"
                  alt="AUXINZ.io"
                  className="lg:hidden h-8 max-w-[185px] w-auto object-contain"
                />
                <img
                  src="/images/auxinz-icon.png"
                  alt="AUXINZ.io"
                  className="hidden lg:block h-7 w-7 object-contain"
                />
              </>
            ) : (
              <img
                src="/images/auxinz-logo-white.png"
                alt="AUXINZ.io - Your Growth Catalyst"
                className="h-8 max-w-[185px] w-auto object-contain"
              />
            )}
          </a>
        </div>
      </aside>

      {/* Collapsed Rail Tooltip */}
      {tooltip.show && isCollapsed && (
        <div
          className="hidden lg:block fixed z-[120] bg-[#0f172a] text-white text-[12.5px] font-bold px-3 py-2 rounded-[10px] pointer-events-none whitespace-nowrap shadow-[0_14px_30px_-10px_rgba(0,0,0,0.5)]"
          style={{ left: tooltip.left, top: tooltip.top }}
        >
          {tooltip.text}
        </div>
      )}

      {/* Collapsed Rail Flyout for Sub-menus (Reports) */}
      {flyout.show && flyout.item && isCollapsed && (
        <div
          onMouseEnter={() => clearTimeout(flyoutTimerRef.current)}
          onMouseLeave={scheduleHideFly}
          className="hidden lg:block fixed z-[120] min-w-[220px] bg-[#0f1a46] border border-white/10 rounded-2xl p-2 shadow-[0_24px_50px_-16px_rgba(0,0,0,0.6)]"
          style={{ left: flyout.left, top: flyout.top }}
        >
          <div className="mx-2.5 my-1.5 text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#8e9bc6]">
            {t(flyout.item.labelKey)}
          </div>
          <div className="space-y-0.5">
            {flyout.item.visibleChildren.map((child) => {
              const childActive = pathname === child.href;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  onClick={() => setFlyout({ show: false, item: null, left: 0, top: 0 })}
                  className={`flex items-center h-[38px] px-3 rounded-[11px] text-[13.5px] font-semibold transition-colors ${
                    childActive
                      ? 'text-[#5eead4] bg-white/[0.08]'
                      : 'text-[#8e9bc6] hover:bg-white/[0.07] hover:text-[#e6ecfb]'
                  }`}
                >
                  {t(child.labelKey)}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
