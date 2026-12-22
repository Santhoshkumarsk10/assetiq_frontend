'use client';
import { useRef, useState, useEffect } from 'react';

export default function SmoothTabs({ tabs, activeTab, onChange, rightContent = null, className = '' }) {
  const containerRef = useRef(null);
  const [bar, setBar] = useState({ left: 0, width: 0, ready: false });

  useEffect(() => {
    const update = () => {
      const container = containerRef.current;
      if (!container) return;
      const activeBtn = container.querySelector('[data-tab-active="true"]');
      if (activeBtn) {
        setBar({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          ready: true,
        });
      }
    };
    const raf = requestAnimationFrame(update);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
    };
  }, [activeTab, tabs.length]);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 ${className}`}
    >
      <div
        ref={containerRef}
        className="relative flex items-center gap-4 sm:gap-6"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-tab-active={isActive ? 'true' : undefined}
              onClick={() => onChange(tab.id)}
              className={`pb-2.5 sm:pb-3 text-xs sm:text-sm font-semibold transition-colors duration-200 cursor-pointer bg-transparent border-none whitespace-nowrap inline-flex items-center gap-2 ${
                isActive
                  ? 'text-emerald-600'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && tab.count !== null && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    isActive
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
        {/* Sliding Active Underline */}
        {bar.ready && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[1px] h-[2.5px] rounded-full bg-emerald-500 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ left: bar.left, width: bar.width }}
          />
        )}
      </div>
      {rightContent && (
        <div className="flex items-center gap-1.5 sm:gap-2.5 pb-2 shrink-0">
          {rightContent}
        </div>
      )}
    </div>
  );
}

